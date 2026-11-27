
from django.shortcuts import get_object_or_404

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status

from products.models import Product
from .models import Cart, CartItem


def get_cart_data(cart):
    items = cart.items.select_related("product").all()

    cart_items = []

    for item in items:
        cart_items.append({
            "id": item.id,
            "product_id": item.product.id,
            "product_name": item.product.name,
            "price": str(item.product.final_price),
            "quantity": item.quantity,
            "subtotal": str(item.subtotal),
        })

    return {
        "cart_id": cart.id,
        "items": cart_items,
        "total_items": cart.total_items,
        "total_price": str(cart.total_price),
    }


class CartView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        cart, created = Cart.objects.get_or_create(user=request.user)

        return Response(get_cart_data(cart))


class AddToCartView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        product_id = request.data.get("product_id")
        quantity = request.data.get("quantity", 1)

        try:
            quantity = int(quantity)
            if quantity < 1:
                raise ValueError
        except (ValueError, TypeError):
            return Response(
                {"message": "Quantity must be at least 1."},
                status=status.HTTP_400_BAD_REQUEST
            )

        product = get_object_or_404(Product, id=product_id)

        cart, created = Cart.objects.get_or_create(user=request.user)

        item, item_created = CartItem.objects.get_or_create(
            cart=cart,
            product=product,
            defaults={"quantity": quantity}
        )

        if not item_created:
            item.quantity += quantity
            item.save(update_fields=["quantity"])

        return Response(
            {
                "message": "Product added to cart!",
                "cart": get_cart_data(cart)
            },
            status=status.HTTP_200_OK
        )


class UpdateCartItemView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, item_id):
        cart, created = Cart.objects.get_or_create(user=request.user)

        item = get_object_or_404(
            CartItem,
            id=item_id,
            cart=cart
        )

        try:
            quantity = int(request.data.get("quantity"))
            if quantity < 1:
                raise ValueError
        except (ValueError, TypeError):
            return Response(
                {"message": "Quantity must be at least 1."},
                status=status.HTTP_400_BAD_REQUEST
            )

        item.quantity = quantity
        item.save(update_fields=["quantity"])

        return Response({
            "message": "Cart updated successfully!",
            "cart": get_cart_data(cart)
        })


class RemoveCartItemView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, item_id):
        cart, created = Cart.objects.get_or_create(user=request.user)

        item = get_object_or_404(
            CartItem,
            id=item_id,
            cart=cart
        )

        item.delete()

        return Response({
            "message": "Product removed from cart!",
            "cart": get_cart_data(cart)
        })


class ClearCartView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request):
        cart, created = Cart.objects.get_or_create(user=request.user)
        cart.items.all().delete()

        return Response({
            "message": "Cart cleared successfully!",
            "cart": get_cart_data(cart)
        })
