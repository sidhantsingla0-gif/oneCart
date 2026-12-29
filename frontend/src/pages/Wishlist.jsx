import React, { useContext, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaHeart } from "react-icons/fa";
import { RiDeleteBinLine } from "react-icons/ri";
import { toast } from "react-toastify";
import Tittle from "../component/Tittle";
import { shopDataContext } from "../context/ShopContext.jsx";
import { authDataContext } from "../context/AuthContext.jsx";
import { getLowStockCount, isProductOutOfStock, isSizeOutOfStock } from "../utils/stock";

function Wishlist() {
  const {
    products,
    wishlist,
    currency,
    addToCart,
    toggleWishlist,
    clearWishlist,
  } = useContext(shopDataContext);
  const { serverUrl } = useContext(authDataContext);
  const [selectedSizes, setSelectedSizes] = useState({});
  const navigate = useNavigate();

  const wishlistProducts = useMemo(
    () => products.filter((item) => wishlist.includes(String(item._id))),
    [products, wishlist]
  );

  const handleSelectSize = (productId, size) => {
    setSelectedSizes((prev) => ({ ...prev, [productId]: size }));
  };

  const handleMoveToCart = async (product) => {
    if (isProductOutOfStock(product)) {
      toast.error("This product is currently out of stock");
      return;
    }

    const sizes = product.sizes || [];
    const availableSizes = sizes.filter((s) => !isSizeOutOfStock(product, s));
    const chosenSize =
      selectedSizes[product._id] ||
      (availableSizes.length === 1 ? availableSizes[0] : "");

    if (sizes.length > 0 && !chosenSize) {
      toast.error("Please select an in-stock size before moving to cart");
      return;
    }

    if (chosenSize && isSizeOutOfStock(product, chosenSize)) {
      toast.error(`Size ${chosenSize} is out of stock`);
      return;
    }

    await addToCart(product._id, chosenSize || "Free");
    await toggleWishlist(product._id);
  };

  return (
    <div className="w-full min-h-screen bg-gradient-to-r from-[#141414] to-[#0c2025] text-white pt-24 pb-12 px-4">
      <div className="max-w-6xl mx-auto">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-10">
          <div className="text-center sm:text-left">
            <Tittle text1={"YOUR"} text2={"WISHLIST"} />
            <p className="text-gray-400 text-sm mt-1">
              {wishlistProducts.length}{" "}
              {wishlistProducts.length === 1 ? "item" : "items"} saved
            </p>
          </div>

          {wishlistProducts.length > 0 && (
            <button
              type="button"
              onClick={clearWishlist}
              className="px-4 py-2 text-sm rounded-lg border border-red-500/50 text-red-400 hover:bg-red-500/15 transition cursor-pointer"
            >
              Clear Wishlist
            </button>
          )}
        </div>

        {/* EMPTY STATE */}
        {wishlistProducts.length === 0 ? (
          <div className="bg-[#ffffff08] border border-gray-700/70 rounded-2xl p-12 text-center flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center text-red-400">
              <FaHeart size={28} />
            </div>
            <h2 className="text-xl font-semibold">Your wishlist is empty</h2>
            <p className="text-gray-400 text-sm max-w-md">
              Tap the heart icon on any product you love to save it here for
              later.
            </p>
            <button
              type="button"
              onClick={() => navigate("/collections")}
              className="mt-2 bg-white text-black font-medium px-6 py-2.5 rounded-lg hover:bg-gray-200 transition cursor-pointer"
            >
              Explore Collections
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {wishlistProducts.map((product) => {
              const imagePath = product.image1
                ? product.image1.replace("public/", "")
                : "";
              const imageUrl = imagePath ? `${serverUrl}/${imagePath}` : "";
              const activeSize = selectedSizes[product._id] || "";
              const outOfStock = isProductOutOfStock(product);
              const lowStockCount = getLowStockCount(product, activeSize || null);

              return (
                <div
                  key={product._id}
                  className="bg-[#ffffff0a] border border-gray-700 rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div
                      onClick={() => navigate(`/product/${product._id}`)}
                      className="relative w-full h-64 bg-gray-900 cursor-pointer overflow-hidden group"
                    >
                      <img
                        src={imageUrl}
                        alt={product.name}
                        className={`w-full h-full object-cover group-hover:scale-105 transition duration-300 ${
                          outOfStock ? "opacity-60 grayscale-[40%]" : ""
                        }`}
                      />
                      {outOfStock ? (
                        <span className="absolute top-3 left-3 px-2.5 py-1 text-xs font-semibold rounded-full bg-red-600 text-white shadow">
                          Out of Stock
                        </span>
                      ) : lowStockCount !== null ? (
                        <span className="absolute top-3 left-3 px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-500 text-black shadow">
                          Only {lowStockCount} left
                        </span>
                      ) : null}
                      <button
                        type="button"
                        aria-label="Remove from wishlist"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWishlist(product._id);
                        }}
                        className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 hover:bg-red-600/90 text-white flex items-center justify-center transition cursor-pointer"
                      >
                        <RiDeleteBinLine size={18} />
                      </button>
                    </div>

                    <div className="p-4 flex flex-col gap-2">
                      <h3
                        onClick={() => navigate(`/product/${product._id}`)}
                        className="text-base font-semibold truncate cursor-pointer hover:text-cyan-300 transition"
                      >
                        {product.name}
                      </h3>
                      <div className="flex items-center justify-between text-sm text-gray-400">
                        <span className="text-lg font-bold text-white">
                          {currency}
                          {product.price}
                        </span>
                        <span>{product.category}</span>
                      </div>

                      {product.sizes?.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          {product.sizes.map((size) => {
                            const sizeOut = isSizeOutOfStock(product, size);
                            return (
                              <button
                                key={size}
                                type="button"
                                disabled={sizeOut}
                                onClick={() =>
                                  handleSelectSize(product._id, size)
                                }
                                className={`px-2.5 py-1 text-xs rounded border transition ${
                                  sizeOut
                                    ? "border-gray-700 text-gray-500 line-through cursor-not-allowed opacity-60"
                                    : activeSize === size
                                      ? "bg-white text-black border-white font-semibold cursor-pointer"
                                      : "border-gray-600 text-gray-300 hover:border-gray-400 cursor-pointer"
                                }`}
                              >
                                {size}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-4 pt-0">
                    <button
                      type="button"
                      disabled={outOfStock || (activeSize && isSizeOutOfStock(product, activeSize))}
                      onClick={() => handleMoveToCart(product)}
                      className={`w-full font-medium py-2.5 rounded-lg transition ${
                        outOfStock || (activeSize && isSizeOutOfStock(product, activeSize))
                          ? "bg-gray-700 text-gray-400 cursor-not-allowed"
                          : "bg-white text-black hover:bg-gray-200 cursor-pointer"
                      }`}
                    >
                      {outOfStock ? "Out of Stock" : "Move to Cart"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default Wishlist;
