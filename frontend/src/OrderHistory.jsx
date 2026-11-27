
import { useEffect, useState } from "react";
import {
  getOrderHistory,
  cancelOrder,
  downloadInvoice,
  submitReturnRequest,
} from "./api";
import "./OrderHistory.css";

const trackingSteps = [
  { status: "pending", label: "Order Placed" },
  { status: "confirmed", label: "Confirmed" },
  { status: "processing", label: "Processing" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
];

function OrderHistory({ onBack }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [expandedOrderId, setExpandedOrderId] = useState(null);

  const [returnReasons, setReturnReasons] = useState({});
  const [returnDescriptions, setReturnDescriptions] = useState({});
  const [returningId, setReturningId] = useState(null);

  const loadOrders = async () => {
    try {
      const response = await getOrderHistory();
      setOrders(response.orders || []);
    } catch (err) {
      setError(err.message || "Unable to load orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleCancelOrder = async (orderId) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this order?"
    );

    if (!confirmed) return;

    try {
      setCancellingId(orderId);
      await cancelOrder(orderId);

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.id === orderId
            ? { ...order, status: "cancelled" }
            : order
        )
      );

      alert("Order cancelled successfully!");
    } catch (err) {
      alert(err.message || "Unable to cancel order.");
    } finally {
      setCancellingId(null);
    }
  };

  const handleDownloadInvoice = async (orderId) => {
    try {
      setDownloadingId(orderId);
      await downloadInvoice(orderId);
    } catch (err) {
      alert(err.message || "Unable to download invoice.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleReturnRequest = async (orderId) => {
    const reason = returnReasons[orderId]?.trim() || "";
    const description = returnDescriptions[orderId]?.trim() || "";

    if (!reason) {
      alert("Please enter a return reason.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to submit this return request?"
    );

    if (!confirmed) return;

    try {
      setReturningId(orderId);

      const response = await submitReturnRequest(orderId, {
        reason,
        description,
      });

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.id === orderId
            ? {
                ...order,
                return_request: response.return_request,
              }
            : order
        )
      );

      alert("Return request submitted successfully!");
    } catch (err) {
      alert(err.message || "Unable to submit return request.");
    } finally {
      setReturningId(null);
    }
  };

  const formatPaymentMethod = (method) => {
    if (method === "cod") return "Cash on Delivery (COD)";
    if (method === "razorpay") return "Online Payment (Razorpay)";
    return method || "Not Available";
  };

  const getTrackingIndex = (status) => {
    return trackingSteps.findIndex(
      (step) => step.status === status
    );
  };

  const toggleOrderDetails = (orderId) => {
    setExpandedOrderId((previousId) =>
      previousId === orderId ? null : orderId
    );
  };

  return (
    <div className="order-history-page">
      <div className="order-history-header">
        <div>
          <h2>My Orders</h2>
          <p>View and track your previous orders.</p>
        </div>

        <button onClick={onBack}>Back to Shop</button>
      </div>

      {loading && <p className="order-message">Loading your orders...</p>}

      {error && <p className="order-error">{error}</p>}

      {!loading && !error && orders.length === 0 && (
        <div className="empty-orders">
          <h3>No Orders Yet!</h3>
          <p>Your placed orders will appear here.</p>
          <button onClick={onBack}>Continue Shopping</button>
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="orders-list">
          {orders.map((order) => {
            const currentIndex = getTrackingIndex(order.status);
            const isExpanded = expandedOrderId === order.id;

            return (
              <div className="order-card" key={order.id}>
                <div className="order-card-header">
                  <div>
                    <span className="order-label">Order Number</span>
                    <h3>{order.order_number}</h3>
                  </div>

                  <span className={`order-status ${order.status}`}>
                    {order.status}
                  </span>
                </div>

                <div className="order-info">
                  <p>
                    <strong>Order Date:</strong>{" "}
                    {new Date(order.created_at).toLocaleDateString("en-IN")}
                  </p>

                  <p>
                    <strong>Total Amount:</strong> ₹{order.total_amount}
                  </p>

                  <p>
                    <strong>Payment Method:</strong>{" "}
                    {formatPaymentMethod(order.payment_method)}
                  </p>

                  <p>
                    <strong>Payment Status:</strong>{" "}
                    {order.payment_status}
                  </p>
                </div>

                <div className="order-tracking">
                  <h4>Order Tracking</h4>

                  {order.status === "cancelled" ? (
                    <p className="tracking-cancelled">
                      This order has been cancelled.
                    </p>
                  ) : (
                    <div className="tracking-steps">
                      {trackingSteps.map((step, index) => (
                        <div
                          className={`tracking-step ${
                            index <= currentIndex ? "completed" : ""
                          }`}
                          key={step.status}
                        >
                          <div className="tracking-circle">
                            {index < currentIndex ? "✓" : index + 1}
                          </div>
                          <span>{step.label}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="order-products">
                  <h4>Order Items</h4>

                  {order.items.map((item, index) => (
                    <div className="order-product" key={index}>
                      <span>
                        {item.product_name} × {item.quantity}
                      </span>
                      <span>₹{item.subtotal}</span>
                    </div>
                  ))}
                </div>

                <button
                  className="view-details-button"
                  onClick={() => toggleOrderDetails(order.id)}
                >
                  {isExpanded ? "Hide Order Details" : "View Order Details"}
                </button>

                {isExpanded && (
                  <div className="order-extra-details">
                    <h4>Complete Order Details</h4>
                    <p><strong>Order Number:</strong> {order.order_number}</p>
                    <p><strong>Order ID:</strong> {order.id}</p>
                    <p>
                      <strong>Order Date:</strong>{" "}
                      {new Date(order.created_at).toLocaleString("en-IN")}
                    </p>
                    <p><strong>Order Status:</strong> {order.status}</p>
                    <p>
                      <strong>Payment Method:</strong>{" "}
                      {formatPaymentMethod(order.payment_method)}
                    </p>
                    <p>
                      <strong>Payment Status:</strong> {order.payment_status}
                    </p>
                    <p><strong>Total Amount:</strong> ₹{order.total_amount}</p>

                    <h4>Products Purchased</h4>

                    {order.items.map((item, index) => (
                      <p key={index}>
                        {item.product_name} × {item.quantity} = ₹{item.subtotal}
                      </p>
                    ))}
                  </div>
                )}

                <button
                  className="invoice-download-button"
                  onClick={() => handleDownloadInvoice(order.id)}
                  disabled={downloadingId === order.id}
                >
                  {downloadingId === order.id
                    ? "Downloading..."
                    : "Download Invoice PDF"}
                </button>

                {order.status === "delivered" && (
                  <div className="return-request-section">
                    {order.return_request ? (
                      <>
                        <h4>Return Request Submitted</h4>

                        <p>
                          <strong>Reason:</strong>{" "}
                          {order.return_request.reason}
                        </p>

                        <p>
                          <strong>Status:</strong>{" "}
                          {order.return_request.status}
                        </p>

                        {order.return_request.admin_note && (
                          <p>
                            <strong>Admin Note:</strong>{" "}
                            {order.return_request.admin_note}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <h4>Request Return / Refund</h4>

                        <input
                          type="text"
                          placeholder="Enter return reason"
                          value={returnReasons[order.id] || ""}
                          onChange={(e) =>
                            setReturnReasons((previous) => ({
                              ...previous,
                              [order.id]: e.target.value,
                            }))
                          }
                        />

                        <textarea
                          placeholder="Describe your problem (optional)"
                          value={returnDescriptions[order.id] || ""}
                          onChange={(e) =>
                            setReturnDescriptions((previous) => ({
                              ...previous,
                              [order.id]: e.target.value,
                            }))
                          }
                        />

                        <button
                          className="return-request-button"
                          onClick={() => handleReturnRequest(order.id)}
                          disabled={returningId === order.id}
                        >
                          {returningId === order.id
                            ? "Submitting..."
                            : "Submit Return Request"}
                        </button>
                      </>
                    )}
                  </div>
                )}

                {order.status === "pending" &&
                  order.payment_status !== "paid" && (
                    <button
                      className="cancel-order-button"
                      onClick={() => handleCancelOrder(order.id)}
                      disabled={cancellingId === order.id}
                    >
                      {cancellingId === order.id
                        ? "Cancelling..."
                        : "Cancel Order"}
                    </button>
                  )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default OrderHistory;
