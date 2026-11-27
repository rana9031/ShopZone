
from django.urls import path

from .views import (
    ProductReviewListView,
    CreateReviewView,
    UpdateDeleteReviewView,
)

urlpatterns = [
    path(
        "product/<int:product_id>/",
        ProductReviewListView.as_view(),
        name="product-reviews"
    ),
    path(
        "product/<int:product_id>/add/",
        CreateReviewView.as_view(),
        name="add-review"
    ),
    path(
        "<int:review_id>/",
        UpdateDeleteReviewView.as_view(),
        name="update-delete-review"
    ),
]
