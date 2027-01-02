import React, { useContext, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { IoClose } from "react-icons/io5";
import { MdOutlineShoppingCart } from "react-icons/md";
import { RiDeleteBinLine } from "react-icons/ri";
import { toast } from "react-toastify";
import { shopDataContext } from "../context/ShopContext.jsx";
import { authDataContext } from "../context/AuthContext.jsx";
import { getSizeStock } from "../utils/stock";

function MiniCartDrawer() {
  const {
    showCartDrawer,
    setShowCartDrawer,
    products,
    cartItems,
    currency,
    delivery_fee,
    updateQuantity,
    getCartAmount,
    getCartCount,
  } = useContext(shopDataContext);
  const { serverUrl } = useContext(authDataContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (!showCartDrawer) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setShowCartDrawer(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showCartDrawer, setShowCartDrawer]);

  const cartLines = useMemo(() => {
    const lines = [];
    for (const itemId in cartItems) {
      const product = products.find((p) => p._id === itemId);
      if (!product) continue;
      for (const size in cartItems[itemId]) {
        const qty = cartItems[itemId][size];
        if (qty > 0) {
          lines.push({
            _id: itemId,
            size,
            quantity: qty,
            product,
          });
        }
      }
    }
    return lines;
  }, [cartItems, products]);

  const subtotal = getCartAmount();
  const totalCount = getCartCount();
  const shipping = subtotal > 0 ? delivery_fee : 0;
  const grandTotal = subtotal + shipping;

  const hasStockIssue = useMemo(
    () =>
      cartLines.some(({ product, size, quantity }) => {
        const available = getSizeStock(product, size);
        return available !== null && (available <= 0 || quantity > available);
      }),
    [cartLines]
  );

  const navigateAndClose = (path) => {
    setShowCartDrawer(false);
    navigate(path);
  };

  if (!showCartDrawer) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
      onClick={() => setShowCartDrawer(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart Drawer"
    >
      <div
        className="w-full max-w-md h-full bg-[#0f172a] text-white border-l border-gray-700 shadow-2xl flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-700">
          <div className="flex items-center gap-2.5">
            <MdOutlineShoppingCart size={22} className="text-cyan-400" />
            <h2 className="text-lg font-semibold">
              Your Cart{" "}
              <span className="text-sm font-normal text-gray-400">
                ({totalCount} {totalCount === 1 ? "item" : "items"})
              </span>
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close cart drawer"
            onClick={() => setShowCartDrawer(false)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <IoClose size={22} />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {cartLines.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-12">
              <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center text-gray-400">
                <MdOutlineShoppingCart size={30} />
              </div>
              <div>
                <p className="text-base font-semibold">Your cart is empty</p>
                <p className="text-xs text-gray-400 mt-1">
                  Add items from collections to see them here.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateAndClose("/collections")}
                className="px-5 py-2.5 rounded-lg bg-white text-black text-sm font-medium hover:bg-gray-200 transition cursor-pointer"
              >
                Browse Collections
              </button>
            </div>
          ) : (
            cartLines.map(({ _id, size, quantity, product }) => {
              const imagePath = product.image1
                ? product.image1.replace("public/", "")
                : "";
              const imageUrl = imagePath ? `${serverUrl}/${imagePath}` : "";
              const available = getSizeStock(product, size);
              const atLimit = available !== null && quantity >= available;

              return (
                <div
                  key={`${_id}-${size}`}
                  className="flex gap-3 p-3 rounded-xl bg-slate-900/70 border border-gray-700/80"
                >
                  <img
                    src={imageUrl}
                    alt={product.name}
                    onClick={() => navigateAndClose(`/product/${_id}`)}
                    className="w-20 h-20 rounded-lg object-cover shrink-0 bg-gray-800 cursor-pointer"
                  />

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        onClick={() => navigateAndClose(`/product/${_id}`)}
                        className="text-sm font-semibold truncate cursor-pointer hover:text-cyan-300"
                      >
                        {product.name}
                      </p>
                      <button
                        type="button"
                        aria-label="Remove item"
                        onClick={() => updateQuantity(_id, size, 0)}
                        className="text-gray-400 hover:text-red-400 transition cursor-pointer shrink-0"
                      >
                        <RiDeleteBinLine size={16} />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-gray-400 mt-0.5">
                      <span>Size: {size}</span>
                      <span>•</span>
                      <span className="text-white font-medium">
                        {currency}
                        {product.price}
                      </span>
                    </div>

                    {available !== null && (available <= 0 || quantity > available) && (
                      <p className="text-[11px] text-red-400 mt-1">
                        {available <= 0
                          ? "Out of stock"
                          : `Only ${available} available`}
                      </p>
                    )}

                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center border border-gray-600 rounded-lg overflow-hidden">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => updateQuantity(_id, size, quantity - 1)}
                          className="px-2.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-sm cursor-pointer"
                        >
                          -
                        </button>
                        <span className="px-3 py-0.5 text-xs font-semibold">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          disabled={atLimit}
                          onClick={() => updateQuantity(_id, size, quantity + 1)}
                          className="px-2.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          +
                        </button>
                      </div>

                      <span className="text-sm font-semibold text-cyan-300">
                        {currency}
                        {product.price * quantity}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* FOOTER */}
        {cartLines.length > 0 && (
          <div className="px-5 py-4 border-t border-gray-700 bg-slate-900/90 flex flex-col gap-3">
            <div className="flex justify-between text-xs text-gray-400">
              <span>Subtotal</span>
              <span>
                {currency}
                {subtotal}
              </span>
            </div>
            <div className="flex justify-between text-xs text-gray-400">
              <span>Delivery Fee</span>
              <span>
                {currency}
                {shipping}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold pt-2 border-t border-gray-700/80">
              <span>Total</span>
              <span className="text-cyan-300">
                {currency}
                {grandTotal}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigateAndClose("/cart")}
                className="py-2.5 rounded-lg border border-gray-500 text-sm font-medium hover:border-white hover:bg-slate-800 transition cursor-pointer"
              >
                View Cart
              </button>
              <button
                type="button"
                onClick={() => {
                  if (hasStockIssue) {
                    toast.error("Please adjust or remove out-of-stock items");
                    return;
                  }
                  navigateAndClose("/placeorder");
                }}
                className="py-2.5 rounded-lg bg-cyan-400 text-black text-sm font-semibold hover:bg-cyan-300 transition cursor-pointer"
              >
                Checkout
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default MiniCartDrawer;
