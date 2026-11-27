
from django.contrib import admin, messages
from .models import Order, OrderItem, ReturnRequest


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = (
        "product_name",
        "product_price",
        "quantity",
        "subtotal",
    )


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "order_number",
        "user",
        "full_name",
        "total_amount",
        "status",
        "payment_status",
        "created_at",
    )

    list_editable = ("status",)
    search_fields = ("order_number", "full_name", "email")
    list_filter = ("status", "payment_status", "created_at")
    inlines = [OrderItemInline]
    list_per_page = 20

    actions = [
        "mark_confirmed",
        "mark_processing",
        "mark_shipped",
        "mark_delivered",
    ]

    @admin.action(description="Mark selected orders as Confirmed")
    def mark_confirmed(self, request, queryset):
        queryset.update(status="confirmed")
        self.message_user(
            request, "Orders marked as Confirmed.", messages.SUCCESS
        )

    @admin.action(description="Mark selected orders as Processing")
    def mark_processing(self, request, queryset):
        queryset.update(status="processing")
        self.message_user(
            request, "Orders marked as Processing.", messages.SUCCESS
        )

    @admin.action(description="Mark selected orders as Shipped")
    def mark_shipped(self, request, queryset):
        queryset.update(status="shipped")
        self.message_user(
            request, "Orders marked as Shipped.", messages.SUCCESS
        )

    @admin.action(description="Mark selected orders as Delivered")
    def mark_delivered(self, request, queryset):
        queryset.update(status="delivered")
        self.message_user(
            request, "Orders marked as Delivered.", messages.SUCCESS
        )


@admin.register(ReturnRequest)
class ReturnRequestAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "order",
        "user",
        "reason",
        "status",
        "created_at",
    )

    list_display_links = ("id", "order")

    list_filter = ("status", "created_at")

    search_fields = (
        "order__order_number",
        "user__username",
        "reason",
    )

    list_editable = ("status",)
    readonly_fields = ("order", "user", "created_at", "updated_at")

    list_per_page = 20
