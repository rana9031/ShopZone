
from django.db.models import Avg, Count
from django.shortcuts import get_object_or_404

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, AllowAny

from products.models import Product
from .models import Review
from .serializers import ReviewSerializer


class ProductReviewListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, product_id):
        product = get_object_or_404(Product, id=product_id)

        reviews = Review.objects.filter(
            product=product,
            is_approved=True
        ).select_related("user")

        summary = reviews.aggregate(
            average_rating=Avg("rating"),
            total_reviews=Count("id")
        )

        serializer = ReviewSerializer(reviews, many=True)

        return Response({
            "product_id": product.id,
            "average_rating": round(summary["average_rating"] or 0, 1),
            "total_reviews": summary["total_reviews"],
            "reviews": serializer.data
        })


class CreateReviewView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, product_id):
        product = get_object_or_404(Product, id=product_id)

        if Review.objects.filter(
            user=request.user,
            product=product
        ).exists():
            return Response(
                {"message": "You have already reviewed this product."},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = ReviewSerializer(data={
            **request.data,
            "product": product.id
        })

        if serializer.is_valid():
            serializer.save(user=request.user)
            return Response({
                "message": "Review submitted successfully!",
                "review": serializer.data
            }, status=status.HTTP_201_CREATED)

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )


class UpdateDeleteReviewView(APIView):
    permission_classes = [IsAuthenticated]

    def put(self, request, review_id):
        review = get_object_or_404(
            Review,
            id=review_id,
            user=request.user
        )

        serializer = ReviewSerializer(
            review,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():
            serializer.save()
            return Response({
                "message": "Review updated successfully!",
                "review": serializer.data
            })

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    def delete(self, request, review_id):
        review = get_object_or_404(
            Review,
            id=review_id,
            user=request.user
        )

        review.delete()

        return Response({
            "message": "Review deleted successfully!"
        })
