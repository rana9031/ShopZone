
from django.shortcuts import get_object_or_404

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status

from products.models import Product
from .models import Wishlist, WishlistItem


def get_wishlist_data(wishlist):
    items = wishlist.items.select_related("product").all()

    wishlist_items = []

    for item in items:
        wishlist_items.append({
            "id": item.id,
            "product_id": item.product.id,
            "product_name": item.product.name,
            "price": str(item.product.final_price),
        })

    return {
        "wishlist_id": wishlist.id,
        "items": wishlist_items,
        "total_items": len(wishlist_items),
    }


class WishlistView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        wishlist, created = Wishlist.objects.get_or_create(
            user=request.user
        )
        return Response(get_wishlist_data(wishlist))


class AddToWishlistView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        product_id = request.data.get("product_id")

        product = get_object_or_404(Product, id=product_id)

        wishlist, created = Wishlist.objects.get_or_create(
            user=request.user
        )

        item, item_created = WishlistItem.objects.get_or_create(
            wishlist=wishlist,
            product=product
        )

        if not item_created:
            return Response({
                "message": "Product already in wishlist!",
                "wishlist": get_wishlist_data(wishlist)
            })

        return Response({
            "message": "Product added to wishlist!",
            "wishlist": get_wishlist_data(wishlist)
        }, status=status.HTTP_201_CREATED)


class RemoveFromWishlistView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, item_id):
        wishlist, created = Wishlist.objects.get_or_create(
            user=request.user
        )

        item = get_object_or_404(
            WishlistItem,
            id=item_id,
            wishlist=wishlist
        )

        item.delete()

        return Response({
            "message": "Product removed from wishlist!",
            "wishlist": get_wishlist_data(wishlist)
        })


class ClearWishlistView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request):
        wishlist, created = Wishlist.objects.get_or_create(
            user=request.user
        )

        wishlist.items.all().delete()

        return Response({
            "message": "Wishlist cleared successfully!",
            "wishlist": get_wishlist_data(wishlist)
        })
