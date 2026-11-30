
const API_BASE_URL =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1"
    ? "http://localhost:8000/api"
    : "https://shopzone-v6mn.onrender.com/api";

async function apiRequest(endpoint, options = {}) {
  const method = (options.method || "GET").toUpperCase();

  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  // CSRF Token
  if (["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
    const csrfResponse = await fetch(`${API_BASE_URL}/csrf/`, {
      credentials: "include",
    });

    const csrfData = await csrfResponse.json();

    if (!csrfResponse.ok || !csrfData.csrfToken) {
      throw new Error("Unable to get CSRF token");
    }

    headers["X-CSRFToken"] = csrfData.csrfToken;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    credentials: "include",
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.detail || data.message || data.error || "Something went wrong"
    );
  }

  return data;
}

// Products
export async function getProducts() {
  return apiRequest("/products/");
}

// Categories
export async function getCategories() {
  return apiRequest("/categories/");
}

// Register
export async function registerUser(userData) {
  return apiRequest("/accounts/register/", {
    method: "POST",
    body: JSON.stringify(userData),
  });
}

// Login
export async function loginUser(userData) {
  return apiRequest("/accounts/login/", {
    method: "POST",
    body: JSON.stringify(userData),
  });
}

// Logout
export async function logoutUser() {
  return apiRequest("/accounts/logout/", {
    method: "POST",
  });
}

// Current User
export async function getCurrentUser() {
  return apiRequest("/accounts/me/");
}

// Cart
export async function getCart() {
  return apiRequest("/cart/");
}

export async function addToCart(productId, quantity = 1) {
  return apiRequest("/cart/add/", {
    method: "POST",
    body: JSON.stringify({
      product_id: productId,
      quantity: quantity,
    }),
  });
}

export async function updateCartItem(itemId, quantity) {
  return apiRequest(`/cart/update/${itemId}/`, {
    method: "PATCH",
    body: JSON.stringify({ quantity }),
  });
}

export async function removeCartItem(itemId) {
  return apiRequest(`/cart/remove/${itemId}/`, {
    method: "DELETE",
  });
}

export async function clearCart() {
  return apiRequest("/cart/clear/", {
    method: "DELETE",
  });
}

// Wishlist
export async function getWishlist() {
  return apiRequest("/wishlist/");
}

export async function addToWishlist(productId) {
  return apiRequest("/wishlist/add/", {
    method: "POST",
    body: JSON.stringify({ product_id: productId }),
  });
}

export async function removeFromWishlist(itemId) {
  return apiRequest(`/wishlist/remove/${itemId}/`, {
    method: "DELETE",
  });
}

export async function clearWishlist() {
  return apiRequest("/wishlist/clear/", {
    method: "DELETE",
  });
}

// Checkout
export async function checkoutOrder(orderData) {
  return apiRequest("/orders/checkout/", {
    method: "POST",
    body: JSON.stringify(orderData),
  });
}

// Razorpay: Create Payment
export async function createPayment(orderId) {
  return apiRequest("/payments/create/", {
    method: "POST",
    body: JSON.stringify({
      order_id: orderId,
    }),
  });
}

// Razorpay: Verify Payment
export async function verifyPayment(paymentData) {
  return apiRequest("/payments/verify/", {
    method: "POST",
    body: JSON.stringify(paymentData),
  });
}

// Order History
export async function getOrderHistory() {
  return apiRequest("/orders/history/");
}

// Cancel Order
export async function cancelOrder(orderId) {
  return apiRequest(`/orders/cancel/${orderId}/`, {
    method: "POST",
  });
}

// Download Order Invoice PDF
export async function downloadInvoice(orderId) {
  const response = await fetch(
    `${API_BASE_URL}/orders/invoice/${orderId}/`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  if (!response.ok) {
    let message = "Unable to download invoice.";

    try {
      const errorData = await response.json();
      message = errorData.message || errorData.detail || message;
    } catch {
      // Keep the default error message.
    }

    throw new Error(message);
  }

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = `ShopZone-Invoice-${orderId}.pdf`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.URL.revokeObjectURL(downloadUrl);
}

// Reviews & Ratings
export async function getProductReviews(productId) {
  return apiRequest(`/reviews/product/${productId}/`);
}

export async function addProductReview(productId, reviewData) {
  return apiRequest(`/reviews/product/${productId}/add/`, {
    method: "POST",
    body: JSON.stringify(reviewData),
  });
}

export async function updateProductReview(reviewId, reviewData) {
  return apiRequest(`/reviews/${reviewId}/`, {
    method: "PUT",
    body: JSON.stringify(reviewData),
  });
}

export async function deleteProductReview(reviewId) {
  return apiRequest(`/reviews/${reviewId}/`, {
    method: "DELETE",
  });
}

// AI Chatbot
export async function sendChatMessage(message, sessionId = null) {
  return apiRequest("/assistant/chat/", {
    method: "POST",
    body: JSON.stringify({
      message: message,
      session_id: sessionId,
    }),
  });
}

// Return / Refund Request
export async function submitReturnRequest(orderId, returnData) {
  return apiRequest(`/orders/return/${orderId}/`, {
    method: "POST",
    body: JSON.stringify(returnData),
  });
}
