import React, { useState } from "react";
import { IoIosArrowRoundBack } from "react-icons/io";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { FaShieldAlt, FaUtensils } from "react-icons/fa";
import axios from "axios";
import { serverUrl } from "../App";
import { setMyShopData } from "../redux/ownerSlice";
import { ClipLoader } from "react-spinners";
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from "framer-motion";
import {
  ALLERGEN_OPTIONS,
  SAFETY_CHECKLIST_ITEMS,
  STORAGE_OPTIONS,
} from "../utils/foodSafety";

const CATEGORIES = [
  "Bakery", "Meals", "Snacks", "Main Course", "Desserts", "Pizza", "Burgers",
  "Sandwiches", "South Indian", "North Indian", "Chinese", "Fast Food", "Others",
];

function AddItem() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [loading, setLoading] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [err, setErr] = useState("");

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [discount, setDiscount] = useState("0");
  const [expiryHours, setExpiryHours] = useState("4");
  const [cutoffMinutes, setCutoffMinutes] = useState("30");
  const [stock, setStock] = useState("");
  const [category, setCategory] = useState("");
  const [foodType, setFoodType] = useState("veg");
  const [storageType, setStorageType] = useState("ambient");
  const [storageInstructions, setStorageInstructions] = useState("");
  const [allergens, setAllergens] = useState([]);
  const [safetyChecks, setSafetyChecks] = useState({
    preparedFresh: false,
    properlyStored: false,
    sealedPackaging: false,
    withinUseBy: false,
  });

  const [frontendImages, setFrontendImages] = useState([]);
  const [backendImages, setBackendImages] = useState([]);
  const [preparedAt, setPreparedAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [pickupAvailable, setPickupAvailable] = useState(true);
  const [deliveryAvailable, setDeliveryAvailable] = useState(true);

  const handleImage = (e) => {
    const files = Array.from(e.target.files || []).slice(0, 5);
    if (files.length === 0) return;
    setBackendImages(files);
    setFrontendImages(files.map((f) => URL.createObjectURL(f)));
  };

  // Sync Original Price, Discount %, and direct ReBite Selling Price (e.g. ₹100 -> ₹40 = 60% off)
  const handlePriceChange = (val) => {
    setPrice(val);
    const numPrice = Number(val);
    const numDisc = Number(discount) || 0;
    if (numPrice > 0 && sellingPrice !== "") {
      const clamped = Math.min(numPrice, Math.max(0, Number(sellingPrice)));
      setDiscount(String(Math.round(((numPrice - clamped) / numPrice) * 100)));
    } else if (numPrice > 0) {
      setSellingPrice(String(Math.round(numPrice * (1 - numDisc / 100))));
    }
  };

  const handleDiscountChange = (val) => {
    setDiscount(val);
    const numPrice = Number(price);
    const numDisc = Math.min(100, Math.max(0, Number(val) || 0));
    if (numPrice > 0) {
      setSellingPrice(String(Math.round(numPrice * (1 - numDisc / 100))));
    }
  };

  const handleSellingPriceChange = (val) => {
    setSellingPrice(val);
    const numPrice = Number(price);
    const numSell = Number(val);
    if (numPrice > 0 && val !== "" && !Number.isNaN(numSell)) {
      const clamped = Math.min(numPrice, Math.max(0, numSell));
      setDiscount(String(Math.round(((numPrice - clamped) / numPrice) * 100)));
    }
  };

  const toggleAllergen = (item) => {
    setAllergens((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  };

  const allChecksTicked = SAFETY_CHECKLIST_ITEMS.every((c) => safetyChecks[c.key]);

  // Live preview of automatic listing cutoff time
  const hoursNum = Number(expiryHours) || 0;
  const cutoffNum = Number(cutoffMinutes) || 0;
  const minRequiredMins = Math.max(45, cutoffNum + 15);
  const cutoffTooTight = hoursNum > 0 && hoursNum * 60 < minRequiredMins;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!name.trim() || !category || !price || stock === "" || backendImages.length === 0) {
      setErr("Please fill all required fields and upload at least one image.");
      return;
    }
    if (!expiryHours || Number(expiryHours) <= 0) {
      setErr("Please specify the valid use-by time remaining (in hours).");
      return;
    }
    if (cutoffTooTight) {
      setErr(`Use-by deadline must be at least ${minRequiredMins} min left (includes ${cutoffNum} min safety cutoff).`);
      return;
    }
    if (!allChecksTicked) {
      setErr("Please confirm all 4 food-safety checks before publishing this listing.");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("name", name.trim());
      formData.append("description", description.trim());
      formData.append("category", category);
      formData.append("foodType", foodType);
      formData.append("price", price);
      if (sellingPrice !== "") formData.append("sellingPrice", sellingPrice);
      formData.append("discount", discount || 0);
      formData.append("expiryHours", expiryHours);
      formData.append("cutoffMinutesBeforeExpiry", cutoffMinutes || 30);
      formData.append("stock", stock);
      formData.append("preparedAt", preparedAt);
      formData.append("pickupAvailable", String(pickupAvailable));
      formData.append("deliveryAvailable", String(deliveryAvailable));
      formData.append("storageType", storageType);
      formData.append("storageInstructions", storageInstructions.trim());
      formData.append("allergens", JSON.stringify(allergens));
      formData.append("preparedFresh", String(safetyChecks.preparedFresh));
      formData.append("properlyStored", String(safetyChecks.properlyStored));
      formData.append("sealedPackaging", String(safetyChecks.sealedPackaging));
      formData.append("withinUseBy", String(safetyChecks.withinUseBy));
      backendImages.forEach((imgFile) => formData.append("images", imgFile));

      const result = await axios.post(`${serverUrl}/api/item/add-item`, formData, {
        withCredentials: true,
      });
      dispatch(setMyShopData(result.data));
      setShowToast(true);
      setTimeout(() => {
        setShowToast(false);
        navigate("/owner");
      }, 900);
    } catch (error) {
      setErr(error?.response?.data?.message || "Failed to add food item.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center px-4 sm:px-6 py-6 sm:py-10 bg-[#FAFAFA]">
      <div className="w-full max-w-2xl space-y-5">
        <button
          type="button"
          className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full shadow-xs border border-gray-200 cursor-pointer hover:bg-gray-50 transition"
          onClick={() => navigate("/")}
        >
          <IoIosArrowRoundBack size={24} className="text-orange-500" />
          <span className="text-xs font-bold text-gray-700 pr-1">Back</span>
        </button>

        <div className="w-full bg-white border border-gray-200 shadow-xs rounded-3xl p-6 sm:p-9">
          <div className="flex flex-col items-center mb-6 text-center">
            <div className="bg-orange-50 p-4 rounded-full border border-orange-100 mb-3">
              <FaUtensils className="text-orange-500 w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900">List Safe Surplus Food</h2>
            <p className="text-gray-500 text-xs sm:text-sm mt-1">
              Set original & ReBite price, storage rules, and automatic listing cutoff before expiry.
            </p>
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label className="block mb-1.5 text-sm font-semibold text-gray-700">Food Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Fresh Veg Club Sandwiches"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 text-sm text-gray-800"
              />
            </div>

            <div>
              <label className="block mb-1.5 text-sm font-semibold text-gray-700">Short Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Unsold evening bakery batch, freshly packed"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
              />
            </div>

            <div>
              <label className="block mb-1.5 text-sm font-semibold text-gray-700">Upload Food Images (up to 5) *</label>
              <div className="relative border-2 border-dashed border-gray-200 hover:border-orange-500 rounded-2xl p-5 text-center cursor-pointer hover:bg-orange-50/20 transition">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImage}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                {frontendImages.length === 0 ? (
                  <p className="text-xs font-bold uppercase tracking-wider text-orange-500 py-4">
                    Tap to Upload 1–5 Food Images
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {frontendImages.map((src, i) => (
                      <img key={i} src={src} alt={`Preview ${i + 1}`} className="w-full h-28 object-cover rounded-xl border border-gray-200" />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Pricing Trio */}
            <div className="bg-orange-50/60 border border-orange-100 rounded-2xl p-4 space-y-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-orange-700">
                Surplus Pricing (Example: ₹100 original → ₹40 ReBite price)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block mb-1 text-xs font-semibold text-gray-700">Original Price (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    value={price}
                    onChange={(e) => handlePriceChange(e.target.value)}
                    placeholder="100"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-xs font-semibold text-gray-700">ReBite Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={sellingPrice}
                    onChange={(e) => handleSellingPriceChange(e.target.value)}
                    placeholder="40"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white focus:outline-none focus:border-emerald-500 text-sm font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-xs font-semibold text-gray-700">Discount (%)</label>
                  <input
                    type="number"
                    value={discount}
                    min="0"
                    max="100"
                    onChange={(e) => handleDiscountChange(e.target.value)}
                    placeholder="60"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                  />
                </div>
              </div>
            </div>

            {/* Expiry, Auto-Cutoff & Stock */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block mb-1.5 text-sm font-semibold text-gray-700">Use-By Deadline (Hrs) *</label>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  value={expiryHours}
                  onChange={(e) => setExpiryHours(e.target.value)}
                  placeholder="4"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                />
              </div>
              <div>
                <label className="block mb-1.5 text-sm font-semibold text-gray-700">Auto-Cutoff (Min)</label>
                <input
                  type="number"
                  min="0"
                  max="360"
                  value={cutoffMinutes}
                  onChange={(e) => setCutoffMinutes(e.target.value)}
                  placeholder="30"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                />
              </div>
              <div>
                <label className="block mb-1.5 text-sm font-semibold text-gray-700">Available Qty *</label>
                <input
                  type="number"
                  value={stock}
                  min="0"
                  onChange={(e) => setStock(e.target.value)}
                  placeholder="20"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                />
              </div>
            </div>
            <p className={`text-[11px] font-semibold -mt-3 ${cutoffTooTight ? "text-red-600" : "text-gray-500"}`}>
              {cutoffTooTight
                ? `Deadline must leave at least ${minRequiredMins} minutes so orders complete safely.`
                : `Listing will automatically stop accepting orders ${cutoffNum} min before the use-by deadline.`}
            </p>

            {/* Category & Food Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1.5 text-sm font-semibold text-gray-700">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-orange-500 text-sm text-gray-700 cursor-pointer"
                >
                  <option value="">Select Category</option>
                  {CATEGORIES.map((cate) => (
                    <option key={cate} value={cate}>{cate}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block mb-1.5 text-sm font-semibold text-gray-700">Food Type</label>
                <select
                  value={foodType}
                  onChange={(e) => setFoodType(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-orange-500 text-sm text-gray-700 cursor-pointer"
                >
                  <option value="veg">Veg</option>
                  <option value="non veg">Non Veg</option>
                </select>
              </div>
            </div>

            {/* Preparation Date/Time & Fulfillment Availability */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center bg-gray-50 border border-gray-200 rounded-2xl p-4">
              <div>
                <label className="block mb-1 text-xs font-bold text-gray-700">Preparation Date &amp; Time</label>
                <input
                  type="datetime-local"
                  value={preparedAt}
                  onChange={(e) => setPreparedAt(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs text-gray-800 outline-none focus:border-orange-500"
                />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-gray-700">Fulfillment Availability</p>
                <div className="flex flex-wrap gap-4 text-xs font-semibold text-gray-700">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pickupAvailable}
                      onChange={(e) => setPickupAvailable(e.target.checked)}
                      className="w-4 h-4 accent-orange-500"
                    />
                    Pickup Available
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deliveryAvailable}
                      onChange={(e) => setDeliveryAvailable(e.target.checked)}
                      className="w-4 h-4 accent-orange-500"
                    />
                    Delivery Available
                  </label>
                </div>
              </div>
            </div>

            {/* Storage Requirements & Allergens */}
            <div className="border border-gray-200 rounded-2xl p-4 space-y-4 bg-gray-50/50">
              <div>
                <label className="block mb-2 text-sm font-bold text-gray-800">Storage Requirement *</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STORAGE_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => setStorageType(opt.value)}
                      className={`px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                        storageType === opt.value
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.label}</p>
                      <p className={`text-[10px] ${storageType === opt.value ? "text-slate-300" : "text-gray-400"}`}>
                        {opt.hint}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">Storage / Handling Instructions</label>
                <input
                  type="text"
                  value={storageInstructions}
                  onChange={(e) => setStorageInstructions(e.target.value)}
                  placeholder="e.g. Keep chilled below 5°C; consume immediately or reheat"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-orange-500 text-xs text-gray-800"
                />
              </div>

              <div>
                <label className="block mb-2 text-xs font-semibold text-gray-700">Allergens (optional)</label>
                <div className="flex flex-wrap gap-2">
                  {ALLERGEN_OPTIONS.map((alg) => {
                    const selected = allergens.includes(alg);
                    return (
                      <button
                        type="button"
                        key={alg}
                        onClick={() => toggleAllergen(alg)}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                          selected
                            ? "bg-orange-500 text-white border-orange-500"
                            : "bg-white text-gray-600 border-gray-200 hover:bg-gray-100"
                        }`}
                      >
                        {alg}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Mandatory Food-Safety Checklist */}
            <div className="border border-emerald-200 bg-emerald-50/50 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-800">
                <FaShieldAlt className="shrink-0" />
                <p className="text-xs font-extrabold uppercase tracking-wider">
                  Mandatory Food-Safety Check (Required before listing)
                </p>
              </div>
              {SAFETY_CHECKLIST_ITEMS.map((check) => (
                <label
                  key={check.key}
                  className="flex items-start gap-2.5 text-xs text-gray-700 font-medium cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={safetyChecks[check.key]}
                    onChange={(e) =>
                      setSafetyChecks((prev) => ({ ...prev, [check.key]: e.target.checked }))
                    }
                    className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0"
                  />
                  <span>{check.label}</span>
                </label>
              ))}
            </div>

            {err && (
              <p className="text-red-600 text-xs font-bold bg-red-50 border border-red-200 px-3 py-2 rounded-xl">
                {err}
              </p>
            )}

            <button
              type="submit"
              className="w-full bg-orange-500 text-white py-3.5 rounded-xl font-bold uppercase tracking-wider text-sm shadow-xs hover:bg-orange-600 disabled:opacity-60 transition cursor-pointer flex justify-center"
              disabled={loading}
            >
              {loading ? <ClipLoader size={18} color="white" /> : "Confirm Safety & Publish Listing"}
            </button>
          </form>
        </div>
      </div>

      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: -40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="fixed top-6 right-6 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-md z-[9999] font-bold text-sm"
          >
            Food Verified & Published!
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default AddItem;
