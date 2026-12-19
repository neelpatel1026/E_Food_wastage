import React from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

const ROLE_COLORS = ["#3B82F6", "#F97316", "#14B8A6"];
const PAY_COLORS = ["#10B981", "#6366F1"];

function AnalyticsTab({ analyticsData }) {
  if (!analyticsData) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-xs text-gray-400">
        No analytics data available.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Revenue & Orders Combined Chart */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
        <h3 className="text-sm font-extrabold text-gray-900">Revenue vs Order Volume (Last 14 Days)</h3>
        <p className="text-[11px] text-gray-400 font-medium mb-4">Daily sales performance across the platform</p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={analyticsData.dailySales || []} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="right" orientation="right" allowDecimals={false} tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E5E7EB", fontSize: 12, fontWeight: 700 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar yAxisId="left" dataKey="sales" name="Revenue (₹)" fill="#F97316" radius={[6, 6, 0, 0]} maxBarSize={36} />
              <Line yAxisId="right" type="monotone" dataKey="orders" name="Orders" stroke="#1E293B" strokeWidth={2.5} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Shops & Popular Foods */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
          <h3 className="text-sm font-extrabold text-gray-900 mb-4">Top Restaurants by Revenue</h3>
          {(analyticsData.revenueByShop || []).length === 0 ? (
            <p className="text-xs text-gray-400 py-10 text-center">No restaurant sales recorded yet.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analyticsData.revenueByShop} layout="vertical" margin={{ top: 0, right: 20, left: 20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#6B7280" }} />
                  <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11, fill: "#374151" }} />
                  <Tooltip formatter={(val) => [`₹${val}`, "Revenue"]} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                  <Bar dataKey="revenue" fill="#10B981" radius={[0, 6, 6, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
          <h3 className="text-sm font-extrabold text-gray-900 mb-4">Most Rescued Dishes</h3>
          {(analyticsData.popularFoods || []).length === 0 ? (
            <p className="text-xs text-gray-400 py-10 text-center">No dish orders recorded yet.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analyticsData.popularFoods} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#6B7280" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6B7280" }} />
                  <Tooltip formatter={(val) => [val, "Units sold"]} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                  <Bar dataKey="quantity" fill="#F97316" radius={[6, 6, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Role & Payment Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
          <h3 className="text-sm font-extrabold text-gray-900 mb-4">User Base Composition</h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={analyticsData.registrationShare || []} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={4}>
                  {(analyticsData.registrationShare || []).map((_, idx) => (
                    <Cell key={idx} fill={ROLE_COLORS[idx % ROLE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
          <h3 className="text-sm font-extrabold text-gray-900 mb-4">Payment Method Preference</h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={analyticsData.paymentBreakdown || []} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={4}>
                  {(analyticsData.paymentBreakdown || []).map((_, idx) => (
                    <Cell key={idx} fill={PAY_COLORS[idx % PAY_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AnalyticsTab;
