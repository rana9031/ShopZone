
from django.urls import path
from .views import (
    CheckoutView,
    OrderHistoryView,
    CancelOrderView,
    InvoiceDownloadView,
    ReturnRequestView,
)

urlpatterns = [
    path("checkout/", CheckoutView.as_view(), name="checkout"),
    path("history/", OrderHistoryView.as_view(), name="order-history"),

    path(
        "cancel/<int:order_id>/",
        CancelOrderView.as_view(),
        name="cancel-order"
    ),

    path(
        "invoice/<int:order_id>/",
        InvoiceDownloadView.as_view(),
        name="download-invoice"
    ),

    path(
        "return/<int:order_id>/",
        ReturnRequestView.as_view(),
        name="return-request"
    ),
]
