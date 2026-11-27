from django.contrib import admin
from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        'order',
        'payment_method',
        'transaction_id',
        'amount',
        'status',
        'created_at',
    )

    search_fields = ('transaction_id', 'order__order_number')
    list_filter = ('payment_method', 'status', 'created_at')