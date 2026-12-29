import mongoose from "mongoose";
import Product from "../model/productModel.js";

const DEFAULT_INITIAL_STOCK = 10;

const parseStockPayload = (rawStock) => {
    if (!rawStock) return {};
    if (typeof rawStock === "string") {
        return JSON.parse(rawStock);
    }
    if (typeof rawStock === "object" && !Array.isArray(rawStock)) {
        return rawStock;
    }
    return {};
};

const normalizeStockForSizes = (sizes, rawStock) => {
    const parsedStock = parseStockPayload(rawStock);
    const normalized = {};

    for (const size of sizes) {
        const hasExplicit = Object.prototype.hasOwnProperty.call(parsedStock, size);
        const value = hasExplicit ? Number(parsedStock[size]) : DEFAULT_INITIAL_STOCK;
        if (!Number.isInteger(value) || value < 0) {
            return { error: `Invalid stock quantity for size ${size}. Must be a non-negative integer.` };
        }
        normalized[size] = value;
    }

    return { stock: normalized };
};

export const addProduct = async (req, res) => {
    try {
        let { name, description, price, category, subCategory, sizes, stock, bestseller } = req.body;

let image1 = req.files.image1 ? `public/images/${req.files.image1[0].filename}` : null;
let image2 = req.files.image2 ? `public/images/${req.files.image2[0].filename}` : null;
let image3 = req.files.image3 ? `public/images/${req.files.image3[0].filename}` : null;
let image4 = req.files.image4 ? `public/images/${req.files.image4[0].filename}` : null;

        if (!image1 || !image2 || !image3 || !image4) {
            return res.status(400).json({ message: "Failed to upload one or more images" });
        }

        const parsedSizes = sizes ? JSON.parse(sizes) : [];
        const { error: stockError, stock: normalizedStock } = normalizeStockForSizes(parsedSizes, stock);
        if (stockError) {
            return res.status(400).json({ message: stockError });
        }

        let productData = {
            name,
            image1,
            image2,
            image3,
            image4,
            description,
            price: Number(price),
            category,
            subCategory,
            sizes: parsedSizes,
            stock: normalizedStock,
            bestseller: bestseller === 'true' ? true : false,
            date: Date.now()
        };

        console.log('Product data:', productData);

        const product = await Product.create(productData);
        return res.status(201).json(product);
    } catch (error) {
        console.log("AddProduct error:", error.message);
        console.log("AddProduct error stack:", error);
        return res.status(500).json({ message: error.message });
    }
};


export const listProduct = async (req, res) => {
    try {
        let products = await Product.find({});
        return res.status(200).json(products);
    } catch (error) {
        console.log("ListProduct error:", error.message);
        return res.status(400).json({ message: error.message });
     }
    }


     export const removeProduct = async (req, res) => {
        try {
            let { id } = req.params;
            await Product.findByIdAndDelete(id);
            return res.status(200).json({ message: "Product removed successfully" });
        } catch (error) {
            console.log("RemoveProduct error:", error.message);
            return res.status(400).json({ message: error.message });
        }

     }

     export const updateProductStock = async (req, res) => {
        try {
            const { id } = req.params;
            if (!id || !mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({ message: "Invalid product ID" });
            }

            const product = await Product.findById(id);
            if (!product) {
                return res.status(404).json({ message: "Product not found" });
            }

            const sizes = Array.isArray(product.sizes) ? product.sizes : [];
            const { error: stockError, stock: normalizedStock } = normalizeStockForSizes(sizes, req.body?.stock);
            if (stockError) {
                return res.status(400).json({ message: stockError });
            }

            product.stock = normalizedStock;
            await product.save();
            return res.status(200).json({ product, message: "Stock updated successfully" });
        } catch (error) {
            console.log("UpdateProductStock error:", error.message);
            return res.status(500).json({ message: error.message });
        }
     }