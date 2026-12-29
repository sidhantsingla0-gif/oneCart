import User from '../model/userModel.js'
import Product from '../model/productModel.js'

export const addToCart = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const { itemId, size } = req.body;
        if (!itemId || !size) {
            return res.status(400).json({ message: "Product ID and size are required" });
        }

        const [userData, product] = await Promise.all([
            User.findById(req.userId),
            Product.findById(itemId),
        ]);

        if (!userData) {
            return res.status(404).json({ message: "User not found" });
        }
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        if (Array.isArray(product.sizes) && product.sizes.length > 0 && !product.sizes.includes(size)) {
            return res.status(400).json({ message: `Invalid size '${size}' for this product` });
        }

        let cartData = userData.cartData || {};
        const currentQty = cartData[itemId]?.[size] || 0;
        const nextQty = currentQty + 1;

        const availableStock = product.stock?.[size];
        if (typeof availableStock === "number") {
            if (availableStock <= 0) {
                return res.status(400).json({ message: `${product.name} (Size ${size}) is out of stock` });
            }
            if (nextQty > availableStock) {
                return res.status(400).json({
                    message: `Only ${availableStock} left in stock for ${product.name} (Size ${size})`,
                });
            }
        }

        if (cartData[itemId]) {
            if (cartData[itemId][size]) {
                cartData[itemId][size] += 1;
            } else {
                cartData[itemId][size] = 1;
            }
        } else {
            cartData[itemId] = {};
            cartData[itemId][size] = 1;
        }

        await User.findByIdAndUpdate(req.userId, { cartData });
        return res.status(201).json({ message: "Item added to cart" });
    } catch (error) {
        console.error("addToCart error:", error)
        return res.status(500).json({ message: "addToCart error" });
    }
};

export const updateCart = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const { itemId, size, quantity } = req.body;
        const parsedQty = Number(quantity);
        if (!Number.isInteger(parsedQty) || parsedQty < 0) {
            return res.status(400).json({ message: "Invalid cart quantity" });
        }

        const userData = await User.findById(req.userId);
        if (!userData) {
            return res.status(404).json({ message: "User not found" });
        }

        if (parsedQty > 0) {
            const product = await Product.findById(itemId);
            const availableStock = product?.stock?.[size];
            if (typeof availableStock === "number") {
                if (availableStock <= 0) {
                    return res.status(400).json({ message: `${product.name} (Size ${size}) is out of stock` });
                }
                if (parsedQty > availableStock) {
                    return res.status(400).json({
                        message: `Only ${availableStock} left in stock for ${product.name} (Size ${size})`,
                    });
                }
            }
        }

        let cartData = userData.cartData || {};
        if (!cartData[itemId]) {
            cartData[itemId] = {};
        }

        cartData[itemId][size] = parsedQty;
        await User.findByIdAndUpdate(req.userId, { cartData });

        return res.status(200).json({ message: "Cart updated" });
    } catch (error) {
        console.error("updateCart error:", error)
        return res.status(500).json({ message: "updateCart error" });
    }
};

export const getUserCart = async (req, res) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const userData = await User.findById(req.userId);
        let cartData = userData.cartData;
        return res.status(200).json({ cartData });
    } catch (error) {
        console.error("getUserCart error:", error)
        return res.status(500).json({ message: "getUserCart error" });
    }
};
