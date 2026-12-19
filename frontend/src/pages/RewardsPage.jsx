import React, { useEffect, useState } from "react";
import axios from "axios";
import { FaBoxOpen, FaCoins, FaCopy, FaGift, FaWallet } from "react-icons/fa";
import { ClipLoader } from "react-spinners";
import Nav from "../components/Nav.jsx";
import { serverUrl } from "../App.jsx";

function RewardsPage() {
  const [rewards, setRewards] = useState(null);
  const [bulkOrders, setBulkOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refInput, setRefInput] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [bulkForm, setBulkForm] = useState({
    organizationName: "",
    eventType: "Office Lunch",
    mealCount: 25,
    dietPreference: "veg",
    eventDate: "",
    budget: "",
    deliveryAddress: "",
    city: "",
    notes: "",
  });

  const loadAll = async () => {
    try {
      const [rewRes, bulkRes] = await Promise.all([
        axios.get(`${serverUrl}/api/features/rewards`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/features/bulk-orders/my`, { withCredentials: true }),
      ]);
      setRewards(rewRes.data);
      setBulkOrders(bulkRes.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleApplyReferral = async (e) => {
    e.preventDefault();
    setMsg({ type: "", text: "" });
    try {
      const res = await axios.post(
        `${serverUrl}/api/features/referral/apply`,
        { code: refInput },
        { withCredentials: true }
      );
      setMsg({ type: "success", text: res.data.message });
      setRefInput("");
      await loadAll();
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.message || "Invalid referral code." });
    }
  };

  const handleRedeemPoints = async () => {
    setMsg({ type: "", text: "" });
    try {
      const res = await axios.post(
        `${serverUrl}/api/features/loyalty/redeem`,
        {},
        { withCredentials: true }
      );
      setMsg({ type: "success", text: res.data.message });
      await loadAll();
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.message || "Could not redeem points." });
    }
  };

  const handleCopyCode = () => {
    if (!rewards?.referralCode) return;
    navigator.clipboard?.writeText(rewards.referralCode);
    setMsg({ type: "success", text: `Copied referral code: ${rewards.referralCode}` });
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    setMsg({ type: "", text: "" });
    try {
      await axios.post(`${serverUrl}/api/features/bulk-orders`, bulkForm, { withCredentials: true });
      setMsg({ type: "success", text: "Bulk order request submitted! Our team will send a quote soon." });
      setBulkForm({
        organizationName: "",
        eventType: "Office Lunch",
        mealCount: 25,
        dietPreference: "veg",
        eventDate: "",
        budget: "",
        deliveryAddress: "",
        city: "",
        notes: "",
      });
      await loadAll();
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.message || "Failed to submit bulk order request." });
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] pt-24 pb-16 px-4 sm:px-6 flex flex-col items-center">
      <Nav />
      <div className="w-full max-w-6xl space-y-6">
        <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-orange-950 text-white rounded-3xl p-6 sm:p-8 shadow-lg">
          <h1 className="text-2xl sm:text-3xl font-black">Wallet, Loyalty, Referrals &amp; Bulk Orders</h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Earn cashback on every rescue order, invite friends for ₹50 each, and book bulk surplus meals for events.
          </p>
        </div>

        {msg.text && (
          <div
            className={`px-4 py-3 rounded-2xl text-xs font-bold border ${
              msg.type === "error"
                ? "bg-red-50 text-red-700 border-red-200"
                : "bg-emerald-50 text-emerald-700 border-emerald-200"
            }`}
          >
            {msg.text}
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-16 flex justify-center">
            <ClipLoader size={36} color="#F97316" />
          </div>
        ) : (
          <>
            {/* Wallet / Loyalty / Referral Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Wallet */}
              <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-gray-500 uppercase">ReBite Wallet</span>
                  <FaWallet className="text-orange-500" />
                </div>
                <p className="text-3xl font-black text-gray-900">₹{rewards?.walletBalance ?? 0}</p>
                <p className="text-[11px] text-gray-500">Usable directly during Checkout to reduce your bill.</p>
              </div>

              {/* Loyalty */}
              <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-gray-500 uppercase">Loyalty Points</span>
                  <FaCoins className="text-amber-500" />
                </div>
                <p className="text-3xl font-black text-amber-600">{rewards?.loyaltyPoints ?? 0} pts</p>
                <button
                  type="button"
                  onClick={handleRedeemPoints}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-2 rounded-xl cursor-pointer"
                >
                  Redeem 100 pts → ₹25 Cashback
                </button>
              </div>

              {/* Referral */}
              <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-gray-500 uppercase">Refer &amp; Earn</span>
                  <FaGift className="text-emerald-600" />
                </div>
                <div className="flex items-center justify-between bg-orange-50 border border-dashed border-orange-300 rounded-xl px-3 py-2">
                  <span className="font-mono font-black text-orange-600 text-sm">{rewards?.referralCode}</span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-700 hover:text-orange-600 cursor-pointer"
                  >
                    <FaCopy size={11} /> Copy
                  </button>
                </div>
                <p className="text-[11px] text-gray-500">
                  {rewards?.referralCount || 0} friends joined • ₹50 cashback + 50 pts each!
                </p>
                {!rewards?.hasUsedReferral && (
                  <form onSubmit={handleApplyReferral} className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Friend's code"
                      value={refInput}
                      onChange={(e) => setRefInput(e.target.value.toUpperCase())}
                      className="flex-1 min-w-0 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-mono uppercase outline-none"
                    />
                    <button
                      type="submit"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 rounded-lg cursor-pointer"
                    >
                      Apply
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Transaction Ledgers */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-xs space-y-3">
                <h2 className="text-sm font-extrabold text-gray-900">Wallet History</h2>
                {(rewards?.walletTransactions || []).length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">No wallet transactions yet.</p>
                ) : (
                  <div className="space-y-2 max-h-52 overflow-y-auto">
                    {rewards.walletTransactions.map((tx, idx) => (
                      <div key={idx} className="flex justify-between text-xs border-b border-gray-100 pb-2">
                        <div>
                          <p className="font-bold text-gray-800">{tx.note || tx.source}</p>
                          <p className="text-[10px] text-gray-400">{new Date(tx.createdAt).toLocaleString()}</p>
                        </div>
                        <span className={`font-black ${tx.type === "credit" ? "text-emerald-600" : "text-red-500"}`}>
                          {tx.type === "credit" ? "+" : "-"}₹{tx.amount}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-xs space-y-3">
                <h2 className="text-sm font-extrabold text-gray-900">Points Activity</h2>
                {(rewards?.pointsHistory || []).length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">Order surplus food to earn 5 pts per ₹100!</p>
                ) : (
                  <div className="space-y-2 max-h-52 overflow-y-auto">
                    {rewards.pointsHistory.map((pt, idx) => (
                      <div key={idx} className="flex justify-between text-xs border-b border-gray-100 pb-2">
                        <div>
                          <p className="font-bold text-gray-800">{pt.reason}</p>
                          <p className="text-[10px] text-gray-400">{new Date(pt.createdAt).toLocaleString()}</p>
                        </div>
                        <span className={`font-black ${pt.delta >= 0 ? "text-amber-600" : "text-gray-500"}`}>
                          {pt.delta >= 0 ? "+" : ""}{pt.delta} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Bulk Food Orders */}
            <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-xs space-y-5">
              <div className="flex items-center gap-2">
                <FaBoxOpen className="text-orange-500" />
                <div>
                  <h2 className="text-base font-extrabold text-gray-900">Bulk Surplus Food Orders (10+ Meals)</h2>
                  <p className="text-xs text-gray-500">Great for offices, colleges, community meals, and NGO drives.</p>
                </div>
              </div>

              <form onSubmit={handleBulkSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <input
                  required
                  type="text"
                  placeholder="Organization / Event Name"
                  value={bulkForm.organizationName}
                  onChange={(e) => setBulkForm({ ...bulkForm, organizationName: e.target.value })}
                  className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-orange-500"
                />
                <select
                  value={bulkForm.eventType}
                  onChange={(e) => setBulkForm({ ...bulkForm, eventType: e.target.value })}
                  className="border border-gray-200 rounded-xl px-3.5 py-2.5 bg-white outline-none"
                >
                  <option value="Office Lunch">Office Lunch</option>
                  <option value="Community Meal">Community Meal</option>
                  <option value="NGO Drive">NGO Drive</option>
                  <option value="College Event">College Event</option>
                  <option value="Party">Party</option>
                  <option value="Other">Other</option>
                </select>
                <input
                  required
                  type="number"
                  min="10"
                  placeholder="Meal Count (min 10)"
                  value={bulkForm.mealCount}
                  onChange={(e) => setBulkForm({ ...bulkForm, mealCount: Number(e.target.value) })}
                  className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-orange-500"
                />
                <select
                  value={bulkForm.dietPreference}
                  onChange={(e) => setBulkForm({ ...bulkForm, dietPreference: e.target.value })}
                  className="border border-gray-200 rounded-xl px-3.5 py-2.5 bg-white outline-none"
                >
                  <option value="veg">Veg</option>
                  <option value="non veg">Non-Veg</option>
                  <option value="mixed">Mixed</option>
                </select>
                <input
                  required
                  type="date"
                  value={bulkForm.eventDate}
                  onChange={(e) => setBulkForm({ ...bulkForm, eventDate: e.target.value })}
                  className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-orange-500"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Target Budget (₹)"
                  value={bulkForm.budget}
                  onChange={(e) => setBulkForm({ ...bulkForm, budget: e.target.value })}
                  className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-orange-500"
                />
                <input
                  required
                  type="text"
                  placeholder="City"
                  value={bulkForm.city}
                  onChange={(e) => setBulkForm({ ...bulkForm, city: e.target.value })}
                  className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-orange-500"
                />
                <input
                  required
                  type="text"
                  placeholder="Delivery Address"
                  value={bulkForm.deliveryAddress}
                  onChange={(e) => setBulkForm({ ...bulkForm, deliveryAddress: e.target.value })}
                  className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-orange-500"
                />
                <input
                  type="text"
                  placeholder="Notes (optional dietary or pickup instructions)"
                  value={bulkForm.notes}
                  onChange={(e) => setBulkForm({ ...bulkForm, notes: e.target.value })}
                  className="sm:col-span-2 lg:col-span-3 border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-orange-500"
                />
                <button
                  type="submit"
                  className="bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl py-2.5 px-4 cursor-pointer"
                >
                  Request Bulk Quote
                </button>
              </form>

              {bulkOrders.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <p className="text-xs font-extrabold text-gray-700">Your Bulk Requests</p>
                  {bulkOrders.map((b) => (
                    <div key={b._id} className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs">
                      <div>
                        <p className="font-bold text-gray-900">{b.organizationName} • {b.mealCount} meals ({b.dietPreference})</p>
                        <p className="text-[11px] text-gray-500">{b.eventType} • {new Date(b.eventDate).toLocaleDateString()} • {b.city}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {b.quotedAmount > 0 && <span className="font-black text-emerald-700">Quote: ₹{b.quotedAmount}</span>}
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-white border border-gray-200 text-gray-700">
                          {b.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default RewardsPage;
