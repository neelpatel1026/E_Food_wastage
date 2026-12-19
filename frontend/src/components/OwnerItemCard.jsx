import axios from "axios";
import React, { useEffect, useState } from "react";
import { FaPen, FaShieldAlt, FaTrashAlt } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { serverUrl } from "../App.jsx";
import { useDispatch } from "react-redux";
import { setMyShopData } from "../redux/ownerSlice.js";
import { formatPrice } from "../utils/formatPrice";
import { getStorageMeta } from "../utils/foodSafety";

function OwnerItemCard({ data }) {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const {
    _id,
    image,
    name,
    category,
    foodType,
    price,
    stock,
    finalPrice,
    discount,
    expiresAt,
    isExpired,
    storageType,
    cutoffMinutesBeforeExpiry,
    safetyStatus,
  } = data;
  const [now, setNow] = useState(() => Date.now());
  const [deleting, setDeleting] = useState(false);
  const [updatingDiscount, setUpdatingDiscount] = useState(false);

  const handleQuickDiscount = async (pct) => {
    setUpdatingDiscount(true);
    try {
      const res = await axios.patch(
        `${serverUrl}/api/item/${_id}/dynamic-discount`,
        { discount: pct, dynamicDiscountEnabled: true },
        { withCredentials: true }
      );
      if (res.data?.shop) dispatch(setMyShopData(res.data.shop));
    } catch (error) {
      alert(error?.response?.data?.message || "Failed to update discount.");
    } finally {
      setUpdatingDiscount(false);
    }
  };

  useEffect(() => {
    if (!expiresAt) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  const storageMeta = getStorageMeta(storageType);
  const cutoffMins = Number(cutoffMinutesBeforeExpiry ?? 30);

  let timeLeft = "";
  let badgeClass = "bg-blue-50 text-blue-600 border-blue-200";
  let localExpired = false;
  let localPastCutoff = false;

  if (expiresAt) {
    const distance = new Date(expiresAt).getTime() - now;
    if (distance <= 0) {
      timeLeft = "Expired (Hidden)";
      badgeClass = "bg-red-50 text-red-600 border-red-200";
      localExpired = true;
    } else if (distance <= cutoffMins * 60000) {
      timeLeft = `Auto-Delisted (Cutoff ${cutoffMins}m)`;
      badgeClass = "bg-amber-50 text-amber-700 border-amber-200";
      localPastCutoff = true;
    } else {
      const days = Math.floor(distance / (1000 * 60 * 60 * 24));
      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);

      let timeText = `${seconds}s`;
      if (days > 0) timeText = `${days}d ${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m`;
      else if (hours > 0) timeText = `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
      else if (minutes > 0) timeText = `${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;

      const totalMinutes = Math.floor(distance / 60000);
      if (totalMinutes < cutoffMins + 15) {
        timeLeft = `Near Cutoff (${timeText})`;
        badgeClass = "bg-red-50 text-red-600 border-red-200 animate-pulse";
      } else if (totalMinutes < 90) {
        timeLeft = `Hurry! ${totalMinutes}m left`;
        badgeClass = "bg-orange-50 text-orange-600 border-orange-200";
      } else {
        timeLeft = `Use-by in ${timeText}`;
      }
    }
  }

  const activeExpired = isExpired || localExpired;
  const isFlagged = safetyStatus === "flagged";
  const isDelisted = localPastCutoff || safetyStatus === "auto_delisted";

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${name}" from your menu?`)) return;
    setDeleting(true);
    try {
      const result = await axios.delete(`${serverUrl}/api/item/delete/${_id}`, {
        withCredentials: true,
      });
      dispatch(setMyShopData(result.data));
    } catch (error) {
      alert(error?.response?.data?.message || "Failed to delete item.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className={`relative flex flex-col sm:flex-row bg-white rounded-2xl shadow-xs overflow-hidden border border-gray-200 w-full transition-all duration-300 ${
        activeExpired || isFlagged || isDelisted ? "opacity-80 border-gray-300" : "hover:shadow-md"
      }`}
    >
      {discount > 0 && !activeExpired && (
        <div className="absolute top-3 left-3 bg-red-500 text-white text-[10px] font-black uppercase px-2.5 py-1 rounded-lg shadow-xs z-10">
          {discount}% OFF
        </div>
      )}

      {/* Image */}
      <div className="w-full sm:w-44 h-44 sm:h-auto shrink-0 relative bg-gray-50 border-b sm:border-b-0 sm:border-r border-gray-100">
        <img src={image} alt={name} className="w-full h-full object-cover" />
        <div
          className={`absolute bottom-2 left-2 text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
            foodType === "veg"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          {foodType}
        </div>
        {(activeExpired || isFlagged || isDelisted) && (
          <div className="absolute inset-0 bg-gray-900/60 flex items-center justify-center backdrop-blur-[1px]">
            <span className="text-white font-black text-[10px] uppercase tracking-widest border-2 border-white px-2.5 py-1 rounded-md text-center">
              {activeExpired ? "EXPIRED" : isFlagged ? "FLAGGED" : "CUTOFF OFF"}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-col justify-between p-4 sm:p-5 flex-1 bg-white gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-1">{name}</h3>
          <p className="text-xs text-gray-500">
            <span className="font-semibold text-gray-700">Category:</span> {category}
          </p>
          <p className="text-xs text-gray-500 mt-0.5">
            <span className="font-semibold text-gray-700">Stock:</span> {stock} units
          </p>
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold uppercase border ${storageMeta.badgeClass}`}>
              {storageMeta.label}
            </span>
            {safetyStatus === "verified" && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-bold uppercase border bg-emerald-50 text-emerald-700 border-emerald-200">
                <FaShieldAlt size={8} /> Verified
              </span>
            )}
            {isFlagged && (
              <span className="px-2 py-0.5 rounded-md text-[9px] font-bold uppercase border bg-red-50 text-red-700 border-red-200">
                Admin Flagged
              </span>
            )}
          </div>
          {expiresAt && (
            <div className={`mt-2 px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase border w-fit ${badgeClass}`}>
              {timeLeft}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <div>
            {discount > 0 && !activeExpired ? (
              <div className="flex items-baseline gap-2">
                <span className="text-red-600 font-extrabold text-lg">
                  ₹{formatPrice(finalPrice ?? price * (1 - discount / 100))}
                </span>
                <span className="line-through text-gray-400 text-xs font-semibold">₹{formatPrice(price)}</span>
              </div>
            ) : (
              <span className="text-gray-900 font-extrabold text-lg">₹{formatPrice(price)}</span>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {!activeExpired && !isFlagged && (
              <div className="flex items-center gap-1 mr-1">
                {[20, 30, 50].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    disabled={updatingDiscount}
                    onClick={() => handleQuickDiscount(pct)}
                    className={`text-[10px] font-black px-2 py-1 rounded-lg border cursor-pointer transition ${
                      Math.round(Number(discount || 0)) === pct
                        ? "bg-orange-500 text-white border-orange-500"
                        : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-orange-50 hover:text-orange-600"
                    }`}
                  >
                    -{pct}%
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              className="p-2.5 rounded-xl bg-orange-50 text-orange-600 border border-orange-200 hover:bg-orange-100 transition cursor-pointer"
              onClick={() => navigate(`/edit-item/${_id}`)}
              aria-label="Edit item"
            >
              <FaPen size={13} />
            </button>
            <button
              type="button"
              disabled={deleting}
              className="p-2.5 rounded-xl bg-red-50 text-red-500 border border-red-200 hover:bg-red-100 disabled:opacity-50 transition cursor-pointer"
              onClick={handleDelete}
              aria-label="Delete item"
            >
              <FaTrashAlt size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OwnerItemCard;
