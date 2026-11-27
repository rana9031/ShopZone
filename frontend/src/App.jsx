import Chatbot from "./Chatbot";
import { useEffect, useMemo, useState } from "react";
import "./App.css";

import {
  getProducts,
  getCategories,
  getCurrentUser,
  logoutUser,
  getCart,
  addToCart as addToCartAPI,
  updateCartItem,
  removeCartItem,
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} from "./api";

import Auth from "./Auth";
import Checkout from "./Checkout";
import OrderHistory from "./OrderHistory";
import ProductDetails from "./ProductDetails";

const getProductStyle = (category = "") => {
  const styles = {
    Electronics: { emoji: "🎧", color: "#e0e7ff" },
    Fashion: { emoji: "👕", color: "#fce7f3" },
    Footwear: { emoji: "👟", color: "#ffedd5" },
    Bags: { emoji: "🎒", color: "#dcfce7" },
  };

  return styles[category] || { emoji: "🛍️", color: "#ede9fe" };
};

const formatCartItems = (cartData, products) => {
  return (cartData.items || []).map((item) => {
    const product = products.find(
      (p) => p.id === item.product_id
    );

    return {
      ...(product || {}),
      id: item.id,
      productId: item.product_id,
      name: item.product_name,
      price: Number(item.price),
      quantity: item.quantity,
      stock: product?.stock ?? 999999,
      subtotal: Number(item.subtotal),
    };
  });
};

const formatWishlistItems = (wishlistData, products) => {
  return (wishlistData.items || []).map((item) => {
    const product = products.find(
      (p) => p.id === item.product_id
    );

    return {
      ...(product || {}),
      id: item.product_id,
      wishlistItemId: item.id,
      name: item.product_name,
      price: Number(item.price),
    };
  });
};

function App() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([
    { name: "All", emoji: "🛍️" },
  ]);

  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("default");

  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);

  const [showCart, setShowCart] = useState(false);
  const [showWishlist, setShowWishlist] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showOrderHistory, setShowOrderHistory] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [notice, setNotice] = useState("");

  const [showAuth, setShowAuth] = useState(false);
  const [user, setUser] = useState(null);

  const showMessage = (message) => {
    setNotice(message);
    setTimeout(() => setNotice(""), 3000);
  };

  // Check login session
  useEffect(() => {
    getCurrentUser()
      .then((userData) => setUser(userData))
      .catch(() => setUser(null));
  }, []);

  // Load products and categories
  useEffect(() => {
    const loadShopData = async () => {
      try {
        setLoading(true);
        setApiError("");

        const [productData, categoryData] = await Promise.all([
          getProducts(),
          getCategories(),
        ]);

        const formattedProducts = productData.map((product) => {
          const categoryName = product.category?.name || "Other";
          const style = getProductStyle(categoryName);

          return {
            id: product.id,
            name: product.name,
            description: product.description || "",
            category: categoryName,
            price: Number(product.final_price ?? product.price),
            oldPrice: Number(product.price),
            rating: null,
            emoji: style.emoji,
            color: style.color,
            image_url: product.image_url,
            stock: product.stock,
            created_at: product.created_at,
          };
        });

        setProducts(formattedProducts);

        const formattedCategories = [
          { name: "All", emoji: "🛍️" },
          ...categoryData.map((item) => ({
            name: item.name,
            emoji: getProductStyle(item.name).emoji,
          })),
        ];

        setCategories(formattedCategories);
      } catch (error) {
        console.error("ShopZone API Error:", error);
        setApiError(
          "Unable to load products. Please check the backend server."
        );
      } finally {
        setLoading(false);
      }
    };

    loadShopData();
  }, []);

  // Load user's database cart
  useEffect(() => {
    if (!user) {
      setCart([]);
      return;
    }

    let cancelled = false;

    const loadCartData = async () => {
      try {
        const cartData = await getCart();

        if (!cancelled) {
          setCart(formatCartItems(cartData, products));
        }
      } catch (error) {
        console.error("Cart loading error:", error);

        if (!cancelled) {
          showMessage(error.message || "Unable to load cart.");
        }
      }
    };

    loadCartData();

    return () => {
      cancelled = true;
    };
  }, [user, products]);

  // Load user's database wishlist
  useEffect(() => {
    if (!user) {
      setWishlist([]);
      return;
    }

    let cancelled = false;

    const loadWishlistData = async () => {
      try {
        const wishlistData = await getWishlist();

        if (!cancelled) {
          setWishlist(
            formatWishlistItems(wishlistData, products)
          );
        }
      } catch (error) {
        console.error("Wishlist loading error:", error);

        if (!cancelled) {
          showMessage(
            error.message || "Unable to load wishlist."
          );
        }
      }
    };

    loadWishlistData();

    return () => {
      cancelled = true;
    };
  }, [user, products]);

  // Search, category and sorting
  const filteredProducts = useMemo(() => {
    let result = products.filter((product) => {
      const matchesSearch = product.name
        .toLowerCase()
        .includes(search.toLowerCase());

      const matchesCategory =
        category === "All" || product.category === category;

      return matchesSearch && matchesCategory;
    });

    if (sort === "low") {
      result.sort((a, b) => a.price - b.price);
    }

    if (sort === "high") {
      result.sort((a, b) => b.price - a.price);
    }

    if (sort === "newest") {
      result.sort(
        (a, b) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
      );
    }

    return result;
  }, [products, search, category, sort]);

  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const cartTotal = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  // Login
  const handleLogin = (loggedInUser) => {
    setUser(loggedInUser);
    setShowAuth(false);
    showMessage(`Welcome, ${loggedInUser.username}!`);
  };

  // Logout
  const handleLogout = async () => {
    try {
      await logoutUser();

      setUser(null);
      setCart([]);
      setWishlist([]);
      setShowAuth(false);
      setShowCheckout(false);
      setShowOrderHistory(false);
      setShowCart(false);
      setShowWishlist(false);
      setSelectedProduct(null);

      showMessage("Logout successful!");
    } catch (error) {
      showMessage(error.message || "Logout failed!");
    }
  };

  // Add product to database cart
  const addToCart = async (product, quantity = 1) => {
    if (!user) {
      setShowAuth(true);
      setShowCart(false);
      setShowWishlist(false);
      setShowCheckout(false);
      setShowOrderHistory(false);
      setSelectedProduct(null);
      showMessage("Please login before adding products to cart.");
      return;
    }

    if (product.stock <= 0) {
      showMessage("This product is out of stock!");
      return;
    }

    if (quantity > product.stock) {
      showMessage("Requested quantity is greater than available stock!");
      return;
    }

    try {
      const response = await addToCartAPI(product.id, quantity);

      setCart(formatCartItems(response.cart, products));

      showMessage("Product added to cart!");
    } catch (error) {
      showMessage(error.message || "Unable to add product!");
    }
  };

  // Update database cart quantity
  const updateQuantity = async (id, amount) => {
    const item = cart.find((cartItem) => cartItem.id === id);

    if (!item) return;

    const newQuantity = item.quantity + amount;

    if (newQuantity > item.stock) {
      showMessage("Maximum available stock reached!");
      return;
    }

    try {
      if (newQuantity <= 0) {
        const response = await removeCartItem(id);
        setCart(formatCartItems(response.cart, products));
        showMessage("Product removed from cart!");
        return;
      }

      const response = await updateCartItem(id, newQuantity);

      setCart(formatCartItems(response.cart, products));
    } catch (error) {
      showMessage(error.message || "Unable to update cart!");
    }
  };

  // Remove product from database cart
  const handleRemoveCartItem = async (id) => {
    try {
      const response = await removeCartItem(id);

      setCart(formatCartItems(response.cart, products));

      showMessage("Product removed from cart!");
    } catch (error) {
      showMessage(error.message || "Unable to remove product!");
    }
  };

  // Add or remove product from database wishlist
  const toggleWishlist = async (product) => {
    if (!user) {
      setShowAuth(true);
      setShowCart(false);
      setShowWishlist(false);
      setShowCheckout(false);
      setShowOrderHistory(false);
      setSelectedProduct(null);
      showMessage("Please login before adding products to wishlist.");
      return;
    }

    const existingItem = wishlist.find(
      (item) => item.id === product.id
    );

    try {
      if (existingItem) {
        const response = await removeFromWishlist(
          existingItem.wishlistItemId
        );

        setWishlist(
          formatWishlistItems(response.wishlist, products)
        );

        showMessage("Removed from wishlist!");
      } else {
        const response = await addToWishlist(product.id);

        setWishlist(
          formatWishlistItems(response.wishlist, products)
        );

        showMessage("Added to wishlist!");
      }
    } catch (error) {
      showMessage(error.message || "Wishlist update failed!");
    }
  };

  // Open checkout
  const openCheckout = () => {
    if (!user) {
      setShowAuth(true);
      setShowCart(false);
      showMessage("Please login before checkout.");
      return;
    }

    if (cart.length === 0) {
      showMessage("Your cart is empty!");
      return;
    }

    setSelectedProduct(null);
    setShowCart(false);
    setShowWishlist(false);
    setShowOrderHistory(false);
    setShowCheckout(true);
  };

  // Handle successful order placement
  const handleOrderPlaced = (order) => {
    setCart([]);
    setShowCheckout(false);
    setShowCart(false);
    setShowWishlist(false);
    setShowOrderHistory(false);
    setSelectedProduct(null);

    showMessage(
      `Order placed successfully! Order Number: ${order.order_number}`
    );
  };

  // Open Order History
  const openOrderHistory = () => {
    if (!user) {
      setShowAuth(true);
      showMessage("Please login to view your orders.");
      return;
    }

    setShowAuth(false);
    setSelectedProduct(null);
    setShowCart(false);
    setShowWishlist(false);
    setShowCheckout(false);
    setShowOrderHistory(true);
  };

  const visibleProducts = showWishlist
    ? wishlist
    : showCart
      ? []
      : filteredProducts;

  return (
    <div className="shopzone">
      <div className="top-strip">
        Free delivery on orders above ₹999 | Welcome to ShopZone
      </div>

      <header className="navbar">
        <a
          className="logo"
          href="#home"
          onClick={() => {
            setShowAuth(false);
            setSelectedProduct(null);
            setShowCheckout(false);
            setShowOrderHistory(false);
            setShowCart(false);
            setShowWishlist(false);
          }}
        >
          Shop<span>Zone.</span>
        </a>

        <nav className="nav-links">
          <a
            href="#home"
            onClick={() => {
              setSelectedProduct(null);
              setShowCheckout(false);
              setShowOrderHistory(false);
              setShowCart(false);
              setShowWishlist(false);
            }}
          >
            Home
          </a>

          <a
            href="#categories"
            onClick={() => {
              setSelectedProduct(null);
              setShowCheckout(false);
              setShowOrderHistory(false);
              setShowCart(false);
              setShowWishlist(false);
            }}
          >
            Categories
          </a>

          <a
            href="#products"
            onClick={() => {
              setSelectedProduct(null);
              setShowCheckout(false);
              setShowOrderHistory(false);
              setShowCart(false);
              setShowWishlist(false);
            }}
          >
            Products
          </a>

          <a href="#footer">Contact</a>
        </nav>

        <div className="nav-actions">
          <button
            onClick={() => {
              setSelectedProduct(null);
              setShowAuth(false);
              setShowCheckout(false);
              setShowOrderHistory(false);
              setShowCart(false);
              setShowWishlist(true);
            }}
          >
            ♡ Wishlist ({wishlist.length})
          </button>

          <button
            onClick={() => {
              setSelectedProduct(null);
              setShowAuth(false);
              setShowCheckout(false);
              setShowOrderHistory(false);
              setShowWishlist(false);
              setShowCart(true);
            }}
          >
            🛒 Cart ({cartCount})
          </button>

          {user ? (
            <>
              <button onClick={openOrderHistory}>
                📦 My Orders
              </button>

              <button
                onClick={() => {
                  setShowAuth(false);
                  showMessage(`Logged in as ${user.username}`);
                }}
              >
                Hi, {user.username}
              </button>

              <button onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setShowAuth((previous) => !previous);
                setSelectedProduct(null);
                setShowCart(false);
                setShowWishlist(false);
                setShowCheckout(false);
                setShowOrderHistory(false);
              }}
            >
              Login / Register
            </button>
          )}
        </div>
      </header>

      {notice && <div className="toast">{notice}</div>}

      {showAuth ? (
        <Auth onLogin={handleLogin} />
      ) : (
        <main>
          {showCheckout ? (
            <Checkout
              onBack={() => {
                setShowCheckout(false);
                setShowCart(true);
              }}
              onOrderPlaced={handleOrderPlaced}
            />
          ) : showOrderHistory ? (
            <OrderHistory
              onBack={() => {
                setShowOrderHistory(false);
              }}
            />
          ) : selectedProduct ? (
            <ProductDetails
              product={selectedProduct}
              onBack={() => setSelectedProduct(null)}
              onAddToCart={addToCart}
              onToggleWishlist={toggleWishlist}
              isWishlisted={wishlist.some(
                (item) => item.id === selectedProduct.id
              )}
            />
          ) : (
            <>
              <section className="hero" id="home">
                <div className="hero-content">
                  <span className="hero-label">
                    NEW COLLECTION 2026
                  </span>

                  <h1>
                    Everything You Need, All in One Place.
                  </h1>

                  <p>
                    Discover amazing products, great prices and a better
                    shopping experience.
                  </p>

                  <a href="#products" className="primary-btn">
                    Explore Products →
                  </a>
                </div>

                <div className="hero-art">
                  <div className="hero-circle">🛍️</div>
                  <span className="floating-item item-one">🎧</span>
                  <span className="floating-item item-two">⌚</span>
                  <span className="floating-item item-three">👟</span>
                </div>
              </section>

              <section className="categories-section" id="categories">
                <div className="section-heading">
                  <div>
                    <span className="section-label">EXPLORE</span>
                    <h2>Shop by Category</h2>
                  </div>
                </div>

                <div className="category-grid">
                  {categories.map((item) => (
                    <button
                      key={item.name}
                      className={`category-card ${
                        category === item.name ? "active" : ""
                      }`}
                      onClick={() => {
                        setCategory(item.name);
                        setShowCart(false);
                        setShowWishlist(false);
                        setShowCheckout(false);
                        setShowOrderHistory(false);
                      }}
                    >
                      <span>{item.emoji}</span>
                      <strong>{item.name}</strong>
                    </button>
                  ))}
                </div>
              </section>

              <section className="products-section" id="products">
                <div className="section-heading">
                  <div>
                    <span className="section-label">OUR COLLECTION</span>

                    <h2>
                      {showCart
                        ? "Your Shopping Cart"
                        : showWishlist
                          ? "My Wishlist"
                          : "Featured Products"}
                    </h2>
                  </div>

                  <button
                    className="back-button"
                    onClick={() => {
                      setShowCart(false);
                      setShowWishlist(false);
                      setShowCheckout(false);
                      setShowOrderHistory(false);
                    }}
                  >
                    View Products
                  </button>
                </div>

                {!showCart && !showWishlist && (
                  <div className="filter-bar">
                    <input
                      type="text"
                      placeholder="Search products..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />

                    <select
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option value="default">Sort By</option>
                      <option value="low">Price: Low to High</option>
                      <option value="high">Price: High to Low</option>
                      <option value="newest">Newest First</option>
                    </select>
                  </div>
                )}

                {loading ? (
                  <div className="empty-state">
                    <h3>Loading ShopZone Products...</h3>
                    <p>Please wait.</p>
                  </div>
                ) : apiError && !products.length ? (
                  <div className="empty-state">
                    <h3>Unable to load products</h3>
                    <p>{apiError}</p>
                  </div>
                ) : showCart ? (
                  <div className="cart-layout">
                    <div className="cart-items">
                      {cart.length === 0 ? (
                        <div className="empty-state">
                          🛒
                          <h3>Your cart is empty</h3>
                          <p>Add some products to get started.</p>
                        </div>
                      ) : (
                        cart.map((item) => (
                          <div className="cart-item" key={item.id}>
                            <div
                              className="cart-emoji"
                              style={{
                                background: item.color || "#ede9fe",
                              }}
                            >
                              {item.image_url ? (
                                <img
                                  src={item.image_url}
                                  alt={item.name}
                                  style={{
                                    width: "100%",
                                    height: "100%",
                                    objectFit: "contain",
                                  }}
                                />
                              ) : (
                                item.emoji || "🛍️"
                              )}
                            </div>

                            <div className="cart-item-info">
                              <h3>{item.name}</h3>
                              <p>
                                ₹{item.price.toLocaleString("en-IN")}
                              </p>

                              <div className="quantity-controls">
                                <button
                                  onClick={() =>
                                    updateQuantity(item.id, -1)
                                  }
                                >
                                  −
                                </button>

                                <span>{item.quantity}</span>

                                <button
                                  onClick={() =>
                                    updateQuantity(item.id, 1)
                                  }
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            <button
                              className="remove-btn"
                              onClick={() =>
                                handleRemoveCartItem(item.id)
                              }
                            >
                              Remove
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="cart-summary">
                      <h3>Order Summary</h3>
                      <p>Items: {cartCount}</p>

                      <h2>
                        Total: ₹{cartTotal.toLocaleString("en-IN")}
                      </h2>

                      <button
                        disabled={cart.length === 0}
                        onClick={openCheckout}
                      >
                        Proceed to Checkout
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="product-grid">
                    {visibleProducts.length === 0 ? (
                      <div className="empty-state">
                        {showWishlist
                          ? "Your wishlist is empty."
                          : "No products found."}
                      </div>
                    ) : (
                      visibleProducts.map((product) => (
                        <article
                          className="product-card"
                          key={product.id}
                        >
                          <div
                            className="product-image"
                            role="button"
                            tabIndex={0}
                            aria-label={`View ${product.name} details`}
                            onClick={() => setSelectedProduct(product)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                setSelectedProduct(product);
                              }
                            }}
                            style={{
                              background: product.color || "#ede9fe",
                              cursor: "pointer",
                            }}
                          >
                            {product.image_url ? (
                              <img
                                src={product.image_url}
                                alt={product.name}
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  objectFit: "contain",
                                }}
                              />
                            ) : (
                              <span>
                                {product.emoji || "🛍️"}
                              </span>
                            )}

                            <button
                              className={`wishlist-btn ${
                                wishlist.some(
                                  (item) => item.id === product.id
                                )
                                  ? "selected"
                                  : ""
                              }`}
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleWishlist(product);
                              }}
                            >
                              {wishlist.some(
                                (item) => item.id === product.id
                              )
                                ? "♥"
                                : "♡"}
                            </button>
                          </div>

                          <div className="product-info">
                            <small>{product.category}</small>

                            <h3
                              onClick={() => setSelectedProduct(product)}
                              style={{ cursor: "pointer" }}
                            >
                              {product.name}
                            </h3>

                            <div className="rating">
                              New Arrival
                            </div>

                            <div className="price-row">
                              <strong>
                                ₹{product.price.toLocaleString("en-IN")}
                              </strong>

                              {product.oldPrice > product.price && (
                                <del>
                                  ₹{product.oldPrice.toLocaleString("en-IN")}
                                </del>
                              )}
                            </div>

                            {!showWishlist && (
                              <button
                                className="add-btn"
                                disabled={product.stock <= 0}
                                onClick={() => addToCart(product)}
                              >
                                {product.stock > 0
                                  ? "Add to Cart"
                                  : "Out of Stock"}
                              </button>
                            )}
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                )}
              </section>

              <section className="newsletter">
                <h2>Stay Updated with ShopZone</h2>
                <p>Discover new arrivals and special offers.</p>

                <div>
                  <input
                    type="email"
                    placeholder="Enter your email address"
                  />

                  <button
                    onClick={() =>
                      showMessage(
                        "Newsletter feature will be connected later."
                      )
                    }
                  >
                    Subscribe
                  </button>
                </div>
              </section>
            </>
          )}
        </main>
      )}

      <footer id="footer">
        <h2>ShopZone.</h2>

        <p>Your favourite online shopping destination.</p>

        <div className="footer-links">
          <a href="#home">Home</a>
          <a href="#products">Products</a>
          <a href="#categories">Categories</a>
        </div>

        <p className="copyright">
          © 2026 ShopZone. All Rights Reserved.
        </p>
      </footer>
      {user && <Chatbot user={user} />}
    </div>
  );
}

export default App;
