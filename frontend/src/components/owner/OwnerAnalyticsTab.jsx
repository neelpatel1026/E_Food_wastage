import React, { useEffect, useState } from "react";
import axios from "axios";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FaStar } from "react-icons/fa";
import { ClipLoader } from "react-spinners";
import { serverUrl } from "../../App";

function OwnerAnalyticsTab({ shopId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reportPeriod, setReportPeriod] = useState("weekly");
  const [autoReport, setAutoReport] = useState(null);
  const [reportFreq, setReportFreq] = useState("weekly");

  useEffect(() => {
    axios
      .get(`${serverUrl}/api/shop/owner-analytics`, { withCredentials: true })
      .then((res) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const qs = new URLSearchParams({ period: reportPeriod });
    if (shopId) qs.set("shopId", shopId);
    axios
      .get(`${serverUrl}/api/shop/auto-report?${qs.toString()}`, { withCredentials: true })
      .then((res) => {
        setAutoReport(res.data);
        if (res.data?.autoReportFrequency) setReportFreq(res.data.autoReportFrequency);
      })
      .catch(() => {});
  }, [reportPeriod, shopId]);

  const handleSaveFreq = async (freq) => {
    setReportFreq(freq);
    try {
      await axios.patch(
        `${serverUrl}/api/shop/auto-report-settings`,
        { frequency: freq, shopId },
        { withCredentials: true }
      );
    } catch {
      // ignore
    }
  };

  const handleDownloadReportCsv = () => {
    if (!autoReport?.rows?.length) return;
    const headers = ["Order", "Date", "Status", "Units", "Gross ₹", "Comm %", "Commission ₹", "GST ₹", "Owner Payout ₹", "Refund ₹"];
    const lines = [
      headers.join(","),
      ...autoReport.rows.map((r) =>
        [r.orderNumber, r.date, r.status, r.units, r.grossAmount, r.commissionRate, r.commissionAmount, r.commissionGst, r.ownerPayout, r.refundAmount].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `rebite_${reportPeriod}_report.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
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
        No analytics available yet. Start listing surplus meals to see your impact & sales!
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[10px] font-bold uppercase text-gray-400">Total Orders</p>
          <p className="text-2xl font-black text-gray-900 mt-1">{data.totalOrders}</p>
          <p className="text-[10px] text-gray-400 mt-0.5">{data.cancelledCount} cancelled/rejected</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[10px] font-bold uppercase text-gray-400">Total Revenue</p>
          <p className="text-2xl font-black text-emerald-600 mt-1">₹{Math.round(data.totalRevenue)}</p>
          <p className="text-[10px] text-gray-400 mt-0.5">Refunded: ₹{Math.round(data.refundedAmount || 0)}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[10px] font-bold uppercase text-gray-400">Food Items Sold</p>
          <p className="text-2xl font-black text-orange-600 mt-1">{data.itemsSold}</p>
          <p className="text-[10px] text-gray-400 mt-0.5">Units rescued</p>
        </div>
        <div className="bg-white border border-emerald-200 bg-emerald-50/40 rounded-2xl p-4 shadow-xs">
          <p className="text-[10px] font-bold uppercase text-emerald-700">Est. Waste Avoided</p>
          <p className="text-2xl font-black text-emerald-700 mt-1">{data.estWasteSavedKg} kg</p>
          <p className="text-[10px] text-emerald-700/80 mt-0.5">~{data.estCo2SavedKg} kg CO₂ saved</p>
        </div>
      </div>

      {/* Monthly Sales Chart */}
      <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-gray-900">Monthly Sales Report</h3>
            <p className="text-xs text-gray-500">Revenue recovered over the last 6 months</p>
          </div>
          {data.rating?.count > 0 && (
            <span className="inline-flex items-center gap-1.5 bg-emerald-600 text-white text-xs font-black px-3 py-1 rounded-xl">
              <FaStar size={11} /> {Number(data.rating.average).toFixed(1)} ({data.rating.count} reviews)
            </span>
          )}
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.monthlySales || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(val) => [`₹${val}`, "Revenue"]} />
              <Bar dataKey="revenue" fill="#F97316" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Automatic Owner Sales Report */}
      {autoReport && (
        <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-gray-900">Automatic Sales &amp; Settlement Report</h3>
              <p className="text-xs text-gray-500">
                Separated food sales, commission ({autoReport.commissionRate}%), 18% GST on service, refunds &amp; payout
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={reportPeriod}
                onChange={(e) => setReportPeriod(e.target.value)}
                className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 font-bold text-gray-700 outline-none"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
              <select
                value={reportFreq}
                onChange={(e) => handleSaveFreq(e.target.value)}
                className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 font-bold text-gray-700 outline-none"
                title="Auto report email schedule"
              >
                <option value="off">Auto: Off</option>
                <option value="daily">Auto: Daily</option>
                <option value="weekly">Auto: Weekly</option>
                <option value="monthly">Auto: Monthly</option>
              </select>
              <button
                type="button"
                onClick={handleDownloadReportCsv}
                disabled={!autoReport.rows?.length}
                className="bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold px-3.5 py-1.5 rounded-xl cursor-pointer"
              >
                Export CSV
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="bg-gray-50 rounded-2xl p-3">
              <p className="text-[10px] font-bold text-gray-400 uppercase">Gross Food</p>
              <p className="text-base font-black text-gray-900">₹{autoReport.summary.grossFood}</p>
            </div>
            <div className="bg-orange-50 rounded-2xl p-3">
              <p className="text-[10px] font-bold text-orange-600 uppercase">Commission</p>
              <p className="text-base font-black text-orange-600">₹{autoReport.summary.totalCommission}</p>
            </div>
            <div className="bg-blue-50 rounded-2xl p-3">
              <p className="text-[10px] font-bold text-blue-600 uppercase">GST (Service)</p>
              <p className="text-base font-black text-blue-600">₹{autoReport.summary.totalCommissionGst}</p>
            </div>
            <div className="bg-emerald-50 rounded-2xl p-3">
              <p className="text-[10px] font-bold text-emerald-700 uppercase">Owner Payout</p>
              <p className="text-base font-black text-emerald-700">₹{autoReport.summary.totalOwnerPayout}</p>
            </div>
            <div className="bg-red-50 rounded-2xl p-3">
              <p className="text-[10px] font-bold text-red-600 uppercase">Refunds</p>
              <p className="text-base font-black text-red-600">₹{autoReport.summary.totalRefunds}</p>
            </div>
          </div>
        </div>
      )}

      {/* Customer Reviews */}
      <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <h3 className="text-base font-extrabold text-gray-900">Customer Reviews</h3>
        {!data.recentReviews || data.recentReviews.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-6">No restaurant reviews yet.</p>
        ) : (
          <div className="space-y-3">
            {data.recentReviews.map((rev) => (
              <div key={rev._id} className="border-b border-gray-100 pb-3 last:border-b-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-gray-900">{rev.user?.fullName || "Customer"}</span>
                  <span className="bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                    {rev.rating} <FaStar size={8} />
                  </span>
                </div>
                {rev.comment && <p className="text-xs text-gray-600">{rev.comment}</p>}
                <p className="text-[10px] text-gray-400">{new Date(rev.createdAt).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default OwnerAnalyticsTab;
