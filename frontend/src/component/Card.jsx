import React from 'react'
import { useNavigate } from 'react-router-dom'
import { FaHeart, FaRegHeart } from 'react-icons/fa'
import { shopDataContext } from '../context/ShopContext'
import { authDataContext } from '../context/AuthContext'
import { getLowStockCount, isProductOutOfStock, isSizeOutOfStock } from '../utils/stock'

function Card({ name, image, id, price }) {

    const { currency, addToCart, products, toggleWishlist, isInWishlist } = React.useContext(shopDataContext)
    const { serverUrl } = React.useContext(authDataContext)
    const [selectedSize, setSelectedSize] = React.useState(null)
    const navigate = useNavigate()

    const imagePath = image ? image.replace('public/', '') : ''
    const imageUrl = imagePath ? `${serverUrl}/${imagePath}` : ''
    const product = products.find((item) => item._id === id)
    const wishlisted = isInWishlist(id)
    const outOfStock = isProductOutOfStock(product)
    const selectedSizeOut = selectedSize ? isSizeOutOfStock(product, selectedSize) : false
    const lowStockCount = getLowStockCount(product, selectedSize)

   return (
  <div
    onClick={() => navigate(`/product/${id}`)}
    className="group bg-white rounded-2xl shadow-sm hover:shadow-lg 
    transition duration-300 overflow-hidden cursor-pointer"
  >

    {/* IMAGE */}
    <div className="relative w-full h-64 overflow-hidden bg-gray-100">
      <img
        src={imageUrl}
        alt={name}
        className={`w-full h-full object-cover 
        group-hover:scale-105 transition duration-300 ${outOfStock ? "opacity-60 grayscale-[40%]" : ""}`}
      />
      {outOfStock ? (
        <span className="absolute top-3 left-3 z-10 px-2.5 py-1 text-xs font-semibold rounded-full bg-red-600 text-white shadow">
          Out of Stock
        </span>
      ) : lowStockCount !== null ? (
        <span className="absolute top-3 left-3 z-10 px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-500 text-black shadow">
          Only {lowStockCount} left
        </span>
      ) : null}
      <button
        type="button"
        aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
        onClick={(e) => {
          e.stopPropagation()
          toggleWishlist(id)
        }}
        className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm shadow-md flex items-center justify-center hover:scale-110 transition cursor-pointer"
      >
        {wishlisted ? (
          <FaHeart className="text-red-500 text-base" />
        ) : (
          <FaRegHeart className="text-gray-700 text-base" />
        )}
      </button>
    </div>

    {/* CONTENT */}
    <div className="p-4 flex flex-col">

      <h3 className="text-gray-800 text-sm md:text-base font-semibold truncate">
        {name}
      </h3>

      <p className="text-lg font-bold text-gray-900 mt-1">
        {currency}{price}
      </p>

    <div className="flex flex-wrap gap-1.5 mt-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition">
  {product?.sizes?.map((size, index) => {
    const sizeOut = isSizeOutOfStock(product, size)
    return (
      <button
        key={index}
        type="button"
        disabled={sizeOut}
        onClick={(e) => {
          e.stopPropagation()
          setSelectedSize(size)
        }}
        className={`px-2 py-1 text-xs border rounded 
          ${sizeOut
            ? "bg-gray-100 text-gray-400 line-through cursor-not-allowed border-gray-200"
            : selectedSize === size 
              ? "bg-black text-white cursor-pointer" 
              : "bg-white text-gray-700 cursor-pointer"}
        `}
      >
        {size}
      </button>
    )
  })}
</div>
      {/* BUTTON */}
    <button
  type="button"
  disabled={outOfStock || selectedSizeOut}
  onClick={(e) => {
    e.stopPropagation()

    if (!selectedSize) {
      return alert("Please select size")
    }

    addToCart(id, selectedSize)
  }}
  className={`mt-3 w-full py-2 rounded-lg transition ${
    outOfStock || selectedSizeOut
      ? "bg-gray-300 text-gray-600 cursor-not-allowed"
      : "bg-black text-white hover:bg-gray-800 cursor-pointer"
  }`}
>
  {outOfStock || selectedSizeOut ? "Out of Stock" : "Add to Cart"}
</button>

    </div>

  </div>
)
}

export default Card
