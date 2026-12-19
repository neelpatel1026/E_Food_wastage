import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { addToCart, removeCartItem, updateQuantity } from "../redux/userSlice.js";
import { formatPrice } from "../utils/formatPrice";
import { FaClock, FaMapMarkerAlt, FaMinus, FaPlus, FaShieldAlt, FaStar, FaStore } from "react-icons/fa";
import { calculateDistanceKm, formatClockTime, formatSafeWindow, getStorageMeta } from "../utils/foodSafety";

function FoodCard({ data, hideShop = false, distanceKm = null }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { cartItems } = useSelector((state) => state.user);
  const { location } = useSelector((state) => state.map);

  const {
    _id,
    name,
    image,
    price,
    finalPrice,
    discount,
    expiresAt,
    isExpired,
    isPastCutoff,
    isSafetyBlocked,
    listingCutoffAt,
    cutoffMinutes,
    storageType,
    storageInstructions,
    allergens,
    safetyStatus,
    stock,
    foodType,
    rating,
    shop,
  } = data;

  const [limitMsg, setLimitMsg] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!expiresAt) return;
    const interval = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  const cartEntry = cartItems.find((i) => i._id === _id);
  const qtyInCart = cartEntry?.quantity || 0;
  const isOutOfStock = stock <= 0;

  const cutoffMs = listingCutoffAt
    ? new Date(listingCutoffAt).getTime()
    : expiresAt
    ? new Date(expiresAt).getTime() - Number(cutoffMinutes ?? 30) * 60000
    : null;

  const activeExpired = isExpired || (expiresAt && new Date(expiresAt).getTime() <= now);
  const activeCutoff = isPastCutoff || (cutoffMs != null && cutoffMs <= now);
  const blocked = activeExpired || activeCutoff || isSafetyBlocked;
  const storageMeta = getStorageMeta(storageType);

  const computedDistance =
    distanceKm != null
      ? distanceKm
      : typeof shop === "object" && shop?.location?.coordinates?.length === 2
      ? calculateDistanceKm(
          location?.lat,
          location?.lon,
          shop.location.coordinates[1],
          shop.location.coordinates[0]
        )
      : null;

  const effectivePrice = Number(finalPrice ?? price * (1 - (discount || 0) / 100));
  const savings = Math.max(0, Number(price) - effectivePrice);

  const handleAdd = () => {
    if (blocked || isOutOfStock) return;
    if (qtyInCart >= stock) {
      setLimitMsg(true);
      setTimeout(() => setLimitMsg(false), 1500);
      return;
    }
    dispatch(addToCart(data));
  };

  const handleDec = () => {
    if (qtyInCart <= 1) {
      dispatch(removeCartItem(_id));
    } else {
      dispatch(updateQuantity({ id: _id, quantity: qtyInCart - 1 }));
    }
  };

  const safeWindowLabel = cutoffMs ? formatSafeWindow(cutoffMs, now) : "";
  const remainingMinutes = cutoffMs ? Math.floor((cutoffMs - now) / 60000) : null;
  const shopId = typeof shop === "object" ? shop?._id : shop;
  const shopName = typeof shop === "object" ? shop?.name : null;
  const prepMins = typeof shop === "object" ? shop?.prepTimeMinutes || 20 : 20;
  const cutoffLabel = cutoffMs ? formatClockTime(cutoffMs) : "";

  return (
    <div
      className={`relative w-full max-w-sm bg-white rounded-2xl overflow-hidden border border-gray-200/90 flex flex-col h-full transition-all duration-300 ${
        blocked ? "opacity-60 grayscale-[35%]" : "shadow-xs hover:shadow-xl hover:-translate-y-1"
      }`}
    >
      {/* Image Header */}
      <div className="relative overflow-hidden aspect-[16/11] bg-gray-100 shrink-0">
        <img
          src={image}
          alt={name}
          className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
        />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/65 to-transparent" />

        {/* Discount Ribbon */}
        {discount > 0 && !blocked && (
          <div className="absolute top-3 left-3 bg-gradient-to-r from-red-600 to-orange-500 text-white text-[11px] font-black uppercase px-2.5 py-1 rounded-lg shadow-md tracking-wide">
            {discount}% OFF
          </div>
        )}

        {/* Rating Badge */}
        {rating?.count > 0 && (
          <div className="absolute top-3 right-3 bg-emerald-600 text-white text-[11px] font-black px-2 py-0.5 rounded-lg flex items-center gap-1 shadow-md">
            <span>{Number(rating.average).toFixed(1)}</span>
            <FaStar size={9} />
          </div>
        )}

        {/* Bottom Overlay: Safe-Window Countdown + Veg/Non-Veg */}
        <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between gap-2">
          {safeWindowLabel ? (
            <span
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-xs truncate ${
                activeExpired
                  ? "text-gray-600 bg-gray-100"
                  : activeCutoff
                  ? "text-amber-800 bg-amber-100"
                  : remainingMinutes != null && remainingMinutes < 45
                  ? "text-white bg-red-600 animate-pulse"
                  : remainingMinutes != null && remainingMinutes < 120
                  ? "text-orange-800 bg-orange-100"
                  : "text-emerald-900 bg-emerald-100"
              }`}
            >
              {activeExpired ? "Expired" : activeCutoff ? "Cutoff Passed" : safeWindowLabel}
            </span>
          ) : (
            <span />
          )}
          {foodType && (
            <span
              className={`w-4 h-4 rounded-sm bg-white flex items-center justify-center border-[1.5px] shrink-0 ${
                foodType === "veg" ? "border-emerald-600" : "border-red-600"
              }`}
              title={foodType}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  foodType === "veg" ? "bg-emerald-600" : "bg-red-600"
                }`}
              />
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-3.5 sm:p-4 flex flex-col gap-2 flex-1">
        <div>
          <h3 className="font-extrabold text-gray-900 text-sm sm:text-[15px] line-clamp-1">{name}</h3>
          {!hideShop && shopName && (
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => shopId && navigate(`/shop/${shopId}`)}
                className="flex items-center gap-1 text-[11px] font-semibold text-gray-500 hover:text-orange-600 transition truncate cursor-pointer"
              >
                <FaStore size={10} className="shrink-0" />
                <span className="truncate">{shopName}</span>
              </button>
              {computedDistance != null && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-gray-500 shrink-0">
                  <FaMapMarkerAlt size={9} className="text-orange-500" /> {computedDistance} km
                </span>
              )}
            </div>
          )}
        </div>

        {/* Storage & Safety Pill Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            title={storageInstructions || storageMeta.hint}
            className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-md border ${storageMeta.badgeClass}`}
          >
            {storageMeta.label}
          </span>
          {safetyStatus === "verified" && (
            <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase px-2 py-0.5 rounded-md border bg-emerald-50 text-emerald-700 border-emerald-200">
              <FaShieldAlt size={8} /> Safe Check
            </span>
          )}
        </div>

        {/* Price & Savings */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-gray-900 font-black text-lg">
              ₹{formatPrice(blocked ? price : effectivePrice)}
            </span>
            {discount > 0 && !blocked && (
              <span className="line-through text-gray-400 text-xs font-semibold">
                ₹{formatPrice(price)}
              </span>
            )}
          </div>
          {savings > 0 && !blocked && (
            <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md shrink-0">
              Save ₹{Math.round(savings)}
            </span>
          )}
        </div>

        {/* Remaining Qty & Pickup/Delivery Time */}
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
          <span
            className={
              isOutOfStock
                ? "text-gray-400"
                : stock <= 3
                ? "text-red-600 font-black"
                : stock <= 8
                ? "text-orange-600"
                : "text-emerald-600"
            }
          >
            {isOutOfStock ? "Out of stock" : stock <= 3 ? `Only ${stock} left` : `${stock} available`}
          </span>
          {!blocked && (
            <span className="inline-flex items-center gap-1 text-gray-400 font-semibold truncate">
              <FaClock size={9} className="text-orange-500 shrink-0" />
              ~{prepMins}m{cutoffLabel ? ` • by ${cutoffLabel}` : ""}
            </span>
          )}
        </div>

        {Array.isArray(allergens) && allergens.length > 0 && (
          <p className="text-[9px] text-gray-400 font-medium line-clamp-1">
            Contains: {allergens.join(", ")}
          </p>
        )}

        {limitMsg && (
          <p className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 rounded-lg px-2 py-1">
            Max stock limit ({stock}) reached
          </p>
        )}

        {/* Zomato-style ADD / Inline Quantity Stepper */}
        <div className="mt-auto pt-1">
          {blocked || isOutOfStock ? (
            <button
              type="button"
              disabled
              className="w-full py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed"
            >
              {activeExpired ? "Expired" : activeCutoff ? "Cutoff Passed" : isSafetyBlocked ? "Unavailable" : "Sold Out"}
            </button>
          ) : qtyInCart > 0 ? (
            <div className="w-full flex items-center justify-between bg-orange-500 text-white rounded-xl overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={handleDec}
                className="flex-1 py-2.5 flex items-center justify-center hover:bg-orange-600 transition cursor-pointer"
                aria-label="Decrease quantity"
              >
                <FaMinus size={11} />
              </button>
              <span className="px-4 font-black text-sm">{qtyInCart}</span>
              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 py-2.5 flex items-center justify-center hover:bg-orange-600 transition cursor-pointer"
                aria-label="Increase quantity"
              >
                <FaPlus size={11} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              className="w-full py-2.5 rounded-xl text-xs font-black tracking-wider uppercase bg-orange-50 hover:bg-orange-500 text-orange-600 hover:text-white border border-orange-300 hover:border-orange-500 transition-all cursor-pointer"
            >
              ADD +
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default FoodCard;
