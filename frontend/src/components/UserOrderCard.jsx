import axios from "axios";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { serverUrl } from "../App.jsx";
import { updateOrderStatus } from "../redux/userSlice.js";

function UserOrderCard({ data }) {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [selectedRating, setSelectedRating] = useState({});
  const [cancellingId, setCancellingId] = useState(null);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const handleRating = async (itemId, rating) => {
    try {
      await axios.post(
        `${serverUrl}/api/item/rating`,
        { itemId, rating },
        { withCredentials: true }
      );
      setSelectedRating((prev) => ({ ...prev, [itemId]: rating }));
    } catch (error) {
      console.log(error);
    }
  };

  const handleCancelShopOrder = async (shopOrder) => {
    const reason = window.prompt(
      "Cancellation Policy: Orders can only be cancelled before the restaurant starts preparing.\n\nReason for cancelling?",
      "Changed my mind"
    );
    if (reason === null) return;
    setCancellingId(shopOrder._id);
    setMsg({ type: "", text: "" });
    try {
      await axios.post(
        `${serverUrl}/api/order/cancel/${data._id}/${shopOrder._id}`,
        { reason },
        { withCredentials: true }
      );
      dispatch(
        updateOrderStatus({
          orderId: data._id,
          shopId: shopOrder.shop?._id || shopOrder.shop,
          status: "cancelled",
        })
      );
      setMsg({ type: "success", text: "Order cancelled according to cancellation policy." });
    } catch (error) {
      setMsg({
        type: "error",
        text: error?.response?.data?.message || "Unable to cancel this order.",
      });
    } finally {
      setCancellingId(null);
    }
  };

  const getStatusPillClass = (status) => {
    switch (status?.toLowerCase()) {
      case "pending":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "preparing":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "delivered":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "cancelled":
        return "bg-red-50 text-red-600 border-red-200";
      default:
        return "bg-orange-50 text-orange-700 border-orange-200";
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 space-y-5 shadow-xs hover:shadow-md transition">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 border-b border-gray-100 pb-3">
        <div>
          <p className="font-extrabold text-gray-900">
            {data.orderNumber || `Order #${String(data._id).slice(-6).toUpperCase()}`}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">{formatDate(data.createdAt)}</p>
        </div>

        <div className="sm:text-right flex sm:flex-col items-center sm:items-end gap-2 sm:gap-1">
          {data.paymentMethod === "cod" ? (
            <span className="text-[10px] text-gray-600 bg-gray-100 px-2 py-0.5 rounded font-bold uppercase">
              COD
            </span>
          ) : (
            <span className="text-xs text-gray-500 font-semibold">
              Payment:{" "}
              <span className={data.payment ? "text-emerald-600 font-bold" : "text-amber-600 font-bold"}>
                {data.payment ? "Paid" : data.paymentStatus || "Pending"}
              </span>
            </span>
          )}
          <span
            className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${getStatusPillClass(
              data.shopOrders?.[0]?.status
            )}`}
          >
            {data.shopOrders?.[0]?.status || "pending"}
          </span>
        </div>
      </div>

      {/* Shop Orders */}
      {(data.shopOrders || []).map((shopOrder, index) => (
        <div key={index} className="border border-gray-200 rounded-2xl p-4 bg-gray-50/60 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-sm text-gray-800">{shopOrder.shop?.name || "Restaurant"}</p>
            {shopOrder.status === "pending" && (
              <button
                type="button"
                disabled={cancellingId === shopOrder._id}
                onClick={() => handleCancelShopOrder(shopOrder)}
                className="text-[11px] font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1 rounded-lg transition cursor-pointer disabled:opacity-50"
              >
                {cancellingId === shopOrder._id ? "Cancelling..." : "Cancel Order"}
              </button>
            )}
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
            {(shopOrder.shopOrderItems || []).map((item, idx) => (
              <div key={idx} className="shrink-0 w-36 sm:w-40 bg-white border border-gray-200 rounded-2xl p-2.5">
                <img
                  src={item.item?.image || "/vite.svg"}
                  alt={item.name}
                  className="w-full h-20 object-cover rounded-xl bg-gray-50"
                />
                <p className="text-xs font-bold text-gray-900 mt-2 truncate">{item.name}</p>
                <p className="text-[10px] text-gray-500 mt-0.5">
                  Qty: {item.quantity} × ₹{item.price}
                </p>

                {shopOrder.status === "delivered" && item.item?._id && (
                  <div className="flex gap-0.5 mt-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        className={`text-base cursor-pointer ${
                          selectedRating[item.item._id] >= star
                            ? "text-yellow-400"
                            : "text-gray-300 hover:text-yellow-300"
                        }`}
                        onClick={() => handleRating(item.item._id, star)}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-between items-center gap-2 border-t border-gray-200/70 pt-2">
            <p className="font-bold text-xs text-gray-700">Subtotal: ₹{shopOrder.subtotal}</p>
            {shopOrder.status === "delivered" && shopOrder.assignedDeliveryBoy && !shopOrder.deliveryRated && !selectedRating[`rider_${shopOrder._id}`] && (
              <div className="flex items-center gap-1 text-[10px] font-bold text-gray-600">
                <span>Rate Rider:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={async () => {
                      try {
                        await axios.post(
                          `${serverUrl}/api/order/rate-delivery/${data._id}/${shopOrder._id}`,
                          { rating: star },
                          { withCredentials: true }
                        );
                        setSelectedRating((prev) => ({ ...prev, [`rider_${shopOrder._id}`]: star }));
                        setMsg({ type: "success", text: `Rated delivery partner ${star}/5 stars. Thank you!` });
                      } catch (err) {
                        setMsg({ type: "error", text: err?.response?.data?.message || "Could not rate rider." });
                      }
                    }}
                    className="text-base text-gray-300 hover:text-amber-400 cursor-pointer"
                  >
                    ★
                  </button>
                ))}
              </div>
            )}
            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${getStatusPillClass(shopOrder.status)}`}>
              {shopOrder.status}
            </span>
          </div>
        </div>
      ))}

      {msg.text && (
        <p
          className={`text-xs font-bold px-3 py-2 rounded-xl border ${
            msg.type === "error"
              ? "bg-red-50 text-red-600 border-red-200"
              : "bg-emerald-50 text-emerald-700 border-emerald-200"
          }`}
        >
          {msg.text}
        </p>
      )}

      {/* Total & Actions */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 border-t border-gray-100 pt-3">
        <div>
          <p className="font-extrabold text-gray-900 text-base">
            Total: <span className="text-orange-500">₹{data.totalAmount}</span>
          </p>
          {data.couponCode && data.couponDiscount > 0 && (
            <p className="text-[10px] font-bold text-emerald-600">
              Coupon {data.couponCode} applied (-₹{data.couponDiscount})
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-3.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
            onClick={() => navigate("/support")}
          >
            Report Issue
          </button>
          {data.paymentMethod === "online" && !data.payment && data.paymentStatus === "Pending" && (
            <button
              type="button"
              className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer"
              onClick={() => navigate(`/payment/${data._id}`)}
            >
              Complete Payment
            </button>
          )}
          <button
            type="button"
            className="bg-orange-500 hover:bg-orange-600 text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider shadow-xs transition cursor-pointer"
            onClick={() => navigate(`/track-order/${data._id}`)}
          >
            Track Order
          </button>
        </div>
      </div>
    </div>
  );
}

export default UserOrderCard;
