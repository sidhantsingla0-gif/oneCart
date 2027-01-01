import React, { useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaCheck,
  FaSyncAlt,
  FaTimesCircle,
  FaBoxOpen,
  FaFileDownload,
} from "react-icons/fa";
import { toast } from "react-toastify";
import Tittle from "../component/Tittle";
import { shopDataContext } from "../context/ShopContext";
import { authDataContext } from "../context/AuthContext";
import axios from "../config/axios";
import { downloadOrderInvoice } from "../utils/invoicePdf";

const ORDER_STEPS = [
  "Order Placed",
  "Packing",
  "Shipped",
  "Out for Delivery",
  "Delivered",
];

const CANCEL_REASONS = [
  "Ordered by mistake",
  "Changed my mind",
  "Need to change shipping address",
  "Delivery taking too long",
];

const getOrderStepIndex = (status) => {
  const normalized = String(status || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, " ");
  if (normalized === "cancelled") return -1;
  if (normalized === "packing") return 1;
  if (normalized === "shipped") return 2;
  if (normalized === "out for delivery") return 3;
  if (normalized === "delivered") return 4;
  return 0;
};

function Order() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [refreshingOrderId, setRefreshingOrderId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cancelReason, setCancelReason] = useState(CANCEL_REASONS[0]);

  const { currency, refreshProducts } = useContext(shopDataContext);
  const { serverUrl } = useContext(authDataContext);
  const navigate = useNavigate();

  const loadOrderData = useCallback(async ({ showToast = false } = {}) => {
    try {
      setErrorMsg("");
      const result = await axios.post("/api/order/userorders", {});
      if (Array.isArray(result.data)) {
        setOrders([...result.data].reverse());
        if (showToast) {
          toast.success(
            result.data.length > 0
              ? `Order status updated (${result.data.length} ${result.data.length === 1 ? "order" : "orders"})`
              : "Checked orders: none found for this account"
          );
        }
      }
    } catch (error) {
      console.error(error);
      const msg = error.response?.data?.message || "Failed to load orders";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrderData();
  }, [loadOrderData]);

  const handleRefreshStatus = async (orderId) => {
    setRefreshingOrderId(orderId);
    try {
      await loadOrderData({ showToast: true });
    } finally {
      setRefreshingOrderId(null);
    }
  };

  const handleConfirmCancel = async (orderId) => {
    setCancellingId(orderId);
    try {
      const result = await axios.post("/api/order/cancel", {
        orderId,
        reason: cancelReason,
      });
      toast.success(result.data?.message || "Order cancelled");
      setConfirmCancelId(null);
      await Promise.all([loadOrderData(), refreshProducts()]);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to cancel order");
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="w-full min-h-screen pt-24 pb-36 px-4 bg-gradient-to-l from-[#141414] to-[#0c2025] text-white">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <Tittle text1={"MY"} text2={"ORDERS"} />
        </div>

        {loading ? (
          <div className="text-center text-gray-300 py-16">Loading your orders...</div>
        ) : errorMsg && orders.length === 0 ? (
          <div className="bg-[#ffffff08] border border-red-500/40 rounded-2xl p-10 text-center flex flex-col items-center gap-4">
            <FaTimesCircle className="text-red-400 text-4xl" />
            <h2 className="text-xl font-semibold">Could not load orders</h2>
            <p className="text-gray-300 text-sm">{errorMsg}</p>
            <button
              type="button"
              onClick={() => loadOrderData({ showToast: true })}
              className="mt-2 bg-white text-black font-medium px-6 py-2.5 rounded-lg hover:bg-gray-200 transition cursor-pointer"
            >
              Try Again
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-[#ffffff08] border border-gray-700/70 rounded-2xl p-12 text-center flex flex-col items-center gap-4">
            <FaBoxOpen className="text-cyan-400 text-4xl" />
            <h2 className="text-xl font-semibold">No orders yet</h2>
            <p className="text-gray-400 text-sm">
              When you place an order, you can track its delivery status right here.
            </p>
            <button
              type="button"
              onClick={() => navigate("/collections")}
              className="mt-2 bg-white text-black font-medium px-6 py-2.5 rounded-lg hover:bg-gray-200 transition cursor-pointer"
            >
              Start Shopping
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {orders.map((order) => {
              const stepIndex = getOrderStepIndex(order.status);
              const isCancelled = stepIndex === -1;
              const canCancel = stepIndex >= 0 && stepIndex <= 1;
              const progressPct =
                stepIndex <= 0 ? 0 : (stepIndex / (ORDER_STEPS.length - 1)) * 100;

              return (
                <div
                  key={order._id}
                  className="bg-[#ffffff0a] border border-gray-700/80 rounded-2xl p-5 md:p-6 flex flex-col gap-5 shadow-lg"
                >
                  {/* ORDER HEADER */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-700/70">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-mono text-cyan-300 font-semibold">
                          Order #{order._id?.slice(-8).toUpperCase()}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                            isCancelled
                              ? "bg-red-500/20 text-red-400 border border-red-500/40"
                              : stepIndex === 4
                                ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                                : "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                          }`}
                        >
                          {order.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 mt-1">
                        Placed on {new Date(order.date).toDateString()} •{" "}
                        {order.paymentMethod}{" "}
                        <span
                          className={
                            order.payment ? "text-emerald-400" : "text-amber-400"
                          }
                        >
                          ({order.payment ? "Paid" : "Payment Pending"})
                        </span>
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-xs text-gray-400">Order Total</p>
                      <p className="text-xl font-bold text-white">
                        {currency}
                        {Number(order.amount || 0).toFixed(2)}
                      </p>
                    </div>
                  </div>

                  {/* VISUAL TRACKING STEPPER OR CANCELLED BANNER */}
                  {isCancelled ? (
                    <div className="bg-red-500/10 border border-red-500/40 rounded-xl p-4 flex items-start gap-3">
                      <FaTimesCircle className="text-red-400 text-lg mt-0.5 shrink-0" />
                      <div className="text-sm">
                        <p className="font-semibold text-red-300">Order Cancelled</p>
                        <p className="text-xs text-gray-300 mt-0.5">
                          {order.cancelledAt
                            ? `Cancelled on ${new Date(order.cancelledAt).toDateString()}`
                            : "This order has been cancelled."}
                          {order.cancelReason ? ` • Reason: ${order.cancelReason}` : ""}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="py-2 px-1">
                      <div className="relative flex items-start justify-between">
                        {/* Background track */}
                        <div className="absolute top-3.5 left-[8%] right-[8%] h-1 bg-gray-700 rounded-full" />
                        {/* Active progress fill */}
                        <div
                          className="absolute top-3.5 left-[8%] h-1 bg-emerald-400 rounded-full transition-all duration-500"
                          style={{ width: `${(progressPct * 84) / 100}%` }}
                        />

                        {ORDER_STEPS.map((label, idx) => {
                          const completed = idx <= stepIndex;
                          const isCurrent = idx === stepIndex;
                          return (
                            <div
                              key={label}
                              className="relative z-10 flex flex-col items-center w-1/5 text-center"
                            >
                              <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition ${
                                  completed
                                    ? "bg-emerald-400 border-emerald-400 text-black"
                                    : "bg-slate-900 border-gray-600 text-gray-400"
                                } ${isCurrent ? "ring-4 ring-emerald-400/25" : ""}`}
                              >
                                {completed ? <FaCheck size={11} /> : idx + 1}
                              </div>
                              <span
                                className={`mt-2 text-[10px] sm:text-xs font-medium leading-tight ${
                                  completed ? "text-emerald-300" : "text-gray-400"
                                }`}
                              >
                                {label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* ORDER ITEMS */}
                  <div className="flex flex-col gap-3">
                    {(order.items || []).map((item, idx) => {
                      const imagePath = item.image1
                        ? item.image1.replace("public/", "")
                        : "";
                      const imageUrl = imagePath ? `${serverUrl}/${imagePath}` : "";

                      return (
                        <div
                          key={`${item._id}-${item.size}-${idx}`}
                          onClick={() => item._id && navigate(`/product/${item._id}`)}
                          className="flex items-center gap-4 p-3 rounded-xl bg-slate-900/60 border border-gray-800 hover:border-gray-600 cursor-pointer transition"
                        >
                          <img
                            src={imageUrl}
                            alt={item.name || "order item"}
                            className="w-16 h-16 rounded-lg object-cover shrink-0 bg-gray-800"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm sm:text-base text-[#aaf4e7] truncate">
                              {item.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-gray-300 mt-1">
                              <span>
                                {currency}
                                {item.price}
                              </span>
                              <span>Qty: {item.quantity}</span>
                              <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-xs">
                                Size: {item.size}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* FOOTER: ADDRESS + ACTIONS */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-3 border-t border-gray-700/70">
                    <div className="text-xs text-gray-400">
                      <span className="text-gray-300 font-medium">Deliver to: </span>
                      {order.address?.firstName} {order.address?.lastName},{" "}
                      {order.address?.street}, {order.address?.city},{" "}
                      {order.address?.state} - {order.address?.pinCode}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          downloadOrderInvoice(order, currency);
                          toast.success("Invoice PDF downloaded!");
                        }}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs sm:text-sm font-medium transition cursor-pointer"
                      >
                        <FaFileDownload size={12} />
                        <span>Download Invoice</span>
                      </button>

                      <button
                        type="button"
                        disabled={refreshingOrderId === order._id}
                        onClick={() => handleRefreshStatus(order._id)}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs sm:text-sm font-medium transition cursor-pointer disabled:opacity-60"
                      >
                        <FaSyncAlt
                          size={12}
                          className={refreshingOrderId === order._id ? "animate-spin" : ""}
                        />
                        <span>
                          {refreshingOrderId === order._id
                            ? "Refreshing..."
                            : "Refresh Status"}
                        </span>
                      </button>

                      {canCancel && confirmCancelId !== order._id && (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelReason(CANCEL_REASONS[0]);
                            setConfirmCancelId(order._id);
                          }}
                          className="px-4 py-2 rounded-lg border border-red-500/60 text-red-400 hover:bg-red-500/15 text-xs sm:text-sm font-medium transition cursor-pointer"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </div>

                  {/* INLINE CANCEL CONFIRMATION */}
                  {canCancel && confirmCancelId === order._id && (
                    <div className="bg-slate-900/90 border border-red-500/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
                        <span className="text-xs text-red-300 font-medium whitespace-nowrap">
                          Cancel reason:
                        </span>
                        <select
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-xs text-white"
                        >
                          {CANCEL_REASONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={cancellingId === order._id}
                          onClick={() => setConfirmCancelId(null)}
                          className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs cursor-pointer"
                        >
                          Keep Order
                        </button>
                        <button
                          type="button"
                          disabled={cancellingId === order._id}
                          onClick={() => handleConfirmCancel(order._id)}
                          className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {cancellingId === order._id
                            ? "Cancelling..."
                            : "Confirm Cancel"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default Order;
