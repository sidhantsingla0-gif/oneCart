/* eslint-disable react-refresh/only-export-components */
import React, { useCallback, useEffect, useState, useContext } from "react";
import { authDataContext } from "./AuthContext.jsx";
import { userDataContext } from "./UserContext.jsx";
import axios from "../config/axios"
import useProducts from "../hooks/useProducts";
import { toast } from "react-toastify";
import { getSizeStock } from "../utils/stock";
import {
  clearRecentlyViewedStorage,
  readRecentlyViewed,
  recordRecentlyViewed,
} from "../utils/recentlyViewed";
export const shopDataContext = React.createContext();

function ShopContext({ children }) {
  
  const [search, setSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [showCartDrawer, setShowCartDrawer] = useState(false);
  const { serverUrl } = useContext(authDataContext);
  const { userData } = useContext(userDataContext);
  const [cartItems, setCartItems] = useState({});
  const [wishlist, setWishlist] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState(() => readRecentlyViewed());
  const currency = "₹";
  const delivery_fee = 40;

  const { products, refetch: refreshProducts } = useProducts();

  const addToCart = async (itemId, size) => {
    if (!size) {
      toast.error("Please select a size");
      return;
    }

    const product = products.find((p) => p._id === itemId);
    const availableStock = getSizeStock(product, size);
    const currentQty = cartItems[itemId]?.[size] || 0;

    if (availableStock !== null) {
      if (availableStock <= 0) {
        toast.error(`Size ${size} is out of stock`);
        return;
      }
      if (currentQty + 1 > availableStock) {
        toast.error(`Only ${availableStock} left in stock for size ${size}`);
        return;
      }
    }

    const previousCart = structuredClone(cartItems);
    let cartData = structuredClone(cartItems);

    if (cartData[itemId]) {
      if (cartData[itemId][size]) cartData[itemId][size] += 1;
      else cartData[itemId][size] = 1;
    } else {
      cartData[itemId] = {};
      cartData[itemId][size] = 1;
    }

    setCartItems(cartData);
    setShowCartDrawer(true);

    if (userData) {
      try {
        await axios.post(
          serverUrl + "/api/cart/add",
          { itemId, size },
          { withCredentials: true }
        );
      } catch (error) {
        setCartItems(previousCart);
        setShowCartDrawer(false);
        console.error("Error adding to cart:", error.message);
        toast.error(error.response?.data?.message || "Failed to add to cart");
      }
    }
  };

  const updateQuantity = async (itemId, size, quantity) => {
    const product = products.find((p) => p._id === itemId);
    const availableStock = getSizeStock(product, size);

    if (quantity > 0 && availableStock !== null && quantity > availableStock) {
      toast.error(`Only ${availableStock} left in stock for size ${size}`);
      return;
    }

    const previousCart = structuredClone(cartItems);
    try {
      let cartData = structuredClone(cartItems);
      if (!cartData[itemId]) cartData[itemId] = {};
      cartData[itemId][size] = quantity;
      setCartItems(cartData);

      if (userData) {
        await axios.post("/api/cart/update",
          { itemId, size, quantity }
        );
      }
    } catch (error) {
      setCartItems(previousCart);
      console.error("Error updating cart quantity:", error.message);
      toast.error(error.response?.data?.message || "Failed to update quantity");
    }
  };

  const getCartCount = () => {
    let totalCount = 0;
    try {
      for (const itemId in cartItems) {
        for (const size in cartItems[itemId]) {
          if (cartItems[itemId][size] > 0) {
            totalCount += cartItems[itemId][size];
          }
        }
      }
    } catch (error) {
      console.error("Error calculating cart count:", error.message);
    }
    return totalCount;
  };

  

useEffect(() => {
  if (!userData) {
    setWishlist([]);
    return;
  }

  const loadCart = async () => {
    try {
      const result = await axios.post("/api/cart/get", {});
      setCartItems(result.data.cartData || {});
    } catch (error) {
      if (error.response?.status !== 401) {
        console.error("Error fetching cart:", error.message);
      }
    }
  };

  const loadWishlist = async () => {
    try {
      const result = await axios.get("/api/wishlist");
      setWishlist(result.data.wishlist || []);
    } catch (error) {
      if (error.response?.status !== 401) {
        console.error("Error fetching wishlist:", error.message);
      }
    }
  };

  loadCart();
  loadWishlist();
}, [userData]);

  const toggleWishlist = async (itemId) => {
    if (!itemId) return;
    const normalizedId = String(itemId);
    const wasWishlisted = wishlist.includes(normalizedId);

    setWishlist((prev) =>
      wasWishlisted
        ? prev.filter((id) => id !== normalizedId)
        : [...prev, normalizedId]
    );

    if (!userData) {
      toast.info(wasWishlisted ? "Removed from wishlist" : "Added to wishlist");
      return;
    }

    try {
      const result = await axios.post("/api/wishlist/toggle", {
        itemId: normalizedId,
      });
      if (Array.isArray(result.data?.wishlist)) {
        setWishlist(result.data.wishlist);
      }
      toast.success(
        result.data?.message ||
          (wasWishlisted ? "Removed from wishlist" : "Added to wishlist")
      );
    } catch (error) {
      setWishlist((prev) =>
        wasWishlisted
          ? prev.includes(normalizedId)
            ? prev
            : [...prev, normalizedId]
          : prev.filter((id) => id !== normalizedId)
      );
      console.error("Error toggling wishlist:", error.message);
      toast.error(error.response?.data?.message || "Failed to update wishlist");
    }
  };

  const clearWishlist = async () => {
    const previous = wishlist;
    setWishlist([]);

    if (!userData) {
      toast.info("Wishlist cleared");
      return;
    }

    try {
      await axios.delete("/api/wishlist/clear");
      toast.success("Wishlist cleared");
    } catch (error) {
      setWishlist(previous);
      console.error("Error clearing wishlist:", error.message);
      toast.error(error.response?.data?.message || "Failed to clear wishlist");
    }
  };

  const isInWishlist = (itemId) => wishlist.includes(String(itemId));

  const getWishlistCount = () => wishlist.length;

  const trackRecentlyViewed = useCallback((productId) => {
    if (!productId) return;
    setRecentlyViewed((prev) => recordRecentlyViewed(productId, prev));
  }, []);

  const clearRecentlyViewed = useCallback(() => {
    clearRecentlyViewedStorage();
    setRecentlyViewed([]);
  }, []);

  const getCartAmount = () => {
    let totalAmount = 0;

    try {
      for (const itemId in cartItems) {
        const itemInfo = products.find(
          (product) => product._id === itemId
        );

        if (itemInfo) {
          for (const size in cartItems[itemId]) {
            const quantity = cartItems[itemId][size];
            if (quantity > 0) {
              totalAmount += itemInfo.price * quantity;
            }
          }
        }
      }
    } catch (error) {
      console.error("Error calculating cart amount:", error.message);
    }

    return totalAmount;
  };

  const value = {
    products,
    refreshProducts,
    currency,
    delivery_fee,
    search,
    setSearch,
    showSearch,
    setShowSearch,
    showCartDrawer,
    setShowCartDrawer,
    addToCart,
    getCartCount,
    setCartItems,
    cartItems,
    updateQuantity,
    getCartAmount,
    wishlist,
    toggleWishlist,
    clearWishlist,
    isInWishlist,
    getWishlistCount,
    recentlyViewed,
    trackRecentlyViewed,
    clearRecentlyViewed,
  };

  return (
    <shopDataContext.Provider value={value}>
      {children}
    </shopDataContext.Provider>
  );
}

export default ShopContext;
