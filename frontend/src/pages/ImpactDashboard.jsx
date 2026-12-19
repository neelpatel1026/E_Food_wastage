import React, { useEffect, useState } from "react";
import axios from "axios";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FaCloud, FaHandsHelping, FaLeaf, FaRupeeSign, FaTint, FaUtensils } from "react-icons/fa";
import { ClipLoader } from "react-spinners";
import Nav from "../components/Nav.jsx";
import { serverUrl } from "../App.jsx";

function ImpactDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios
      .get(`${serverUrl}/api/features/impact`, { withCredentials: true })
      .then((res) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#FAFAFA] pt-24 pb-16 px-4 sm:px-6 flex flex-col items-center">
      <Nav />
      <div className="w-full max-w-6xl space-y-6">
        <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 text-white rounded-3xl p-6 sm:p-10 shadow-lg">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            <FaLeaf size={11} /> Live Environmental Impact
          </span>
          <h1 className="text-2xl sm:text-4xl font-black mt-3">Food Waste Impact Dashboard</h1>
          <p className="text-xs sm:text-sm text-emerald-100 mt-2 max-w-2xl">
            Every surplus meal rescued or donated to a verified NGO cuts landfill waste, saves clean water, and lowers carbon emissions.
          </p>
        </div>

        {loading ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-16 flex justify-center">
            <ClipLoader size={36} color="#10B981" />
          </div>
        ) : !data ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center text-sm text-gray-500">
            Could not load impact data right now.
          </div>
        ) : (
          <>
            {/* Platform Impact Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: "Total Meals Saved", value: data.platform.mealsSaved, sub: "Ordered before cutoff", icon: FaUtensils, color: "text-orange-600 bg-orange-50" },
                { label: "NGO Meals Donated", value: data.platform.donatedMeals, sub: "Shared with charities", icon: FaHandsHelping, color: "text-blue-600 bg-blue-50" },
                { label: "Food Waste Reduced", value: `${data.platform.wasteReducedKg} kg`, sub: "Estimated landfill diversion", icon: FaLeaf, color: "text-emerald-600 bg-emerald-50" },
                { label: "CO₂e Avoided", value: `${data.platform.co2AvoidedKg} kg`, sub: "~2.5 kg CO₂e per kg food", icon: FaCloud, color: "text-teal-600 bg-teal-50" },
                { label: "Water Footprint Saved", value: `${data.platform.waterSavedLiters.toLocaleString("en-IN")} L`, sub: "~240 L per rescued meal", icon: FaTint, color: "text-sky-600 bg-sky-50" },
                { label: "Customer Money Saved", value: `₹${data.platform.moneySaved.toLocaleString("en-IN")}`, sub: "Discounts + coupons", icon: FaRupeeSign, color: "text-emerald-700 bg-emerald-50" },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.label} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-2">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.color}`}>
                      <Icon size={17} />
                    </div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{card.label}</p>
                    <p className="text-2xl font-black text-gray-900">{card.value}</p>
                    <p className="text-[11px] text-gray-500">{card.sub}</p>
                  </div>
                );
              })}
            </div>

            {/* Personal Impact Strip */}
            <div className="bg-white border border-emerald-200 rounded-3xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-extrabold text-gray-900">Your Personal Rescue Contribution</h2>
                <p className="text-xs text-gray-500">Every order you place counts toward a zero-waste city.</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="bg-emerald-50 rounded-2xl px-4 py-2.5">
                  <p className="text-lg font-black text-emerald-700">{data.personal.mealsSaved}</p>
                  <p className="text-[10px] font-bold text-gray-500 uppercase">Meals</p>
                </div>
                <div className="bg-emerald-50 rounded-2xl px-4 py-2.5">
                  <p className="text-lg font-black text-emerald-700">{data.personal.wasteReducedKg} kg</p>
                  <p className="text-[10px] font-bold text-gray-500 uppercase">Waste Saved</p>
                </div>
                <div className="bg-emerald-50 rounded-2xl px-4 py-2.5">
                  <p className="text-lg font-black text-emerald-700">{data.personal.co2AvoidedKg} kg</p>
                  <p className="text-[10px] font-bold text-gray-500 uppercase">CO₂e Cut</p>
                </div>
                <div className="bg-orange-50 rounded-2xl px-4 py-2.5">
                  <p className="text-lg font-black text-orange-600">₹{data.personal.moneySaved}</p>
                  <p className="text-[10px] font-bold text-gray-500 uppercase">Saved</p>
                </div>
              </div>
            </div>

            {/* 6-Month Rescue Chart */}
            <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-xs space-y-4">
              <div>
                <h2 className="text-base font-extrabold text-gray-900">Monthly Food Waste Reduction (kg)</h2>
                <p className="text-xs text-gray-500">Platform-wide food rescued over the last 6 months</p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthly || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="wasteKg" name="Waste Reduced (kg)" fill="#10B981" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default ImpactDashboard;
