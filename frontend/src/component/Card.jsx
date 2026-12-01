import React from 'react'
import { useNavigate } from 'react-router-dom'
import { FaHeart, FaRegHeart } from 'react-icons/fa'
import { shopDataContext } from '../context/ShopContext'
import { authDataContext } from '../context/AuthContext'

function Card({ name, image, id, price }) {

    const { currency, addToCart, products, toggleWishlist, isInWishlist } = React.useContext(shopDataContext)
    const { serverUrl } = React.useContext(authDataContext)
    const [selectedSize, setSelectedSize] = React.useState(null)
    const navigate = useNavigate()

    const imagePath = image ? image.replace('public/', '') : ''
    const imageUrl = imagePath ? `${serverUrl}/${imagePath}` : ''
    const product = products.find((item) => item._id === id)
    const wishlisted = isInWishlist(id)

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
        className="w-full h-full object-cover 
        group-hover:scale-105 transition duration-300"
      />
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

    <div className="opacity-0 group-hover:opacity-100 transition">
  {product?.sizes?.map((size, index) => (
    <button
      key={index}
      onClick={(e) => {
        e.stopPropagation()
        setSelectedSize(size)
      }}
      className={`px-2 py-1 text-xs border rounded 
        ${selectedSize === size 
          ? "bg-black text-white" 
          : "bg-white text-gray-700"}
      `}
    >
      {size}
    </button>
  ))}
</div>
      {/* BUTTON */}
    <button
  onClick={(e) => {
    e.stopPropagation()

    if (!selectedSize) {
      return alert("Please select size")
    }

    addToCart(id, selectedSize)
  }}
  className="mt-3 w-full bg-black text-white py-2 rounded-lg 
  hover:bg-gray-800 transition"
>
  Add to Cart
</button>

    </div>

  </div>
)
}

export default Card
