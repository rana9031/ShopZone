
import "./Checkout.css";
import { useState } from "react";
import {
  checkoutOrder,
  createPayment,
  verifyPayment,
} from "./api";

function Checkout({ onBack, onOrderPlaced }) {
  const [formData, setFormData] = useState({
    full_name: "",
    phone_number: "",
    email: "",
    address: "",
    city: "",
    state: "",
    postal_code: "",
    notes: "",
  });

  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pendingOrder, setPendingOrder] = useState(null);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }

      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";

      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);

      document.body.appendChild(script);
    });
  };

  const startOnlinePayment = async (order) => {
    const loaded = await loadRazorpayScript();

    if (!loaded) {
      throw new Error("Unable to load Razorpay. Please try again.");
    }

    const paymentData = await createPayment(order.id);

    return new Promise((resolve, reject) => {
      const options = {
        key: paymentData.key_id,
        amount: paymentData.amount,
        currency: paymentData.currency,
        name: "ShopZone",
        description: `Order ${paymentData.order_number}`,
        order_id: paymentData.razorpay_order_id,

        handler: async function (response) {
          try {
            const verification = await verifyPayment({
              order_id: order.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            resolve(verification);
          } catch (err) {
            reject(err);
          }
        },

        modal: {
          ondismiss: function () {
            reject(new Error("Payment window closed. You can try again."));
          },
        },

        theme: {
          color: "#2563eb",
        },
      };

      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", function () {
        reject(new Error("Payment failed. Please try again."));
      });

      razorpay.open();
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (paymentMethod === "cod") {
        const response = await checkoutOrder({
          ...formData,
          payment_method: "cod",
        });

        alert(
          `Order placed successfully!\nOrder Number: ${response.order.order_number}`
        );

        if (onOrderPlaced) {
          onOrderPlaced(response.order);
        }

        return;
      }

      // Create order only once. Reuse it if payment needs retry.
      let order = pendingOrder;

      if (!order) {
        const response = await checkoutOrder({
          ...formData,
          payment_method: "razorpay",
        });

        order = response.order;
        setPendingOrder(order);
      }

      const verification = await startOnlinePayment(order);

      alert(
        `Payment successful!\nOrder Number: ${verification.order_number}`
      );

      if (onOrderPlaced) {
        onOrderPlaced(order);
      }
    } catch (err) {
      setError(err.message || "Unable to process your order.");
    } finally {
      setLoading(false);
    }
  };

  const fields = [
    { name: "full_name", label: "Full Name", required: true },
    { name: "phone_number", label: "Phone Number", required: true },
    { name: "email", label: "Email", type: "email", required: true },
    { name: "address", label: "Full Address", required: true },
    { name: "city", label: "City", required: true },
    { name: "state", label: "State", required: true },
    { name: "postal_code", label: "PIN Code", required: true },
  ];

  return (
    <div className="checkout-page">
      <h2>Checkout</h2>
      <p>Enter your delivery details to place your order.</p>

      {error && <p className="checkout-error">{error}</p>}

      <form onSubmit={handleSubmit}>
        {fields.map((field) => (
          <div className="checkout-field" key={field.name}>
            <label htmlFor={field.name}>{field.label}</label>
            <input
              id={field.name}
              name={field.name}
              type={field.type || "text"}
              value={formData[field.name]}
              onChange={handleChange}
              required={field.required}
              disabled={loading || !!pendingOrder}
            />
          </div>
        ))}

        <div className="checkout-field">
          <label htmlFor="notes">Order Notes (Optional)</label>
          <textarea
            id="notes"
            name="notes"
            value={formData.notes}
            onChange={handleChange}
            disabled={loading || !!pendingOrder}
          />
        </div>

        <div className="checkout-field">
          <label>Choose Payment Method</label>

          <label>
            <input
              type="radio"
              name="payment_method"
              value="cod"
              checked={paymentMethod === "cod"}
              onChange={(e) => setPaymentMethod(e.target.value)}
              disabled={loading || !!pendingOrder}
            />
            Cash on Delivery
          </label>

          <label>
            <input
              type="radio"
              name="payment_method"
              value="razorpay"
              checked={paymentMethod === "razorpay"}
              onChange={(e) => setPaymentMethod(e.target.value)}
              disabled={loading || !!pendingOrder}
            />
            Online Payment (Razorpay)
          </label>
        </div>

        <button type="submit" disabled={loading}>
          {loading
            ? "Please wait..."
            : pendingOrder
              ? "Retry Online Payment"
              : paymentMethod === "cod"
                ? "Place Order"
                : "Proceed to Payment"}
        </button>

        <button
          type="button"
          onClick={onBack}
          disabled={loading}
        >
          Back to Cart
        </button>
      </form>
    </div>
  );
}

export default Checkout;
