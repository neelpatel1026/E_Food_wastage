import React, { useEffect, useState } from "react";
import axios from "axios";
import { FaCheckCircle, FaCrown, FaStar } from "react-icons/fa";
import { useDispatch } from "react-redux";
import { serverUrl } from "../../App.jsx";
import { setMyShopData } from "../../redux/ownerSlice.js";

function SubscriptionTab({ shop }) {
  const [plans, setPlans] = useState([]);
  const [promoFee, setPromoFee] = useState(499);
  const [saving, setSaving] = useState("");
  const [msg, setMsg] = useState("");
  const dispatch = useDispatch();

  useEffect(() => {
    axios
      .get(`${serverUrl}/api/features/plans`)
      .then((res) => {
        setPlans(res.data?.plans || []);
        setPromoFee(res.data?.featuredPromoFeeMonthly || 499);
      })
      .catch(() => {});
  }, []);

  const activePlan = shop?.subscription?.plan || "starter";
  const commRate = shop?.subscription?.commissionRate ?? 10;

  const handleSubscribe = async (planId) => {
    setSaving(planId);
    setMsg("");
    try {
      const res = await axios.post(
        `${serverUrl}/api/features/subscribe`,
        { planId, shopId: shop?._id },
        { withCredentials: true }
      );
      if (res.data?.shop) dispatch(setMyShopData({ ...shop, ...res.data.shop }));
      setMsg(`Switched to ${res.data.plan.name} plan (${res.data.plan.commissionRate}% commission)!`);
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update subscription.");
    } finally {
      setSaving("");
    }
  };

  const handleToggleFeatured = async () => {
    setSaving("featured");
    setMsg("");
    try {
      const res = await axios.post(
        `${serverUrl}/api/features/featured`,
        { shopId: shop?._id, enable: !shop?.isFeatured },
        { withCredentials: true }
      );
      if (res.data?.shop) dispatch(setMyShopData({ ...shop, ...res.data.shop }));
      setMsg(res.data.shop.isFeatured ? "Featured placement activated!" : "Featured placement turned off.");
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to toggle featured placement.");
    } finally {
      setSaving("");
    }
  };

  // Illustrative ₹100 -> ₹50 commission split with current plan rate
  const examplePrice = 50;
  const exampleComm = Number(((examplePrice * commRate) / 100).toFixed(2));
  const exampleOwner = Number((examplePrice - exampleComm).toFixed(2));
  const exampleGst = Number((exampleComm * 0.18).toFixed(2));

  return (
    <div className="space-y-5">
      {msg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold px-4 py-3 rounded-2xl">
          {msg}
        </div>
      )}

      {/* Commission Split Transparency */}
      <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-3">
        <h3 className="text-sm font-extrabold text-gray-900">Transparent Commission Split (Example on ₹100 Item)</h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs">
          <div className="bg-gray-50 rounded-2xl p-3">
            <p className="text-[10px] font-bold text-gray-400 uppercase">Original</p>
            <p className="text-lg font-black text-gray-500 line-through">₹100</p>
          </div>
          <div className="bg-orange-50 rounded-2xl p-3">
            <p className="text-[10px] font-bold text-orange-600 uppercase">Selling Price</p>
            <p className="text-lg font-black text-orange-600">₹50</p>
          </div>
          <div className="bg-slate-900 text-white rounded-2xl p-3">
            <p className="text-[10px] font-bold text-slate-300 uppercase">ReBite ({commRate}%)</p>
            <p className="text-lg font-black">₹{exampleComm}</p>
          </div>
          <div className="bg-emerald-50 rounded-2xl p-3">
            <p className="text-[10px] font-bold text-emerald-700 uppercase">Owner Gets</p>
            <p className="text-lg font-black text-emerald-700">₹{exampleOwner}</p>
          </div>
          <div className="bg-blue-50 rounded-2xl p-3">
            <p className="text-[10px] font-bold text-blue-700 uppercase">GST (18% fee)</p>
            <p className="text-lg font-black text-blue-700">₹{exampleGst}</p>
          </div>
        </div>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map((plan) => {
          const isCurrent = activePlan === plan.id;
          return (
            <div
              key={plan.id}
              className={`bg-white rounded-3xl p-6 border shadow-xs flex flex-col gap-4 ${
                isCurrent ? "border-orange-500 ring-2 ring-orange-100" : "border-gray-200"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-full">
                    {plan.badge}
                  </span>
                  <h4 className="text-lg font-black text-gray-900 mt-2 flex items-center gap-1.5">
                    {plan.id === "pro" && <FaCrown className="text-amber-500" size={14} />}
                    {plan.name}
                  </h4>
                </div>
              </div>
              <div>
                <span className="text-3xl font-black text-gray-900">
                  {plan.priceMonthly === 0 ? "Free" : `₹${plan.priceMonthly}`}
                </span>
                {plan.priceMonthly > 0 && <span className="text-xs text-gray-400 font-semibold"> / month</span>}
              </div>
              <ul className="space-y-2 text-xs text-gray-600 flex-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <FaCheckCircle className="text-emerald-500 shrink-0 mt-0.5" size={12} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={isCurrent || saving === plan.id}
                onClick={() => handleSubscribe(plan.id)}
                className={`w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                  isCurrent
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
                    : "bg-slate-900 hover:bg-slate-800 text-white"
                }`}
              >
                {isCurrent ? "Current Plan" : saving === plan.id ? "Updating..." : `Choose ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Featured Restaurant Promotion */}
      <div className="bg-white border border-amber-200 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <FaStar />
          </div>
          <div>
            <h4 className="text-sm font-extrabold text-gray-900">Featured Restaurant Promotion</h4>
            <p className="text-xs text-gray-500">
              Boost visibility at the top of Nearby Discovery.{" "}
              {shop?.subscription?.featuredIncluded ? "Included free with Pro!" : `₹${promoFee}/month`}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={saving === "featured"}
          onClick={handleToggleFeatured}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
            shop?.isFeatured
              ? "bg-amber-500 hover:bg-amber-600 text-white"
              : "bg-slate-900 hover:bg-slate-800 text-white"
          }`}
        >
          {shop?.isFeatured ? "Featured Active" : "Enable Featured"}
        </button>
      </div>
    </div>
  );
}

export default SubscriptionTab;
