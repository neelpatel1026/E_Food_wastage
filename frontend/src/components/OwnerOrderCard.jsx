import axios from "axios";
import React, { useState } from "react";
import { MdPhone } from "react-icons/md";
import { serverUrl } from "../App.jsx";
import { useDispatch } from "react-redux";
import { updateOrderStatus } from "../redux/userSlice.js";

function OwnerOrderCard({ data }) {
  const [availableBoys, setAvailableBoys] = useState([]);
  const [updating, setUpdating] = useState(false);
  const [err, setErr] = useState("");
  const dispatch = useDispatch();

  const shopOrder = data.shopOrders;

  const handleUpdateStatus = async (status) => {
    if (!status || !shopOrder?.shop?._id) return;
    setUpdating(true);
    setErr("");
    try {
      const result = await axios.post(
        `${serverUrl}/api/order/update-status/${data._id}/${shopOrder.shop._id}`,
        { status },
        { withCredentials: true }
      );
      dispatch(updateOrderStatus({ orderId: data._id, shopId: shopOrder.shop._id, status }));
      setAvailableBoys(result.data.availableBoys || []);
      if (result.data.message) setErr(result.data.message);
    } catch (error) {
      setErr(error?.response?.data?.message || "Failed to update status.");
    } finally {
      setUpdating(false);
    }
  };

  const handleRejectOrder = async () => {
    const reason = window.prompt("Reason for rejecting this order?", "Item sold out / kitchen closing");
    if (reason === null) return;
    setUpdating(true);
    setErr("");
    try {
      await axios.post(
        `${serverUrl}/api/order/reject/${data._id}/${shopOrder._id}`,
        { reason },
        { withCredentials: true }
      );
      dispatch(updateOrderStatus({ orderId: data._id, shopId: shopOrder.shop._id, status: "rejected" }));
    } catch (error) {
      setErr(error?.response?.data?.message || "Failed to reject order.");
    } finally {
      setUpdating(false);
    }
  };

  const getStatusPillClass = (status) => {
    switch (status?.toLowerCase()) {
      case "pending":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "preparing":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "ready for pickup":
        return "bg-indigo-50 text-indigo-700 border-indigo-200";
      case "out of delivery":
        return "bg-orange-50 text-orange-700 border-orange-200";
      case "delivered":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "cancelled":
      case "rejected":
        return "bg-red-50 text-red-600 border-red-200";
      default:
        return "bg-gray-50 text-gray-600 border-gray-200";
    }
  };

  const isClosed = ["cancelled", "rejected", "delivered"].includes(shopOrder?.status);

  return (
    <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 space-y-5 shadow-xs hover:shadow-md transition">
      {/* Customer Info */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-extrabold text-gray-900">
            {data.user?.fullName || "Customer"}
          </h2>
          <p className="text-xs text-gray-400">{data.user?.email}</p>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
            <MdPhone className="text-orange-500" />
            {data.user?.mobile}
          </p>
        </div>

        <div className="text-xs text-gray-600 sm:text-right">
          <p className="font-mono font-bold text-gray-400 mb-1">
            {data.orderNumber || `#${String(data._id).slice(-6).toUpperCase()}`}
          </p>
          {data.paymentMethod === "online" ? (
            <span>
              Payment:{" "}
              <span className={`font-bold ${data.payment ? "text-emerald-600" : "text-amber-600"}`}>
                {data.payment ? "Paid" : data.paymentStatus || "Pending"}
              </span>
            </span>
          ) : (
            <span className="font-bold uppercase bg-gray-100 px-2 py-0.5 rounded-md text-gray-700">COD</span>
          )}
        </div>
      </div>

      {/* Address */}
      <div className="text-xs text-gray-600 bg-gray-50 border border-gray-200 p-3.5 rounded-2xl">
        <p className="font-medium text-gray-800">{data?.deliveryAddress?.text}</p>
      </div>

      {/* Items */}
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
        {(shopOrder?.shopOrderItems || []).map((item, index) => (
          <div key={index} className="shrink-0 w-36 sm:w-40 bg-white border border-gray-200 rounded-2xl p-2.5">
            <img
              src={item.item?.image || "/vite.svg"}
              alt={item.name}
              className="w-full h-20 object-cover rounded-xl bg-gray-50"
            />
            <p className="text-xs font-bold text-gray-900 mt-2 truncate">{item.name}</p>
            <p className="text-[10px] text-gray-500 mt-0.5">
              Qty: {item.quantity} × ₹{item.price}
            </p>
          </div>
        ))}
      </div>

      {/* Cancellation / Refund Info */}
      {(shopOrder?.status === "cancelled" || shopOrder?.status === "rejected" || data.paymentStatus === "Refunded") && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 text-xs text-red-700 space-y-1">
          <p className="font-extrabold uppercase text-[10px]">
            {shopOrder?.status === "rejected" ? "Rejected by Kitchen" : "Cancelled / Refund Info"}
          </p>
          {shopOrder?.cancellationReason && <p>Reason: {shopOrder.cancellationReason}</p>}
          <p className="font-semibold">
            Refund Status: {data.paymentStatus === "Refunded" ? "Refunded" : data.payment ? "Pending Admin Refund" : "No charge (COD/Unpaid)"}
          </p>
        </div>
      )}

      {/* Action Buttons + Status Dropdown */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 pt-3 border-t border-gray-100">
        <span className="text-xs text-gray-600 font-semibold">
          Status:{" "}
          <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${getStatusPillClass(shopOrder?.status)}`}>
            {shopOrder?.status}
          </span>
        </span>

        {!isClosed && (
          <div className="flex flex-wrap items-center gap-2">
            {shopOrder?.status === "pending" && (
              <>
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => handleUpdateStatus("preparing")}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  Accept &amp; Prepare
                </button>
                <button
                  type="button"
                  disabled={updating}
                  onClick={handleRejectOrder}
                  className="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  Reject
                </button>
              </>
            )}

            {shopOrder?.status === "preparing" && (
              <button
                type="button"
                disabled={updating}
                onClick={() => handleUpdateStatus("ready for pickup")}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                Mark Ready for Pickup
              </button>
            )}

            <select
              disabled={updating}
              value={shopOrder?.status || "pending"}
              className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold uppercase tracking-wider text-orange-600 focus:outline-none focus:border-orange-500 cursor-pointer disabled:opacity-50"
              onChange={(e) => handleUpdateStatus(e.target.value)}
            >
              <option value="pending">Pending</option>
              <option value="preparing">Preparing</option>
              <option value="ready for pickup">Ready for Pickup</option>
              <option value="out of delivery">Out for Delivery</option>
              <option value="delivered">Delivered</option>
            </select>
          </div>
        )}
      </div>

      {err && <p className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl">{err}</p>}

      {/* Delivery Boy Info */}
      {(shopOrder?.status === "out of delivery" || shopOrder?.status === "preparing" || shopOrder?.status === "ready for pickup") && (
        <div className="bg-orange-50/40 border border-orange-100 rounded-2xl p-4 text-xs space-y-1.5">
          <p className="font-extrabold text-orange-600 uppercase tracking-wide text-[10px]">
            {shopOrder?.assignedDeliveryBoy ? "Assigned Delivery Partner" : "Available Delivery Partners"}
          </p>
          {shopOrder?.assignedDeliveryBoy ? (
            <div className="text-gray-700 font-semibold">
              {shopOrder.assignedDeliveryBoy.fullName} — {shopOrder.assignedDeliveryBoy.mobile}
            </div>
          ) : availableBoys.length > 0 ? (
            availableBoys.map((b, idx) => (
              <div key={idx} className="text-gray-700 font-medium">
                {b.fullName} — {b.mobile}
              </div>
            ))
          ) : (
            <div className="text-gray-500 italic">Waiting for delivery partner to accept...</div>
          )}
        </div>
      )}

      <div className="text-right font-bold text-gray-900 text-base border-t border-gray-100 pt-3">
        Subtotal: <span className="text-orange-500 font-black">₹{shopOrder?.subtotal}</span>
      </div>
    </div>
  );
}

export default OwnerOrderCard;
