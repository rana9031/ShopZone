
import React, { useState } from "react";
import {
  sendChatMessage,
  getOrderHistory,
  cancelOrder,
} from "./api";
import "./Chatbot.css";

function Chatbot({ user }) {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cancellingOrderId, setCancellingOrderId] = useState(null);

  async function handleSend() {
    const text = message.trim();

    if (!text || loading) return;

    setMessages((prev) => [...prev, { role: "user", text }]);
    setMessage("");
    setLoading(true);

    try {
      const cancelIntent =
        /\b(cancel|cancellation|cancelled)\b/i.test(text) ||
        /(order cancel|mera order|order ko cancel)/i.test(text);

      if (cancelIntent) {
        const data = await getOrderHistory();
        const orders = data.orders || [];

        const requestedOrder = orders.find((order) =>
          text.toUpperCase().includes(order.order_number.toUpperCase())
        );

        const pendingOrders = orders.filter(
          (order) =>
            order.status === "pending" &&
            order.payment_status !== "paid"
        );

        const order = requestedOrder
          ? requestedOrder
          : pendingOrders[0];

        if (!order) {
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              text: "I could not find an eligible pending order to cancel. Please check your Order History.",
            },
          ]);
        } else if (
          order.status !== "pending" ||
          order.payment_status === "paid"
        ) {
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              text: `Order ${order.order_number} cannot be cancelled through this option. Please contact support if you need help.`,
            },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              text: `I found your pending order.\n\nOrder Number: ${order.order_number}\nTotal Amount: Rs. ${order.total_amount}\n\nDo you want to cancel this order?`,
              cancellationOrder: order,
            },
          ]);
        }
      } else {
        const data = await sendChatMessage(text, sessionId);

        setSessionId(data.session_id);

        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: data.reply },
        ]);
      }
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: error.message || "Unable to connect. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmCancellation(order) {
    if (cancellingOrderId || !order) return;

    setCancellingOrderId(order.id);

    try {
      const data = await cancelOrder(order.id);

      setMessages((prev) => [
        ...prev.map((item) =>
          item.cancellationOrder?.id === order.id
            ? { ...item, cancellationOrder: null }
            : item
        ),
        {
          role: "assistant",
          text: data.message || "Your order has been cancelled successfully!",
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: error.message || "Unable to cancel this order.",
        },
      ]);
    } finally {
      setCancellingOrderId(null);
    }
  }

  function handleKeepOrder(orderId) {
    setMessages((prev) => [
      ...prev.map((item) =>
        item.cancellationOrder?.id === orderId
          ? { ...item, cancellationOrder: null }
          : item
      ),
      {
        role: "assistant",
        text: "No problem! Your order has not been cancelled.",
      },
    ]);
  }

  return (
    <div className="shopzone-chatbot">
      {isOpen && (
        <div className="chatbot-window">
          <div className="chatbot-header">
            <div>
              <h3>ShopZone AI</h3>
              <span>Your shopping assistant</span>
            </div>

            <button onClick={() => setIsOpen(false)}>×</button>
          </div>

          {!user ? (
            <div className="chatbot-login-message">
              Please login to use ShopZone AI Assistant.
            </div>
          ) : (
            <>
              <div className="chatbot-messages">
                {messages.length === 0 && (
                  <div className="chatbot-welcome">
                    Hello! Welcome to ShopZone. How can I help you today?
                  </div>
                )}

                {messages.map((item, index) => (
                  <div
                    key={index}
                    className={`chatbot-message ${item.role}`}
                  >
                    <div style={{ whiteSpace: "pre-line" }}>
                      {item.text}
                    </div>

                    {item.cancellationOrder && (
                      <div style={{ marginTop: "12px" }}>
                        <button
                          onClick={() =>
                            handleConfirmCancellation(
                              item.cancellationOrder
                            )
                          }
                          disabled={cancellingOrderId !== null}
                          style={{ marginRight: "8px" }}
                        >
                          {cancellingOrderId ===
                          item.cancellationOrder.id
                            ? "Cancelling..."
                            : "Confirm Cancellation"}
                        </button>

                        <button
                          onClick={() =>
                            handleKeepOrder(item.cancellationOrder.id)
                          }
                          disabled={cancellingOrderId !== null}
                        >
                          Keep Order
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {loading && (
                  <div className="chatbot-message assistant">
                    Thinking...
                  </div>
                )}
              </div>

              <div className="chatbot-input-area">
                <input
                  type="text"
                  placeholder="Ask something..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSend();
                  }}
                  disabled={loading || cancellingOrderId !== null}
                />

                <button
                  onClick={handleSend}
                  disabled={loading || !message.trim()}
                >
                  Send
                </button>
              </div>
            </>
          )}
        </div>
      )}

      <button
        className="chatbot-toggle"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open ShopZone AI chatbot"
      >
        {isOpen ? "×" : "AI"}
      </button>
    </div>
  );
}

export default Chatbot;
