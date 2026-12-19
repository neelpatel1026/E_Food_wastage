import React, { useState } from "react";
import { MdAdd, MdDelete, MdLocalOffer } from "react-icons/md";

function CouponsTab({ couponsData, onCreateCoupon, onToggleCoupon, onDeleteCoupon }) {
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState("percent");
  const [discountValue, setDiscountValue] = useState("20");
  const [minOrderAmount, setMinOrderAmount] = useState("99");
  const [maxDiscount, setMaxDiscount] = useState("80");
  const [usageLimit, setUsageLimit] = useState("0");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!code.trim() || !discountValue) return;
    setSaving(true);
    try {
      const ok = await onCreateCoupon({
        code: code.trim().toUpperCase(),
        description: description.trim(),
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount) || 0,
        maxDiscount: Number(maxDiscount) || 0,
        usageLimit: Number(usageLimit) || 0,
      });
      if (ok) {
        setCode("");
        setDescription("");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Create Promo Coupon */}
      <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <MdLocalOffer className="text-orange-500 text-xl" />
          <h3 className="text-sm font-extrabold text-gray-900">Create Promotional Coupon</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <input
            type="text"
            required
            placeholder="Code (e.g. SAVE30)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 font-mono uppercase outline-none focus:border-orange-500"
          />
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value)}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 bg-white outline-none"
          >
            <option value="percent">Percent (%) Off</option>
            <option value="flat">Flat ₹ Off</option>
          </select>
          <input
            type="number"
            min="1"
            required
            placeholder={discountType === "percent" ? "Percent (e.g. 20)" : "Amount ₹ (e.g. 50)"}
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-orange-500"
          />
          <input
            type="number"
            min="0"
            placeholder="Min Order ₹"
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-orange-500"
          />
          <input
            type="number"
            min="0"
            placeholder="Max Discount ₹"
            value={maxDiscount}
            onChange={(e) => setMaxDiscount(e.target.value)}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-orange-500"
          />
          <input
            type="number"
            min="0"
            placeholder="Usage Limit (0 = ∞)"
            value={usageLimit}
            onChange={(e) => setUsageLimit(e.target.value)}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-orange-500"
          />
          <input
            type="text"
            placeholder="Short description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="sm:col-span-2 border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-orange-500"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer"
        >
          <MdAdd size={16} /> {saving ? "Creating..." : "Create Coupon"}
        </button>
      </form>

      {/* Existing Coupons Table */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 font-bold uppercase tracking-wider">
                <th className="py-3.5 px-5">Code</th>
                <th className="py-3.5 px-5">Offer</th>
                <th className="py-3.5 px-5">Min Order</th>
                <th className="py-3.5 px-5">Used</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {couponsData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-400">
                    No promotional coupons yet. Create your first offer above!
                  </td>
                </tr>
              ) : (
                couponsData.map((c) => (
                  <tr key={c._id} className="border-b border-gray-100 hover:bg-gray-50/50">
                    <td className="py-3.5 px-5">
                      <p className="font-mono font-black text-orange-600">{c.code}</p>
                      <p className="text-[10px] text-gray-400">{c.description}</p>
                    </td>
                    <td className="py-3.5 px-5 font-bold text-gray-900">
                      {c.discountType === "percent" ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}
                      {c.discountType === "percent" && c.maxDiscount > 0 && (
                        <span className="text-[10px] text-gray-400 font-normal block">Max ₹{c.maxDiscount}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 font-semibold text-gray-700">₹{c.minOrderAmount || 0}</td>
                    <td className="py-3.5 px-5 font-bold text-gray-700">
                      {c.usedCount || 0} {c.usageLimit > 0 ? `/ ${c.usageLimit}` : ""}
                    </td>
                    <td className="py-3.5 px-5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                          c.isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-gray-100 text-gray-500 border-gray-200"
                        }`}
                      >
                        {c.isActive ? "Active" : "Paused"}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => onToggleCoupon(c._id)}
                          className="text-[10px] font-bold px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                        >
                          {c.isActive ? "Pause" : "Activate"}
                        </button>
                        <button
                          onClick={() => onDeleteCoupon(c._id)}
                          className="p-1.5 rounded-lg bg-red-50 hover:bg-red-500 text-red-600 hover:text-white border border-red-200 cursor-pointer"
                          aria-label="Delete coupon"
                        >
                          <MdDelete size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default CouponsTab;
