import React, { useContext, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { shopDataContext } from '../context/ShopContext'
import { authDataContext } from '../context/AuthContext'
import { FaStar, FaStarHalfAlt, FaHeart, FaRegHeart } from "react-icons/fa"
import RelatedProduct from '../component/RelatedProduct'
import RecentlyViewed from '../component/RecentlyViewed'
import { getSizeStock, isProductOutOfStock, isSizeOutOfStock, LOW_STOCK_THRESHOLD } from '../utils/stock'

function ProductDetail() {
    const { productId } = useParams()

    const { products, currency, addToCart, toggleWishlist, isInWishlist, trackRecentlyViewed } = useContext(shopDataContext)
    const { serverUrl } = useContext(authDataContext)

    const productData = useMemo(
        () => products.find(item => String(item._id) === String(productId)) ?? null,
        [productId, products]
    )
    const [selectedImage, setSelectedImage] = useState('')
    const [size, setSize] = useState('')
    const image = selectedImage || productData?.image1 || ''

    useEffect(() => {
        setSelectedImage('')
        setSize('')
    }, [productId])

    useEffect(() => {
        if (productData?._id) {
            trackRecentlyViewed(productData._id)
        }
    }, [productData?._id, trackRecentlyViewed])

    // ✅ Loading state
    if (!productData) {
        return (
            <div className="text-white text-center mt-20 text-xl">
                Loading product...
            </div>
        )
    }

    return (
        <div className="w-full min-h-screen flex flex-col items-center bg-gradient-to-r from-[#141414] to-[#0c2025] pt-24 pb-10">

            <div className="lg:w-[80vw] md:w-[95vw] flex flex-col lg:flex-row gap-8">

                {/* LEFT: thumbnails */}
                <div className="flex lg:flex-col gap-3">
                    {[productData.image1, productData.image2, productData.image3, productData.image4].map((img, idx) => (
                        <img
                            key={idx}
                            src={`${serverUrl}/${img?.replace('public/', '')}`}
                            className="w-[80px] h-[100px] object-cover cursor-pointer rounded-md border"
                            onClick={() => setSelectedImage(img)}
                        />
                    ))}
                </div>

                {/* CENTER: main image */}
                <div className="lg:w-[40%] w-full bg-black rounded-md flex items-center justify-center">
                    <img
                        src={`${serverUrl}/${image.replace('public/', '')}`}
                        className="w-full h-full object-contain"
                    />
                </div>

                {/* RIGHT: info */}
                <div className="lg:w-[40%] w-full text-white flex flex-col gap-5">

                    <h1 className="text-3xl font-semibold">
                        {productData.name}
                    </h1>

                    {/* rating */}
                    <div className="flex items-center gap-2">
                        <FaStar className="text-yellow-400" />
                        <FaStar className="text-yellow-400" />
                        <FaStar className="text-yellow-400" />
                        <FaStar className="text-yellow-400" />
                        <FaStarHalfAlt className="text-yellow-400" />
                        <span>(123)</span>
                    </div>

                    <p className="text-2xl font-bold">
                        {currency} {productData.price}
                    </p>

                    <p>{productData.description}</p>

                    {/* size */}
                    <div>
                        <p className="mb-2 font-semibold">Select Size</p>
                        <div className="flex flex-wrap gap-2">
                            {productData.sizes.map((item, i) => {
                                const sizeOut = isSizeOutOfStock(productData, item)
                                return (
                                    <button
                                        key={i}
                                        type="button"
                                        disabled={sizeOut}
                                        onClick={() => setSize(item)}
                                        className={`px-4 py-2 border rounded transition ${
                                            sizeOut
                                                ? "border-gray-700 text-gray-500 line-through cursor-not-allowed opacity-60"
                                                : size === item
                                                    ? "bg-white text-black cursor-pointer"
                                                    : "hover:border-gray-300 cursor-pointer"
                                        }`}
                                    >
                                        {item}
                                    </button>
                                )
                            })}
                        </div>
                        {(() => {
                            if (isProductOutOfStock(productData)) {
                                return <p className="text-red-400 text-sm font-medium mt-2">Currently Out of Stock</p>
                            }
                            if (size) {
                                const available = getSizeStock(productData, size)
                                if (available !== null) {
                                    if (available <= 0) {
                                        return <p className="text-red-400 text-sm font-medium mt-2">Size {size} is Out of Stock</p>
                                    }
                                    if (available <= LOW_STOCK_THRESHOLD) {
                                        return <p className="text-amber-400 text-sm font-medium mt-2">Only {available} left in size {size}!</p>
                                    }
                                    return <p className="text-emerald-400 text-sm font-medium mt-2">In Stock ({available} available in size {size})</p>
                                }
                            }
                            return null
                        })()}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 mt-4">
                        <button
                            type="button"
                            disabled={isProductOutOfStock(productData) || (size && isSizeOutOfStock(productData, size))}
                            onClick={() => addToCart(productData._id, size)}
                            className={`px-6 py-3 rounded transition ${
                                isProductOutOfStock(productData) || (size && isSizeOutOfStock(productData, size))
                                    ? "bg-gray-700 text-gray-400 cursor-not-allowed"
                                    : "bg-blue-600 hover:bg-blue-700 cursor-pointer"
                            }`}
                        >
                            {isProductOutOfStock(productData) || (size && isSizeOutOfStock(productData, size))
                                ? "Out of Stock"
                                : "Add to Cart"}
                        </button>
                        <button
                            type="button"
                            onClick={() => toggleWishlist(productData._id)}
                            aria-label={isInWishlist(productData._id) ? "Remove from wishlist" : "Add to wishlist"}
                            className={`flex items-center gap-2 px-5 py-3 rounded border transition cursor-pointer ${
                                isInWishlist(productData._id)
                                    ? "bg-red-500/15 border-red-500 text-red-400 hover:bg-red-500/25"
                                    : "border-gray-500 text-gray-200 hover:border-white hover:text-white"
                            }`}
                        >
                            {isInWishlist(productData._id) ? (
                                <>
                                    <FaHeart className="text-red-500" />
                                    <span>Wishlisted</span>
                                </>
                            ) : (
                                <>
                                    <FaRegHeart />
                                    <span>Add to Wishlist</span>
                                </>
                            )}
                        </button>
                    </div>

                </div>
            </div>

            {/* Related */}
            <div className="w-full mt-10">
                <RelatedProduct
                    category={productData.category}
                    subCategory={productData.subCategory}
                    currentProductId={productData._id}
                />
            </div>

            {/* Recently Viewed */}
            <div className="w-full mt-4">
                <RecentlyViewed excludeProductId={productData._id} />
            </div>
        </div>
    )
}

export default ProductDetail
