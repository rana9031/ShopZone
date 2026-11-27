
import React, { useEffect, useState } from "react";
import "./ProductDetails.css";
import {
  getProductReviews,
  addProductReview,
  getCurrentUser,
  updateProductReview,
  deleteProductReview,
} from "./api";

function ProductDetails({
  product,
  onBack,
  onAddToCart,
  onToggleWishlist,
  isWishlisted,
}) {
  const [quantity, setQuantity] = useState(1);

  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [currentUser, setCurrentUser] = useState(null);

  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");

  const [editingReviewId, setEditingReviewId] = useState(null);

  const [reviewLoading, setReviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");

  const stock = Number(product?.stock ?? 0);
  const price = Number(product?.price ?? 0);
  const oldPrice = Number(product?.oldPrice ?? 0);

  useEffect(() => {
    if (product?.id) {
      loadReviews();
      loadCurrentUser();
      setQuantity(1);
      cancelEdit();
    }
  }, [product?.id]);

  async function loadCurrentUser() {
    try {
      const data = await getCurrentUser();
      setCurrentUser(data);
    } catch (error) {
      setCurrentUser(null);
    }
  }

  async function loadReviews() {
    try {
      setReviewLoading(true);
      setReviewError("");

      const data = await getProductReviews(product.id);

      setReviews(data.reviews || []);
      setAverageRating(Number(data.average_rating || 0));
      setTotalReviews(Number(data.total_reviews || 0));
    } catch (error) {
      setReviewError(error.message);
    } finally {
      setReviewLoading(false);
    }
  }

  const increaseQuantity = () => {
    if (quantity < stock) {
      setQuantity((previous) => previous + 1);
    }
  };

  const decreaseQuantity = () => {
    if (quantity > 1) {
      setQuantity((previous) => previous - 1);
    }
  };

  const handleAddToCart = () => {
    if (stock <= 0) return;
    onAddToCart?.(product, quantity);
  };

  function cancelEdit() {
    setEditingReviewId(null);
    setRating(5);
    setReviewTitle("");
    setReviewComment("");
    setReviewError("");
    setReviewMessage("");
  }

  function handleEditReview(review) {
    setEditingReviewId(review.id);
    setRating(review.rating);
    setReviewTitle(review.title || "");
    setReviewComment(review.comment || "");
    setReviewError("");
    setReviewMessage("");

    document
      .getElementById("review-form")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function handleReviewSubmit(event) {
    event.preventDefault();

    if (!reviewComment.trim()) {
      setReviewError("Please write your review.");
      return;
    }

    try {
      setSubmitting(true);
      setReviewError("");
      setReviewMessage("");

      let result;

      const reviewData = {
        rating,
        title: reviewTitle,
        comment: reviewComment,
      };

      if (editingReviewId) {
        result = await updateProductReview(
          editingReviewId,
          reviewData
        );
      } else {
        result = await addProductReview(product.id, reviewData);
      }

      setReviewMessage(
        result?.message ||
          (editingReviewId
            ? "Review updated successfully!"
            : "Review submitted successfully!")
      );

      setEditingReviewId(null);
      setRating(5);
      setReviewTitle("");
      setReviewComment("");

      await loadReviews();
    } catch (error) {
      setReviewError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteReview(reviewId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this review?"
    );

    if (!confirmed) return;

    try {
      setReviewError("");
      setReviewMessage("");

      const result = await deleteProductReview(reviewId);

      setReviewMessage(
        result?.message || "Review deleted successfully!"
      );

      if (editingReviewId === reviewId) {
        cancelEdit();
      }

      await loadReviews();
    } catch (error) {
      setReviewError(error.message);
    }
  }

  if (!product) {
    return <div className="product-details-error">Product not found.</div>;
  }

  return (
    <div className="product-details-page">
      <button className="back-to-shop" onClick={onBack}>
        ← Back to Shop
      </button>

      <div className="product-details-container">
        <div className="product-details-image">
          {product.image_url ? (
            <img src={product.image_url} alt={product.name} />
          ) : (
            <div className="product-no-image">🛍️</div>
          )}
        </div>

        <div className="product-details-info">
          <span className="details-category">
            {product.category || "General"}
          </span>

          <h1>{product.name}</h1>

          <div className="details-rating">
            ⭐ {averageRating > 0
              ? `${averageRating.toFixed(1)} / 5 (${totalReviews} reviews)`
              : "No reviews yet"}
          </div>

          <div className="details-price">
            <span>₹{price.toFixed(2)}</span>
            {oldPrice > price && (
              <del>₹{oldPrice.toFixed(2)}</del>
            )}
          </div>

          {oldPrice > price && (
            <p className="details-discount">
              You save ₹{(oldPrice - price).toFixed(2)}
            </p>
          )}

          <div
            className={`details-stock ${
              stock > 0 ? "in-stock" : "out-stock"
            }`}
          >
            {stock > 0
              ? `In Stock (${stock} available)`
              : "Out of Stock"}
          </div>

          <div className="details-description">
            <h3>Product Description</h3>
            <p>
              {product.description ||
                "Product details and description will be updated soon."}
            </p>
          </div>

          <div className="quantity-section">
            <span>Quantity:</span>

            <div className="quantity-controls">
              <button
                onClick={decreaseQuantity}
                disabled={quantity <= 1}
              >
                −
              </button>

              <span>{quantity}</span>

              <button
                onClick={increaseQuantity}
                disabled={quantity >= stock}
              >
                +
              </button>
            </div>
          </div>

          <div className="details-total">
            Total: ₹{(price * quantity).toFixed(2)}
          </div>

          <div className="details-buttons">
            <button
              className="details-cart-button"
              onClick={handleAddToCart}
              disabled={stock <= 0}
            >
              🛒 Add to Cart
            </button>

            <button
              className="details-wishlist-button"
              onClick={() => onToggleWishlist?.(product)}
            >
              {isWishlisted
                ? "❤️ Remove Wishlist"
                : "♡ Add to Wishlist"}
            </button>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="product-reviews-section">
        <h2>Customer Reviews & Ratings</h2>

        <div className="reviews-summary">
          <h3>⭐ {averageRating.toFixed(1)} / 5</h3>
          <p>Based on {totalReviews} customer reviews</p>
        </div>

        {/* Add / Edit Review Form */}
        <div className="add-review-box" id="review-form">
          <h3>
            {editingReviewId ? "Edit Your Review" : "Write Your Review"}
          </h3>

          <form onSubmit={handleReviewSubmit}>
            <label>Your Rating</label>

            <div className="review-star-selector">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className={star <= rating ? "selected-star" : ""}
                  aria-label={`Rate ${star} out of 5`}
                >
                  ★
                </button>
              ))}
            </div>

            <label htmlFor="review-title">
              Review Title (Optional)
            </label>

            <input
              id="review-title"
              type="text"
              placeholder="Enter review title"
              maxLength={150}
              value={reviewTitle}
              onChange={(event) =>
                setReviewTitle(event.target.value)
              }
            />

            <label htmlFor="review-comment">
              Your Review
            </label>

            <textarea
              id="review-comment"
              placeholder="Share your experience with this product..."
              rows="4"
              value={reviewComment}
              onChange={(event) =>
                setReviewComment(event.target.value)
              }
              required
            />

            {reviewError && (
              <p className="review-error">{reviewError}</p>
            )}

            {reviewMessage && (
              <p className="review-success">{reviewMessage}</p>
            )}

            <button
              type="submit"
              className="submit-review-button"
              disabled={submitting}
            >
              {submitting
                ? "Please wait..."
                : editingReviewId
                ? "Update Review"
                : "Submit Review"}
            </button>

            {editingReviewId && (
              <button
                type="button"
                onClick={cancelEdit}
                className="cancel-edit-review-button"
              >
                Cancel Edit
              </button>
            )}
          </form>
        </div>

        {/* Existing Reviews */}
        <div className="customer-reviews-list">
          <h3>What Customers Say</h3>

          {reviewLoading ? (
            <p>Loading reviews...</p>
          ) : reviews.length === 0 ? (
            <p>No customer reviews yet. Be the first to review!</p>
          ) : (
            reviews.map((review) => {
              const isOwner =
                currentUser &&
                Number(review.user) === Number(currentUser.id);

              return (
                <div className="customer-review-card" key={review.id}>
                  <div className="customer-review-header">
                    <strong>
                      {review.username || "Customer"}
                    </strong>

                    <span>
                      {"★".repeat(review.rating)}
                      {"☆".repeat(5 - review.rating)}
                    </span>
                  </div>

                  {review.title && <h4>{review.title}</h4>}

                  <p>{review.comment}</p>

                  <small>
                    {new Date(review.created_at).toLocaleDateString()}
                  </small>

                  {isOwner && (
                    <div className="review-owner-actions">
                      <button
                        type="button"
                        onClick={() => handleEditReview(review)}
                        className="edit-review-button"
                      >
                        ✏️ Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteReview(review.id)}
                        className="delete-review-button"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

export default ProductDetails;
