
import uuid
from decimal import Decimal
from io import BytesIO

from django.db import transaction
from django.http import HttpResponse

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)

from cart.models import Cart
from .models import Order, OrderItem, ReturnRequest


class CheckoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        data = request.data

        payment_method = data.get("payment_method", "cod")

        if payment_method not in ["cod", "razorpay"]:
            return Response(
                {"message": "Invalid payment method."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            cart = Cart.objects.get(user=user)
        except Cart.DoesNotExist:
            return Response(
                {"message": "Your cart is empty."},
                status=status.HTTP_400_BAD_REQUEST
            )

        cart_items = list(
            cart.items.select_related("product").all()
        )

        if not cart_items:
            return Response(
                {"message": "Your cart is empty."},
                status=status.HTTP_400_BAD_REQUEST
            )

        full_name = data.get("full_name") or user.username
        phone_number = data.get("phone_number") or user.phone_number
        email = data.get("email") or user.email
        address = data.get("address") or user.address
        city = data.get("city") or user.city
        state = data.get("state") or user.state
        postal_code = data.get("postal_code") or user.postal_code
        notes = data.get("notes", "")

        required_fields = {
            "Full name": full_name,
            "Phone number": phone_number,
            "Email": email,
            "Address": address,
            "City": city,
            "State": state,
            "Postal code": postal_code,
        }

        missing_fields = [
            field for field, value in required_fields.items()
            if not value
        ]

        if missing_fields:
            return Response(
                {
                    "message": "Please provide all required details.",
                    "missing_fields": missing_fields
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        subtotal = sum(
            (
                item.product.final_price * item.quantity
                for item in cart_items
            ),
            Decimal("0.00")
        )

        shipping_charge = Decimal("0.00")
        total_amount = subtotal + shipping_charge

        with transaction.atomic():
            order = Order.objects.create(
                user=user,
                order_number=f"SZ-{uuid.uuid4().hex[:12].upper()}",
                full_name=full_name,
                phone_number=phone_number,
                email=email,
                address=address,
                city=city,
                state=state,
                postal_code=postal_code,
                subtotal=subtotal,
                shipping_charge=shipping_charge,
                total_amount=total_amount,
                notes=notes,
                status="pending",
                payment_status="pending",
                payment_method=payment_method,
            )

            for item in cart_items:
                product = item.product
                item_subtotal = product.final_price * item.quantity

                OrderItem.objects.create(
                    order=order,
                    product=product,
                    product_name=product.name,
                    product_price=product.final_price,
                    quantity=item.quantity,
                    subtotal=item_subtotal,
                )

            if payment_method == "cod":
                cart.items.all().delete()

        return Response(
            {
                "message": (
                    "Order placed successfully!"
                    if payment_method == "cod"
                    else "Order created. Please complete your online payment."
                ),
                "order": {
                    "id": order.id,
                    "order_number": order.order_number,
                    "subtotal": str(order.subtotal),
                    "shipping_charge": str(order.shipping_charge),
                    "total_amount": str(order.total_amount),
                    "status": order.status,
                    "payment_status": order.payment_status,
                    "payment_method": order.payment_method,
                    "created_at": order.created_at,
                }
            },
            status=status.HTTP_201_CREATED
        )


class OrderHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        orders = Order.objects.filter(
            user=request.user
        ).select_related("return_request").prefetch_related(
            "items"
        ).order_by("-created_at")

        order_list = []

        for order in orders:
            order_items = []

            for item in order.items.all():
                order_items.append({
                    "product_name": item.product_name,
                    "product_price": str(item.product_price),
                    "quantity": item.quantity,
                    "subtotal": str(item.subtotal),
                })

            return_request_data = None

            try:
                return_request = order.return_request

                return_request_data = {
                    "id": return_request.id,
                    "order_id": order.id,
                    "order_number": order.order_number,
                    "reason": return_request.reason,
                    "description": return_request.description,
                    "status": return_request.status,
                    "admin_note": return_request.admin_note,
                }

            except ReturnRequest.DoesNotExist:
                pass

            order_list.append({
                "id": order.id,
                "order_number": order.order_number,
                "full_name": order.full_name,
                "created_at": order.created_at,
                "total_amount": str(order.total_amount),
                "status": order.status,
                "payment_status": order.payment_status,
                "payment_method": order.payment_method,
                "items": order_items,
                "return_request": return_request_data,
            })

        return Response({
            "total_orders": len(order_list),
            "orders": order_list,
        })


class CancelOrderView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, order_id):
        with transaction.atomic():
            try:
                order = Order.objects.select_for_update().get(
                    id=order_id,
                    user=request.user
                )
            except Order.DoesNotExist:
                return Response(
                    {"message": "Order not found."},
                    status=status.HTTP_404_NOT_FOUND
                )

            if order.status != "pending":
                return Response(
                    {
                        "message": (
                            "This order cannot be cancelled because "
                            "it is already being processed."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            if order.payment_status == "paid":
                return Response(
                    {
                        "message": (
                            "This order has already been paid. "
                            "Please contact support for cancellation and refund."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            order.status = "cancelled"
            order.save(update_fields=["status", "updated_at"])

        return Response({
            "message": "Order cancelled successfully!",
            "order_id": order.id,
            "status": order.status,
        }, status=status.HTTP_200_OK)


class InvoiceDownloadView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, order_id):
        try:
            order = Order.objects.prefetch_related("items").get(
                id=order_id,
                user=request.user
            )
        except Order.DoesNotExist:
            return Response(
                {"message": "Order not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        buffer = BytesIO()

        pdf = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            rightMargin=20 * mm,
            leftMargin=20 * mm,
            topMargin=20 * mm,
            bottomMargin=20 * mm,
        )

        styles = getSampleStyleSheet()

        title_style = ParagraphStyle(
            "InvoiceTitle",
            parent=styles["Title"],
            fontSize=24,
            textColor=colors.HexColor("#2563eb"),
            alignment=TA_CENTER,
            spaceAfter=15,
        )

        normal_style = styles["Normal"]

        story = []

        story.append(Paragraph("SHOPZONE", title_style))
        story.append(Paragraph("ORDER INVOICE", styles["Heading2"]))
        story.append(Spacer(1, 10))

        invoice_details = [
            ["Invoice / Order Number", order.order_number],
            ["Order Date", order.created_at.strftime("%d-%m-%Y %I:%M %p")],
            ["Order Status", order.get_status_display()],
            ["Payment Method", order.get_payment_method_display()],
            ["Payment Status", order.get_payment_status_display()],
        ]

        details_table = Table(
            invoice_details,
            colWidths=[55 * mm, 105 * mm]
        )

        details_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#eff6ff")),
            ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#333333")),
            ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#dddddd")),
            ("PADDING", (0, 0), (-1, -1), 8),
        ]))

        story.append(details_table)
        story.append(Spacer(1, 18))

        story.append(Paragraph("Customer Details", styles["Heading2"]))

        customer_details = [
            ["Name", order.full_name],
            ["Email", order.email],
            ["Phone", order.phone_number],
            [
                "Address",
                f"{order.address}, {order.city}, {order.state} - {order.postal_code}"
            ],
        ]

        customer_table = Table(
            customer_details,
            colWidths=[35 * mm, 125 * mm]
        )

        customer_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f1f5f9")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#dddddd")),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("PADDING", (0, 0), (-1, -1), 8),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))

        story.append(customer_table)
        story.append(Spacer(1, 18))

        story.append(Paragraph("Purchased Products", styles["Heading2"]))

        product_rows = [
            ["Product", "Price", "Qty", "Subtotal"]
        ]

        for item in order.items.all():
            product_rows.append([
                Paragraph(item.product_name, normal_style),
                f"Rs. {item.product_price}",
                str(item.quantity),
                f"Rs. {item.subtotal}",
            ])

        products_table = Table(
            product_rows,
            colWidths=[75 * mm, 28 * mm, 17 * mm, 40 * mm],
            repeatRows=1
        )

        products_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2563eb")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#dddddd")),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("PADDING", (0, 0), (-1, -1), 8),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("ALIGN", (1, 1), (-1, -1), "RIGHT"),
        ]))

        story.append(products_table)
        story.append(Spacer(1, 18))

        total_rows = [
            ["Subtotal", f"Rs. {order.subtotal}"],
            ["Shipping Charge", f"Rs. {order.shipping_charge}"],
            ["Total Amount", f"Rs. {order.total_amount}"],
        ]

        total_table = Table(
            total_rows,
            colWidths=[120 * mm, 40 * mm]
        )

        total_table.setStyle(TableStyle([
            ("ALIGN", (1, 0), (1, -1), "RIGHT"),
            ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 10),
            ("BACKGROUND", (0, -1), (-1, -1), colors.HexColor("#eff6ff")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#dddddd")),
            ("PADDING", (0, 0), (-1, -1), 9),
        ]))

        story.append(total_table)
        story.append(Spacer(1, 25))

        story.append(Paragraph(
            "Thank you for shopping with ShopZone!",
            ParagraphStyle(
                "Footer",
                parent=normal_style,
                alignment=TA_CENTER,
                textColor=colors.HexColor("#64748b"),
                fontSize=10,
            )
        ))

        pdf.build(story)

        buffer.seek(0)

        response = HttpResponse(
            buffer.getvalue(),
            content_type="application/pdf"
        )

        response["Content-Disposition"] = (
            f'attachment; filename="Invoice-{order.order_number}.pdf"'
        )

        return response


class ReturnRequestView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, order_id):
        try:
            order = Order.objects.get(
                id=order_id,
                user=request.user
            )
        except Order.DoesNotExist:
            return Response(
                {"message": "Order not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        if order.status != "delivered":
            return Response(
                {"message": "Only delivered orders can be returned."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if ReturnRequest.objects.filter(order=order).exists():
            return Response(
                {"message": "Return request already exists for this order."},
                status=status.HTTP_400_BAD_REQUEST
            )

        reason = request.data.get("reason", "").strip()
        description = request.data.get("description", "").strip()

        if not reason:
            return Response(
                {"message": "Please provide a return reason."},
                status=status.HTTP_400_BAD_REQUEST
            )

        return_request = ReturnRequest.objects.create(
            order=order,
            user=request.user,
            reason=reason,
            description=description
        )

        return Response(
            {
                "message": "Return request submitted successfully!",
                "return_request": {
                    "id": return_request.id,
                    "order_id": order.id,
                    "order_number": order.order_number,
                    "reason": return_request.reason,
                    "description": return_request.description,
                    "status": return_request.status,
                    "admin_note": return_request.admin_note,
                }
            },
            status=status.HTTP_201_CREATED
        )
