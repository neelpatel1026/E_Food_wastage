import React, { useEffect, useState } from "react";
import axios from "axios";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FaBolt, FaBrain } from "react-icons/fa";
import { ClipLoader } from "react-spinners";
import { useDispatch } from "react-redux";
import { serverUrl } from "../../App.jsx";
import { setMyShopData } from "../../redux/ownerSlice.js";

const RISK_STYLE = {
  Critical: "bg-red-600 text-white",
  High: "bg-orange-100 text-orange-700 border border-orange-200",
  Medium: "bg-amber-50 text-amber-700 border border-amber-200",
  Low: "bg-emerald-50 text-emerald-700 border border-emerald-200",
};

function WastePredictionTab({ shopId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [applyingId, setApplyingId] = useState("");
  const dispatch = useDispatch();

  const loadPredictions = async () => {
    setLoading(true);
    try {
      const qs = shopId ? `?shopId=${shopId}` : "";
      const res = await axios.get(`${serverUrl}/api/shop/waste-predictions${qs}`, { withCredentials: true });
      setData(res.data);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPredictions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId]);

  const applyRecommendedDiscount = async (itemId, discount) => {
    setApplyingId(itemId);
    try {
      const res = await axios.patch(
        `${serverUrl}/api/item/${itemId}/dynamic-discount`,
        { discount, dynamicDiscountEnabled: true },
        { withCredentials: true }
      );
      if (res.data?.shop) dispatch(setMyShopData(res.data.shop));
      await loadPredictions();
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to apply discount.");
    } finally {
      setApplyingId("");
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-3xl p-12 flex justify-center">
        <ClipLoader size={30} color="#F97316" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white border border-gray-200 rounded-3xl p-10 text-center text-sm text-gray-500">
        No prediction data yet.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[10px] font-bold uppercase text-gray-400">Today</p>
          <p className="text-2xl font-black text-gray-900 mt-1">{data.today}</p>
          <p className="text-[11px] text-gray-500">Weekday demand profile active</p>
        </div>
        <div className="bg-white border border-orange-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[10px] font-bold uppercase text-orange-600">High-Risk Items</p>
          <p className="text-2xl font-black text-orange-600 mt-1">{data.highRiskCount}</p>
          <p className="text-[11px] text-gray-500">Need discount boost or donation</p>
        </div>
        <div className="bg-white border border-red-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[10px] font-bold uppercase text-red-600">Predicted Unsold</p>
          <p className="text-2xl font-black text-red-600 mt-1">{data.totalPredictedUnsold} units</p>
          <p className="text-[11px] text-gray-500">Before safety cutoff</p>
        </div>
      </div>

      {/* Weekday Demand Chart */}
      <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <FaBrain className="text-orange-500" />
          <div>
            <h3 className="text-base font-extrabold text-gray-900">AI Weekday Demand Forecast</h3>
            <p className="text-xs text-gray-500">Historical units sold by day of week (highlighted = today)</p>
          </div>
        </div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.weekdayDemand || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="unitsSold" name="Units Sold" radius={[8, 8, 0, 0]}>
                {(data.weekdayDemand || []).map((entry, idx) => (
                  <Cell key={idx} fill={entry.isToday ? "#F97316" : "#CBD5E1"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Risk Table */}
      <div className="bg-white border border-gray-200 rounded-3xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-gray-200">
          <h3 className="text-sm font-extrabold text-gray-900">Unsold Stock Risk Predictions</h3>
          <p className="text-xs text-gray-500">Apply AI-recommended dynamic discounts in one click to prevent waste.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Stock / Unsold Est.</th>
                <th className="py-3 px-4">Risk</th>
                <th className="py-3 px-4">Recommendation</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {(data.predictions || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-400">
                    No active listings in stock to analyze right now.
                  </td>
                </tr>
              ) : (
                data.predictions.map((p) => (
                  <tr key={p.itemId} className="border-b border-gray-100 hover:bg-gray-50/50">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-gray-900">{p.name}</p>
                      <p className="text-[10px] text-gray-400">{p.reason}</p>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-gray-800">
                      {p.stock} left → <span className="text-red-600">{p.predictedUnsold} at risk</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${RISK_STYLE[p.riskLevel] || RISK_STYLE.Low}`}>
                        {p.riskLevel} ({p.riskScore}%)
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-700 font-medium">{p.actionLabel}</td>
                    <td className="py-3.5 px-4 text-center">
                      {p.recommendedDiscount > p.currentDiscount ? (
                        <button
                          type="button"
                          disabled={applyingId === p.itemId}
                          onClick={() => applyRecommendedDiscount(p.itemId, p.recommendedDiscount)}
                          className="inline-flex items-center gap-1 bg-orange-500 hover:bg-orange-600 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer"
                        >
                          <FaBolt size={9} /> Apply {p.recommendedDiscount}%
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-600">{p.currentDiscount}% active</span>
                      )}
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

export default WastePredictionTab;
