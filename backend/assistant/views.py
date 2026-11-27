
import os
import json
import time

from django.http import JsonResponse
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_protect
from django.db.models import Q

from google import genai

from .models import ChatSession, ChatMessage
from products.models import Product
from orders.models import Order


@require_POST
@csrf_protect
def chat(request):

    if not request.user.is_authenticated:
        return JsonResponse(
            {"error": "Please login first."},
            status=401
        )

    try:
        data = json.loads(request.body)

        message = data.get("message", "").strip()
        session_id = data.get("session_id")

        if not message:
            return JsonResponse(
                {"error": "Message cannot be empty."},
                status=400
            )

        api_key = os.getenv("GEMINI_API_KEY")

        if not api_key:
            return JsonResponse(
                {"error": "Gemini API key is not configured."},
                status=500
            )

        # Create or get chat session
        if session_id:
            session = ChatSession.objects.get(
                id=session_id,
                user=request.user
            )
        else:
            session = ChatSession.objects.create(
                user=request.user,
                title=message[:50]
            )

        # Get previous chat history
        history = ChatMessage.objects.filter(
            session=session
        ).order_by("-created_at")[:20]

        history = list(reversed(history))

        # Get active products
        products = Product.objects.filter(
            is_active=True
        ).select_related("category")

        matching_products = products.filter(
            Q(name__icontains=message) |
            Q(description__icontains=message) |
            Q(category__name__icontains=message)
        ).distinct()

        if matching_products.exists():
            product_list = matching_products[:20]
        else:
            product_list = products.order_by(
                "-is_featured",
                "-created_at"
            )[:30]

        # Prepare product information
        product_context = ""

        if product_list:
            product_context = "\nSHOPZONE DATABASE PRODUCTS:\n"

            for product in product_list:
                category_name = (
                    product.category.name
                    if product.category else "General"
                )

                stock_status = (
                    "In Stock" if product.stock > 0
                    else "Out of Stock"
                )

                product_context += f"""
Product Name: {product.name}
Category: {category_name}
Price: Rs. {product.price}
Discount Price: {product.discount_price if product.discount_price is not None else "No discount"}
Final Price: Rs. {product.final_price}
Stock: {product.stock}
Availability: {stock_status}
Description: {product.description}

"""
        else:
            product_context = """
No active products are currently available.
"""

        # Get only the logged-in user's orders
        user_orders = Order.objects.filter(
            user=request.user
        ).prefetch_related("items").order_by("-created_at")[:10]

        # Prepare order information
        order_context = "\nCUSTOMER'S OWN ORDER INFORMATION:\n"

        if user_orders.exists():

            for order in user_orders:
                order_context += f"""
Order Number: {order.order_number}
Order Date: {order.created_at.strftime("%d-%m-%Y")}
Order Status: {order.get_status_display()}
Payment Method: {order.get_payment_method_display()}
Payment Status: {order.get_payment_status_display()}
Subtotal: Rs. {order.subtotal}
Shipping Charge: Rs. {order.shipping_charge}
Total Amount: Rs. {order.total_amount}

Order Items:
"""

                for item in order.items.all():
                    order_context += f"""
- Product: {item.product_name}
- Quantity: {item.quantity}
- Price: Rs. {item.product_price}
- Item Subtotal: Rs. {item.subtotal}
"""

                order_context += "\n"

        else:
            order_context += """
This customer has not placed any orders yet.
"""

        # AI instructions
        prompt = f"""
You are ShopZone's helpful shopping assistant.

Help customers with products, prices, stock,
orders, payments and general shopping questions.

IMPORTANT RULES:

1. Use only the supplied ShopZone database information.
2. Never invent product names, prices or stock.
3. Never invent order numbers or order statuses.
4. Show only the logged-in customer's order information.
5. If no order exists, clearly say no orders were found.
6. Do not claim an order has been cancelled or delivered
   unless the database status confirms it.
7. Do not promise a delivery date because no delivery date
   is available in the supplied information.
8. Never reveal private address, phone number or email.
9. Do not claim to perform actions such as cancelling orders.
10. Give simple and friendly answers.

{product_context}

{order_context}

PREVIOUS CONVERSATION:
"""

        for item in history:
            role = "User" if item.role == "user" else "Assistant"
            prompt += f"\n{role}: {item.message}"

        prompt += f"\nUser: {message}\nAssistant:"

        # Connect to Gemini
        client = genai.Client(api_key=api_key)

        response = None

        for attempt in range(3):
            try:
                response = client.models.generate_content(
                    model="gemini-3.5-flash-lite",
                    contents=prompt
                )
                break

            except Exception as e:
                error_text = str(e)

                if (
                    ("503" in error_text or "UNAVAILABLE" in error_text)
                    and attempt < 2
                ):
                    print(
                        f"Gemini busy. Retry attempt {attempt + 1}",
                        flush=True
                    )
                    time.sleep(3 * (attempt + 1))
                else:
                    raise

        if not response or not response.text:
            raise Exception("Gemini returned an empty response.")

        reply = response.text.strip()

        # Save conversation
        ChatMessage.objects.create(
            session=session,
            role="user",
            message=message
        )

        ChatMessage.objects.create(
            session=session,
            role="assistant",
            message=reply
        )

        return JsonResponse({
            "session_id": session.id,
            "reply": reply
        })

    except ChatSession.DoesNotExist:
        return JsonResponse(
            {"error": "Chat session not found."},
            status=404
        )

    except Exception as e:
        print("GEMINI CHATBOT ERROR:", repr(e), flush=True)

        return JsonResponse(
            {"error": str(e)},
            status=500
        )
