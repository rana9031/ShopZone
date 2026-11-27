
from django.db import models


class Payment(models.Model):

    METHOD_CHOICES = [
        ("cod", "Cash on Delivery"),
        ("upi", "UPI"),
        ("card", "Debit/Credit Card"),
        ("netbanking", "Net Banking"),
        ("razorpay", "Razorpay"),
    ]

    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("processing", "Processing"),
        ("success", "Success"),
        ("failed", "Failed"),
        ("refunded", "Refunded"),
    ]

    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.CASCADE,
        related_name="payments"
    )

    payment_method = models.CharField(
        max_length=20,
        choices=METHOD_CHOICES
    )

    transaction_id = models.CharField(
        max_length=150,
        unique=True,
        null=True,
        blank=True
    )

    gateway_order_id = models.CharField(
        max_length=150,
        unique=True,
        null=True,
        blank=True
    )

    gateway_payment_id = models.CharField(
        max_length=150,
        unique=True,
        null=True,
        blank=True
    )

    gateway_signature = models.CharField(
        max_length=255,
        null=True,
        blank=True
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default="pending"
    )

    gateway_response = models.JSONField(
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Payment for {self.order.order_number} - {self.status}"
