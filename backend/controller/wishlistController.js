import mongoose from "mongoose";
import User from "../model/userModel.js";
import Product from "../model/productModel.js";

/**
 * Fetch the authenticated user's wishlist product IDs.
 */
export const getWishlist = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const user = await User.findById(req.userId).select("wishlist");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const wishlist = (user.wishlist || []).map((id) => id.toString());
        return res.status(200).json({ wishlist });
    } catch (error) {
        console.error("getWishlist error:", error);
        return res.status(500).json({ message: "Failed to fetch wishlist" });
    }
};

/**
 * Toggle a product in or out of the authenticated user's wishlist.
 */
export const toggleWishlist = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const { itemId } = req.body;
        if (!itemId || !mongoose.Types.ObjectId.isValid(itemId)) {
            return res.status(400).json({ message: "Valid product ID is required" });
        }

        const user = await User.findById(req.userId).select("wishlist");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const isAlreadyWishlisted = (user.wishlist || []).some(
            (id) => id.toString() === String(itemId)
        );

        let updatedUser;
        if (isAlreadyWishlisted) {
            updatedUser = await User.findByIdAndUpdate(
                req.userId,
                { $pull: { wishlist: itemId } },
                { new: true }
            ).select("wishlist");
        } else {
            const productExists = await Product.exists({ _id: itemId });
            if (!productExists) {
                return res.status(404).json({ message: "Product not found" });
            }

            updatedUser = await User.findByIdAndUpdate(
                req.userId,
                { $addToSet: { wishlist: itemId } },
                { new: true }
            ).select("wishlist");
        }

        const wishlist = (updatedUser?.wishlist || []).map((id) => id.toString());
        const added = !isAlreadyWishlisted;

        return res.status(200).json({
            wishlist,
            added,
            message: added ? "Added to wishlist" : "Removed from wishlist",
        });
    } catch (error) {
        console.error("toggleWishlist error:", error);
        return res.status(500).json({ message: "Failed to update wishlist" });
    }
};

/**
 * Remove all items from the authenticated user's wishlist.
 */
export const clearWishlist = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const updatedUser = await User.findByIdAndUpdate(
            req.userId,
            { $set: { wishlist: [] } },
            { new: true }
        ).select("wishlist");

        if (!updatedUser) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.status(200).json({ wishlist: [], message: "Wishlist cleared" });
    } catch (error) {
        console.error("clearWishlist error:", error);
        return res.status(500).json({ message: "Failed to clear wishlist" });
    }
};
