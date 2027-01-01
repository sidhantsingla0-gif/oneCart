import orderModel from "../model/orderModel.js";
import User from "../model/userModel.js";
import Product from "../model/productModel.js";
import mongoose from "mongoose";
import razorpay from "razorpay";
import dotenv from "dotenv";
import crypto from "crypto";
import { validateAddress } from "../utils/validateAddress.js";
dotenv.config();

export { validateAddress };

const currency = "inr";
const DELIVERY_FEE = Number(process.env.DELIVERY_FEE ?? 40);

const getRazorpayInstance = () =>
  new razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });

/**
 * Validate order items against MongoDB Product records and calculate canonical total server-side.
 */
export const validateAndBuildOrder = async ({ items, address }) => {
  const { error: addressError, sanitizedAddress } = validateAddress(address);
  if (addressError) {
    return { status: 400, error: addressError };
  }

  if (!Array.isArray(items) || items.length === 0) {
    return { status: 400, error: "Order must contain at least one item" };
  }

  const productIds = [];
  for (const item of items) {
    const id = item?._id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return { status: 400, error: "Invalid product ID in order items" };
    }
    productIds.push(String(id));
  }

  const uniqueIds = [...new Set(productIds)];
  const dbProducts = await Product.find({ _id: { $in: uniqueIds } });
  const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));

  let subtotal = 0;
  const verifiedItems = [];
  const aggregatedDemand = new Map();

  for (const item of items) {
    const dbProduct = productMap.get(String(item._id));
    if (!dbProduct) {
      return { status: 404, error: "One or more products in your cart no longer exist" };
    }

    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      return { status: 400, error: `Invalid quantity for ${dbProduct.name}` };
    }

    const size = String(item.size || "").trim();
    if (!size) {
      return { status: 400, error: `Size is required for ${dbProduct.name}` };
    }
    if (Array.isArray(dbProduct.sizes) && dbProduct.sizes.length > 0 && !dbProduct.sizes.includes(size)) {
      return { status: 400, error: `Invalid size '${size}' for ${dbProduct.name}` };
    }

    const demandKey = `${dbProduct._id.toString()}:${size}`;
    const prevEntry = aggregatedDemand.get(demandKey);
    const totalRequested = (prevEntry?.quantity || 0) + quantity;
    const availableStock = dbProduct.stock?.[size];

    if (typeof availableStock === "number") {
      if (availableStock <= 0) {
        return { status: 400, error: `${dbProduct.name} (Size ${size}) is out of stock` };
      }
      if (totalRequested > availableStock) {
        return {
          status: 400,
          error: `Only ${availableStock} left in stock for ${dbProduct.name} (Size ${size})`,
        };
      }
      aggregatedDemand.set(demandKey, {
        _id: dbProduct._id.toString(),
        name: dbProduct.name,
        size,
        quantity: totalRequested,
      });
    }

    const unitPrice = Number(dbProduct.price);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return { status: 500, error: `Invalid price configured for ${dbProduct.name}` };
    }

    subtotal += unitPrice * quantity;
    verifiedItems.push({
      _id: dbProduct._id.toString(),
      name: dbProduct.name,
      price: unitPrice,
      image1: dbProduct.image1,
      category: dbProduct.category,
      subCategory: dbProduct.subCategory,
      size,
      quantity,
    });
  }

  const verifiedAmount = subtotal + DELIVERY_FEE;

  return {
    verifiedItems,
    verifiedAmount,
    sanitizedAddress,
    stockReservations: Array.from(aggregatedDemand.values()),
  };
};

/**
 * Roll back previously decremented stock quantities.
 */
const releaseStockForItems = async (reservations) => {
  for (const item of reservations) {
    try {
      await Product.findByIdAndUpdate(item._id, {
        $inc: { [`stock.${item.size}`]: item.quantity },
      });
    } catch (rollbackError) {
      console.error("Failed to rollback stock for", item, rollbackError);
    }
  }
};

/**
 * Atomically decrement per-size stock using conditional $gte checks; rolls back on partial failure.
 */
const reserveStockForItems = async (reservations) => {
  const decremented = [];

  for (const item of reservations) {
    const updated = await Product.findOneAndUpdate(
      {
        _id: item._id,
        [`stock.${item.size}`]: { $gte: item.quantity },
      },
      {
        $inc: { [`stock.${item.size}`]: -item.quantity },
      },
      { new: true }
    );

    if (!updated) {
      await releaseStockForItems(decremented);
      return {
        ok: false,
        error: `${item.name} (Size ${item.size}) does not have enough stock left`,
      };
    }

    decremented.push(item);
  }

  return { ok: true, decremented };
};

const CANCELLABLE_STATUSES = ["Order-Placed", "Order Placed", "Packing"];
const ALLOWED_ADMIN_STATUSES = [
  "Order Placed",
  "Order-Placed",
  "Packing",
  "Shipped",
  "Out for delivery",
  "Delivered",
  "Cancelled",
];

/**
 * Aggregate tracked (productId, size, quantity) pairs for an existing order's items.
 */
const buildTrackedReservationsForOrder = async (items) => {
  const itemMap = new Map();
  const productIds = [...new Set((items || []).map((i) => String(i._id)).filter((id) => mongoose.Types.ObjectId.isValid(id)))];
  if (productIds.length === 0) return [];

  const dbProducts = await Product.find({ _id: { $in: productIds } });
  const productLookup = new Map(dbProducts.map((p) => [p._id.toString(), p]));

  for (const item of items || []) {
    const dbProduct = productLookup.get(String(item._id));
    if (dbProduct && typeof dbProduct.stock?.[item.size] === "number") {
      const key = `${dbProduct._id.toString()}:${item.size}`;
      const prev = itemMap.get(key);
      itemMap.set(key, {
        _id: dbProduct._id.toString(),
        name: dbProduct.name,
        size: item.size,
        quantity: (prev?.quantity || 0) + Number(item.quantity || 0),
      });
    }
  }

  return Array.from(itemMap.values());
};

/**
 * Restore inventory once for a cancelled order whose stock was previously deducted.
 */
const restoreOrderStockIfNeeded = async (order) => {
  if (!order || !order.stockDeducted || order.stockRestored) {
    return false;
  }

  const claimedRestock = await orderModel.findOneAndUpdate(
    { _id: order._id, stockDeducted: true, stockRestored: { $ne: true } },
    { stockRestored: true },
    { new: true }
  );
  if (!claimedRestock) {
    return false;
  }

  const reservations = await buildTrackedReservationsForOrder(claimedRestock.items);
  if (reservations.length > 0) {
    await releaseStockForItems(reservations);
  }
  return true;
};

// for user
export const placeOrder = async (req, res) => {
  let reserved = [];
  try {
    const { items, address } = req.body;
    const userId = req.userId;

    const validation = await validateAndBuildOrder({ items, address });
    if (validation.error) {
      return res.status(validation.status).json({ message: validation.error });
    }

    const reservationResult = await reserveStockForItems(validation.stockReservations);
    if (!reservationResult.ok) {
      return res.status(400).json({ message: reservationResult.error });
    }
    reserved = reservationResult.decremented;

    const orderData = {
      items: validation.verifiedItems,
      amount: validation.verifiedAmount,
      userId,
      address: validation.sanitizedAddress,
      paymentMethod: "COD",
      payment: false,
      stockDeducted: reserved.length > 0,
      date: Date.now(),
    };

    const newOrder = new orderModel(orderData);
    await newOrder.save();

    await User.findByIdAndUpdate(userId, { cartData: {} });
    res.status(201).json({ message: "Order placed successfully", amount: validation.verifiedAmount });
  } catch (error) {
    if (reserved.length > 0) {
      await releaseStockForItems(reserved);
    }
    console.error("placeOrder error:", error);
    res.status(500).json({ message: "Failed to place order" });
  }
};

export const cancelOrder = async (req, res) => {
  try {
    const userId = req.userId;
    const { orderId, reason = "" } = req.body;

    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({ message: "Valid order ID is required" });
    }

    const trimmedReason = String(reason || "").trim().slice(0, 200);

    const cancelledOrder = await orderModel.findOneAndUpdate(
      { _id: orderId, userId, status: { $in: CANCELLABLE_STATUSES } },
      {
        status: "Cancelled",
        cancelledAt: new Date(),
        cancelReason: trimmedReason,
      },
      { new: true }
    );

    if (!cancelledOrder) {
      const existing = await orderModel.findOne({ _id: orderId, userId });
      if (!existing) {
        return res.status(404).json({ message: "Order not found" });
      }
      if (existing.status === "Cancelled") {
        return res.status(400).json({ message: "Order is already cancelled" });
      }
      return res.status(400).json({
        message: `Order cannot be cancelled once it is ${existing.status}`,
      });
    }

    const restocked = await restoreOrderStockIfNeeded(cancelledOrder);
    return res.status(200).json({
      order: cancelledOrder,
      restocked,
      message: restocked
        ? "Order cancelled and stock restored"
        : "Order cancelled successfully",
    });
  } catch (error) {
    console.error("cancelOrder error:", error);
    return res.status(500).json({ message: "Failed to cancel order" });
  }
};

export const userOrders = async (req, res) => {
  try {
    const userId = req.userId;
    const orders = await orderModel.find({ userId });
    return res.status(200).json(orders);
  } catch (error) {
    console.error("userOrders error:", error);
    return res.status(500).json({ message: "userOrders error" });
  }
};

// for admin
export const allOrders = async (req, res) => {
  try {
    const orders = await orderModel.find({});
    res.status(200).json(orders);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "adminAllOrders error" });
  }
};

export const updateStatus = async (req, res) => {
  try {
    const { orderId, status } = req.body;
    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({ message: "Valid order ID is required" });
    }
    if (!ALLOWED_ADMIN_STATUSES.includes(status)) {
      return res.status(400).json({ message: "Invalid order status" });
    }

    if (status === "Cancelled") {
      const updated = await orderModel.findOneAndUpdate(
        { _id: orderId, status: { $ne: "Cancelled" } },
        { status: "Cancelled", cancelledAt: new Date() },
        { new: true }
      );
      if (!updated) {
        const existing = await orderModel.findById(orderId);
        if (!existing) return res.status(404).json({ message: "Order not found" });
        return res.status(200).json({ message: "Order already cancelled" });
      }
      await restoreOrderStockIfNeeded(updated);
      return res.status(200).json({ message: "Order cancelled and stock updated" });
    }

    await orderModel.findByIdAndUpdate(orderId, { status });
    return res.status(200).json({ message: "Status Updated" });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const placeOrderRazorpay = async (req, res) => {
  try {
    const { items, address } = req.body;
    const userId = req.userId;

    const validation = await validateAndBuildOrder({ items, address });
    if (validation.error) {
      return res.status(validation.status).json({ message: validation.error });
    }

    const orderData = {
      items: validation.verifiedItems,
      amount: validation.verifiedAmount,
      userId,
      address: validation.sanitizedAddress,
      paymentMethod: "Razorpay",
      payment: false,
      date: Date.now(),
    };

    const newOrder = new orderModel(orderData);
    await newOrder.save();

    const options = {
      amount: validation.verifiedAmount * 100, // Convert verified INR amount to paise
      currency: currency.toUpperCase(),
      receipt: newOrder._id.toString(),
    };

    const razorpayInstance = getRazorpayInstance();
    const razorpayOrder = await razorpayInstance.orders.create(options);
    await orderModel.findByIdAndUpdate(newOrder._id, { razorpayOrderId: razorpayOrder.id });

    return res.status(201).json({ order: razorpayOrder });
  } catch (error) {
    res.status(500).json({ message: "Failed to place order", error: error.message });
  }
};

export const verifyRazorpay = async (req, res) => {
  try {
    const userId = req.userId;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: "Missing Razorpay payment fields" });
    }

    const sign = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSign = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(sign.toString())
      .digest("hex");

    const sigBuf = Buffer.from(String(razorpay_signature), "utf8");
    const expectedBuf = Buffer.from(expectedSign, "utf8");
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return res.status(400).json({ success: false, message: "Invalid Razorpay signature" });
    }

    const razorpayInstance = getRazorpayInstance();
    const orderInfo = await razorpayInstance.orders.fetch(razorpay_order_id);

    if (orderInfo.status !== "paid") {
      return res.status(400).json({ success: false, message: "Payment is not marked paid" });
    }

    const existingOrder = await orderModel.findOne({ _id: orderInfo.receipt, userId });
    if (!existingOrder) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }
    if (Number(orderInfo.amount) !== existingOrder.amount * 100) {
      return res.status(400).json({ success: false, message: "Paid amount mismatch" });
    }
    if (existingOrder.payment) {
      return res.status(200).json({ success: true, message: "Payment already verified" });
    }

    const reservations = await buildTrackedReservationsForOrder(existingOrder.items);
    const reservationResult = await reserveStockForItems(reservations);
    if (!reservationResult.ok) {
      return res.status(409).json({ success: false, message: reservationResult.error });
    }

    const claimed = await orderModel.findOneAndUpdate(
      { _id: orderInfo.receipt, userId, payment: false },
      { payment: true, stockDeducted: reservationResult.decremented.length > 0 }
    );
    if (!claimed) {
      await releaseStockForItems(reservationResult.decremented);
      return res.status(200).json({ success: true, message: "Payment already verified" });
    }

    await User.findByIdAndUpdate(userId, { cartData: {} });
    return res.status(200).json({ success: true, message: "Payment verified successfully" });
  } catch (error) {
    console.error("Payment verification error:", error);
    return res.status(500).json({ success: false, message: "Payment verification error" });
  }
};
