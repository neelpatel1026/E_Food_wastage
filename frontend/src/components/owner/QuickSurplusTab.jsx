import React, { useState } from "react";
import axios from "axios";
import { FaBolt, FaPlus, FaShieldAlt, FaTrash } from "react-icons/fa";
import { serverUrl } from "../../App";
import { STORAGE_OPTIONS } from "../../utils/foodSafety";

const CATEGORIES = ["Bakery", "Meals", "Snacks", "Sandwiches", "Burgers", "Fast Food", "Desserts", "Pizza", "Others"];

const DEFAULT_ROWS = [
  { name: "Sandwiches", category: "Sandwiches", stock: "10", price: "100", sellingPrice: "40", foodType: "veg" },
  { name: "Pastries", category: "Bakery", stock: "5", price: "80", sellingPrice: "35", foodType: "veg" },
  { name: "Burgers", category: "Burgers", stock: "8", price: "120", sellingPrice: "50", foodType: "veg" },
];

function QuickSurplusTab({ onPublished }) {
  const [rows, setRows] = useState(DEFAULT_ROWS);
  const [expiryHours, setExpiryHours] = useState("4");
  const [cutoffMinutes, setCutoffMinutes] = useState("30");
  const [storageType, setStorageType] = useState("ambient");
  const [storageInstructions, setStorageInstructions] = useState("");
  const [pickupAvailable, setPickupAvailable] = useState(true);
  const [deliveryAvailable, setDeliveryAvailable] = useState(true);
  const [safetyConfirmed, setSafetyConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const updateRow = (idx, field, val) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      { name: "", category: "Bakery", stock: "5", price: "100", sellingPrice: "45", foodType: "veg" },
    ]);
  };

  const removeRow = (idx) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setMsg({ type: "", text: "" });
    if (!safetyConfirmed) {
      setMsg({ type: "error", text: "Please confirm all items are fresh, sealed, properly stored, and within use-by time." });
      return;
    }
    const validRows = rows.filter((r) => r.name.trim() && Number(r.stock) > 0 && Number(r.price) > 0);
    if (validRows.length === 0) {
      setMsg({ type: "error", text: "Add at least one valid item (name, quantity, and price)." });
      return;
    }

    setLoading(true);
    try {
      const res = await axios.post(
        `${serverUrl}/api/item/quick-surplus-upload`,
        {
          items: validRows,
          expiryHours: Number(expiryHours),
          cutoffMinutesBeforeExpiry: Number(cutoffMinutes),
          storageType,
          storageInstructions: storageInstructions.trim(),
          pickupAvailable,
          deliveryAvailable,
          safetyConfirmed,
        },
        { withCredentials: true }
      );
      setMsg({
        type: "success",
        text: `Published ${res.data.count} surplus listing(s) live in one click!`,
      });
      if (onPublished && res.data.shop) onPublished(res.data.shop);
    } catch (error) {
      setMsg({
        type: "error",
        text: error?.response?.data?.message || "Quick surplus publish failed.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handlePublish} className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-7 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
            <FaBolt className="text-orange-500" /> Quick Surplus Upload
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Publish your entire end-of-day surplus batch (sandwiches, pastries, burgers...) in seconds. Matching menu photos are reused automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={addRow}
          className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer"
        >
          <FaPlus size={10} /> Add Row
        </button>
      </div>

      {/* Rows */}
      <div className="space-y-3">
        {rows.map((row, idx) => (
          <div
            key={idx}
            className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-center bg-gray-50 border border-gray-200 rounded-2xl p-3"
          >
            <input
              type="text"
              placeholder="Item name"
              value={row.name}
              onChange={(e) => updateRow(idx, "name", e.target.value)}
              className="col-span-2 sm:col-span-3 px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold outline-none focus:border-orange-500"
            />
            <select
              value={row.category}
              onChange={(e) => updateRow(idx, "category", e.target.value)}
              className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-gray-200 bg-white text-xs outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              placeholder="Qty"
              value={row.stock}
              onChange={(e) => updateRow(idx, "stock", e.target.value)}
              className="sm:col-span-1 px-2.5 py-2 rounded-xl border border-gray-200 bg-white text-xs outline-none"
            />
            <input
              type="number"
              min="1"
              placeholder="Orig ₹"
              value={row.price}
              onChange={(e) => updateRow(idx, "price", e.target.value)}
              className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-gray-200 bg-white text-xs outline-none"
            />
            <input
              type="number"
              min="0"
              placeholder="ReBite ₹"
              value={row.sellingPrice}
              onChange={(e) => updateRow(idx, "sellingPrice", e.target.value)}
              className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-emerald-300 bg-white text-xs font-bold text-emerald-700 outline-none"
            />
            <div className="col-span-2 sm:col-span-2 flex items-center justify-end gap-1.5">
              <select
                value={row.foodType}
                onChange={(e) => updateRow(idx, "foodType", e.target.value)}
                className="px-2 py-2 rounded-xl border border-gray-200 bg-white text-[11px] font-bold"
              >
                <option value="veg">Veg</option>
                <option value="non veg">Non-Veg</option>
              </select>
              {rows.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeRow(idx)}
                  className="p-2 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                  aria-label="Remove row"
                >
                  <FaTrash size={11} />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Shared Safety & Fulfillment Settings */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-orange-50/50 border border-orange-100 rounded-2xl p-4">
        <div>
          <label className="block text-[11px] font-bold text-gray-700 mb-1">Use-By Deadline (Hrs)</label>
          <input
            type="number"
            min="1"
            step="0.5"
            value={expiryHours}
            onChange={(e) => setExpiryHours(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-gray-700 mb-1">Auto-Cutoff (Min)</label>
          <input
            type="number"
            min="0"
            max="360"
            value={cutoffMinutes}
            onChange={(e) => setCutoffMinutes(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-gray-700 mb-1">Storage Type</label>
          <select
            value={storageType}
            onChange={(e) => setStorageType(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs outline-none"
          >
            {STORAGE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-gray-700 mb-1">Fulfillment</label>
          <div className="flex gap-3 items-center pt-1.5 text-xs font-bold text-gray-700">
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={pickupAvailable} onChange={(e) => setPickupAvailable(e.target.checked)} className="accent-orange-500" />
              Pickup
            </label>
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={deliveryAvailable} onChange={(e) => setDeliveryAvailable(e.target.checked)} className="accent-orange-500" />
              Delivery
            </label>
          </div>
        </div>
      </div>

      <input
        type="text"
        placeholder="Shared storage instructions (optional, e.g. Keep refrigerated below 5°C)"
        value={storageInstructions}
        onChange={(e) => setStorageInstructions(e.target.value)}
        className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-xs outline-none focus:border-orange-500"
      />

      <label className="flex items-start gap-2.5 bg-emerald-50/60 border border-emerald-200 rounded-2xl p-3.5 text-xs text-gray-700 font-semibold cursor-pointer">
        <input
          type="checkbox"
          checked={safetyConfirmed}
          onChange={(e) => setSafetyConfirmed(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0"
        />
        <span className="flex items-center gap-1.5 flex-wrap">
          <FaShieldAlt className="text-emerald-600 shrink-0" />
          I confirm all items above are freshly prepared, cleanly sealed, stored safely, and strictly within their valid use-by deadline.
        </span>
      </label>

      {msg.text && (
        <p className={`text-xs font-bold px-3 py-2 rounded-xl border ${msg.type === "error" ? "bg-red-50 text-red-600 border-red-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>
          {msg.text}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white py-3.5 rounded-xl font-black text-xs sm:text-sm uppercase tracking-wider cursor-pointer shadow-xs"
      >
        {loading ? "Publishing Batch..." : `Publish All ${rows.filter((r) => r.name.trim()).length} Surplus Listings`}
      </button>
    </form>
  );
}

export default QuickSurplusTab;
