import axios from "axios";
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { serverUrl } from "../App";
import { IoIosArrowRoundBack } from "react-icons/io";
import DeliveryBoyTracking from "../components/DeliveryBoyTracking";
import { useSelector } from "react-redux";
import { ClipLoader } from "react-spinners";

function TrackOrderPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();

  const [currentOrder, setCurrentOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [liveLocations, setLiveLocations] = useState({});
  const { socket } = useSelector((state) => state.user);

  useEffect(() => {
    const handleGetOrder = async () => {
      try {
        const result = await axios.get(`${serverUrl}/api/order/get-order-by-id/${orderId}`, {
          withCredentials: true,
        });
        setCurrentOrder(result.data);
      } catch (error) {
        setErr(error?.response?.data?.message || "Failed to load order.");
      } finally {
        setLoading(false);
      }
    };
    handleGetOrder();
  }, [orderId]);

  useEffect(() => {
    if (!socket) return;
    const handleUpdate = ({ deliveryBoyId, latitude, longitude }) => {
      setLiveLocations((prev) => ({
        ...prev,
        [deliveryBoyId]: { lat: latitude, lon: longitude },
      }));
    };
    socket.on("updateDeliveryLocation", handleUpdate);
    return () => socket.off("updateDeliveryLocation", handleUpdate);
  }, [socket]);

  const getStatusPillClass = (status) => {
    switch (status?.toLowerCase()) {
      case "pending":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "preparing":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "out of delivery":
        return "bg-orange-50 text-orange-700 border-orange-200";
      case "delivered":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      default:
        return "bg-gray-50 text-gray-600 border-gray-200";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA]">
        <ClipLoader size={40} color="#F97316" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] py-8 sm:py-10 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/my-orders")}
            className="p-2 rounded-full bg-white shadow-xs border border-gray-200 hover:scale-105 transition cursor-pointer"
          >
            <IoIosArrowRoundBack size={26} className="text-orange-500" />
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Track Your Order</h1>
        </div>

        {err && (
          <div className="bg-red-50 border border-red-200 text-red-600 rounded-2xl p-5 text-sm font-semibold">
            {err}
          </div>
        )}

        {currentOrder?.shopOrders?.map((shopOrder, index) => {
          const rider = shopOrder.assignedDeliveryBoy;
          const riderCoords = rider?.location?.coordinates;
          const deliveryBoyLocation =
            liveLocations[rider?._id] ||
            (riderCoords?.length === 2 ? { lat: riderCoords[1], lon: riderCoords[0] } : { lat: null, lon: null });

          return (
            <div
              key={shopOrder._id || index}
              className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 flex flex-col gap-5 shadow-xs"
            >
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <p className="text-lg sm:text-xl font-extrabold text-orange-500">{shopOrder.shop?.name || "Restaurant"}</p>
                  <p className="text-xs text-gray-400 mt-0.5 font-mono">
                    Order #{String(currentOrder._id).slice(-6).toUpperCase()}
                  </p>
                </div>
                <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border ${getStatusPillClass(shopOrder.status)}`}>
                  {shopOrder.status}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-sm text-gray-600 bg-gray-50 border border-gray-200 p-4 rounded-2xl">
                <p>
                  <span className="font-semibold text-gray-800">Items:</span>{" "}
                  {(shopOrder.shopOrderItems || []).map((i) => `${i.name} ×${i.quantity}`).join(", ")}
                </p>
                <p>
                  <span className="font-semibold text-gray-800">Subtotal:</span> ₹{shopOrder.subtotal}
                </p>
                <p className="sm:col-span-2">
                  <span className="font-semibold text-gray-800">Delivery Address:</span>{" "}
                  {currentOrder.deliveryAddress?.text}
                </p>
              </div>

              {shopOrder.status !== "delivered" ? (
                rider ? (
                  <div className="bg-orange-50/40 border border-orange-200 rounded-2xl p-4 text-xs space-y-1">
                    <p className="font-extrabold text-orange-600 uppercase tracking-wide text-[10px]">
                      Assigned Delivery Partner
                    </p>
                    <p className="font-bold text-gray-800 text-sm">{rider.fullName}</p>
                    <p className="text-gray-600 font-semibold">{rider.mobile}</p>
                  </div>
                ) : (
                  <p className="text-gray-500 font-semibold text-sm">
                    Delivery partner is not assigned yet. Waiting for pickup...
                  </p>
                )
              ) : (
                <p className="text-emerald-600 font-bold text-sm">Delivered Successfully</p>
              )}

              {rider && shopOrder.status !== "delivered" && (
                <DeliveryBoyTracking
                  data={{
                    deliveryBoyLocation,
                    customerLocation: {
                      lat: currentOrder.deliveryAddress?.latitude,
                      lon: currentOrder.deliveryAddress?.longitude,
                    },
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default TrackOrderPage;