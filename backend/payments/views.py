
import os
import razorpay

from decimal import Decimal
from django.shortcuts import get_object_or_404
from django.db import transaction

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status

from orders.models import Order
from cart.models import Cart
from .models import Payment


def get_razorpay_client():
    key_id = os.environ.get("RAZORPAY_KEY_ID")
    key_secret = os.environ.get("RAZORPAY_KEY_SECRET")

    if not key_id or not key_secret:
        raise ValueError("Razorpay API keys are not configured.")

    return razorpay.Client(auth=(key_id, key_secret))


class CreatePaymentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        order_id = request.data.get("order_id")

        if not order_id:
            return Response(
                {"message": "Order ID is required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        order = get_object_or_404(
            Order,
            id=order_id,
            user=request.user
        )

        if order.payment_method != "razorpay":
            return Response(
                {"message": "This order is not an online payment order."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if order.payment_status == "paid":
            return Response(
                {"message": "This order is already paid."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if order.status == "cancelled":
            return Response(
                {"message": "Cancelled orders cannot be paid."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            client = get_razorpay_client()

            amount_paise = int(
                Decimal(str(order.total_amount)) * 100
            )

            if amount_paise <= 0:
                return Response(
                    {"message": "Invalid payment amount."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            razorpay_order = client.order.create({
                "amount": amount_paise,
                "currency": "INR",
                "receipt": order.order_number,
            })

            payment = Payment.objects.create(
                order=order,
                payment_method="razorpay",
                amount=order.total_amount,
                gateway_order_id=razorpay_order["id"],
                status="pending",
            )

            return Response({
                "message": "Payment order created successfully.",
                "key_id": os.environ.get("RAZORPAY_KEY_ID"),
                "razorpay_order_id": razorpay_order["id"],
                "amount": amount_paise,
                "currency": "INR",
                "payment_id": payment.id,
                "order_number": order.order_number,
            }, status=status.HTTP_201_CREATED)

        except Exception:
            return Response(
                {"message": "Unable to create payment order."},
                status=status.HTTP_400_BAD_REQUEST
            )


class VerifyPaymentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        order_id = request.data.get("order_id")
        razorpay_order_id = request.data.get("razorpay_order_id")
        razorpay_payment_id = request.data.get("razorpay_payment_id")
        razorpay_signature = request.data.get("razorpay_signature")

        if not all([
            order_id,
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        ]):
            return Response(
                {"message": "All payment details are required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        order = get_object_or_404(
            Order,
            id=order_id,
            user=request.user
        )

        if order.payment_method != "razorpay":
            return Response(
                {"message": "Invalid payment method."},
                status=status.HTTP_400_BAD_REQUEST
            )

        payment = get_object_or_404(
            Payment,
            order=order,
            gateway_order_id=razorpay_order_id
        )

        if payment.status == "success":
            return Response({
                "message": "Payment has already been verified.",
                "payment_status": "success",
                "order_number": order.order_number,
            })

        try:
            client = get_razorpay_client()

            # Verify Razorpay signature
            client.utility.verify_payment_signature({
                "razorpay_order_id": razorpay_order_id,
                "razorpay_payment_id": razorpay_payment_id,
                "razorpay_signature": razorpay_signature,
            })

            # Fetch actual payment details from Razorpay
            gateway_payment = client.payment.fetch(
                razorpay_payment_id
            )

            expected_amount = int(
                Decimal(str(order.total_amount)) * 100
            )

            if (
                gateway_payment.get("order_id") != razorpay_order_id
                or gateway_payment.get("amount") != expected_amount
                or gateway_payment.get("currency") != "INR"
            ):
                return Response(
                    {"message": "Payment details do not match the order."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Capture payment if it is only authorized
            if gateway_payment.get("status") == "authorized":
                client.payment.capture(
                    razorpay_payment_id,
                    expected_amount
                )

                gateway_payment = client.payment.fetch(
                    razorpay_payment_id
                )

            if gateway_payment.get("status") != "captured":
                return Response(
                    {"message": "Payment has not been captured yet."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            with transaction.atomic():
                payment.status = "success"
                payment.gateway_payment_id = razorpay_payment_id
                payment.gateway_signature = razorpay_signature
                payment.transaction_id = razorpay_payment_id
                payment.save()

                order.payment_status = "paid"
                order.save(
                    update_fields=["payment_status", "updated_at"]
                )

                # Empty cart only after successful payment
                cart = Cart.objects.filter(
                    user=request.user
                ).first()

                if cart:
                    cart.items.all().delete()

            return Response({
                "message": "Payment verified successfully!",
                "payment_status": "success",
                "order_number": order.order_number,
            })

        except Exception:
            return Response(
                {"message": "Payment verification failed."},
                status=status.HTTP_400_BAD_REQUEST
            )
