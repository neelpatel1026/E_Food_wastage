import React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  MdTrendingUp,
  MdShoppingBag,
  MdEco,
  MdDeliveryDining,
  MdStorefront,
  MdWarningAmber,
  MdOutlinePayments,
  MdAccessTime,
} from "react-icons/md";

const statusColors = {
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  warning: "bg-amber-50 text-amber-700 border-amber-200",
  info: "bg-blue-50 text-blue-700 border-blue-200",
  neutral: "bg-gray-50 text-gray-600 border-gray-200",
};

const dotColors = {
  success: "bg-emerald-500",
  failed: "bg-red-500",
  warning: "bg-amber-500",
  info: "bg-blue-500",
  neutral: "bg-gray-400",
};

function KPICard({ title, value, subtitle, icon, iconBg }) {
  return (
    <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">{title}</p>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 ${iconBg}`}>
          {icon}
        </div>
      </div>
      <div>
        <p className="text-2xl font-black text-gray-900 tracking-tight">{value}</p>
        {subtitle && <p className="text-[11px] font-semibold text-gray-400 mt-1">{subtitle}</p>}
      </div>
    </div>
  );
}

function OverviewTab({
  stats,
  analyticsData,
  liveActivities,
  pendingPayments,
  pendingShopsList,
  onNavigateTab,
  onInspectPayment,
  onVerifyPayment,
  onApproveShop,
}) {
  const dailySales = analyticsData?.dailySales || [];
  const statusPie = (analyticsData?.orderStatusBreakdown || []).filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KPICard
          title="Today's Revenue"
          value={`₹${stats.todayRevenue || 0}`}
          subtitle={`Total verified: ₹${stats.revenue || 0}`}
          icon={<MdTrendingUp />}
          iconBg="bg-orange-50 text-orange-600"
        />
        <KPICard
          title="Today's Orders"
          value={stats.todayOrders || 0}
          subtitle={`${stats.pendingOrders || 0} pending • ${stats.preparingOrders || 0} preparing`}
          icon={<MdShoppingBag />}
          iconBg="bg-blue-50 text-blue-600"
        />
        <KPICard
          title="Food Rescue Impact"
          value={`${stats.mealsRescued || 0} meals`}
          subtitle={`~${stats.estWasteSavedKg || 0} kg saved • ~${stats.estCo2SavedKg || 0} kg CO₂e`}
          icon={<MdEco />}
          iconBg="bg-emerald-50 text-emerald-600"
        />
        <KPICard
          title="Delivery Fleet"
          value={`${stats.onlineDeliveryBoys || 0} / ${stats.totalDeliveryBoys || 0}`}
          subtitle={`${stats.activeDeliveries || 0} active deliveries right now`}
          icon={<MdDeliveryDining />}
          iconBg="bg-teal-50 text-teal-600"
        />
      </div>

      {/* Live Pipeline Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Pending Orders", value: stats.pendingOrders || 0, color: "border-l-amber-500 text-amber-700", tab: "orders" },
          { label: "Preparing", value: stats.preparingOrders || 0, color: "border-l-blue-500 text-blue-700", tab: "orders" },
          { label: "Out for Delivery", value: stats.outForDeliveryOrders || 0, color: "border-l-orange-500 text-orange-700", tab: "orders" },
          { label: "Delivered", value: stats.completedOrders || 0, color: "border-l-emerald-500 text-emerald-700", tab: "orders" },
        ].map((item) => (
          <button
            key={item.label}
            onClick={() => onNavigateTab(item.tab)}
            className={`bg-white border border-gray-200 border-l-4 ${item.color} rounded-xl px-4 py-3 text-left hover:shadow-sm transition cursor-pointer`}
          >
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{item.label}</p>
            <p className="text-xl font-black mt-0.5">{item.value}</p>
          </button>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white border border-gray-200/80 rounded-2xl p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-extrabold text-gray-900">14-Day Revenue Trend</h3>
              <p className="text-[11px] text-gray-400 font-medium">Gross order value across all partner kitchens</p>
            </div>
            <button
              onClick={() => onNavigateTab("analytics")}
              className="text-xs font-bold text-orange-600 hover:underline cursor-pointer"
            >
              Full Analytics →
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailySales} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F97316" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#F97316" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: "1px solid #E5E7EB", fontSize: 12, fontWeight: 700 }}
                  formatter={(value, name) => [name === "sales" ? `₹${value}` : value, name === "sales" ? "Revenue" : "Orders"]}
                />
                <Area type="monotone" dataKey="sales" stroke="#F97316" strokeWidth={2.5} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-6 shadow-xs flex flex-col">
          <h3 className="text-sm font-extrabold text-gray-900">Order Status Split</h3>
          <p className="text-[11px] text-gray-400 font-medium mb-2">All shop sub-orders</p>
          {statusPie.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-gray-400">
              No order data yet
            </div>
          ) : (
            <>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusPie}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {statusPie.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: "1px solid #E5E7EB", fontSize: 12, fontWeight: 700 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {statusPie.map((s) => (
                  <div key={s.name} className="flex items-center justify-between text-[11px] font-bold bg-gray-50 px-2.5 py-1.5 rounded-lg">
                    <span className="flex items-center gap-1.5 text-gray-600 truncate">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                      {s.name}
                    </span>
                    <span className="text-gray-900">{s.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Action Required & Live Activity Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Action Queue */}
        <div className="bg-white border border-gray-200/80 rounded-2xl p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-gray-900 flex items-center gap-2">
              <MdWarningAmber className="text-amber-500 text-lg" />
              Action Required
            </h3>
            <span className="text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
              {pendingPayments.length + pendingShopsList.length + (stats.expiredItems || 0)} alerts
            </span>
          </div>

          {/* Pending Payments */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              <span className="flex items-center gap-1.5">
                <MdOutlinePayments /> Manual Payments ({pendingPayments.length})
              </span>
              {pendingPayments.length > 0 && (
                <button onClick={() => onNavigateTab("payments")} className="text-orange-600 hover:underline cursor-pointer">
                  View all
                </button>
              )}
            </div>
            {pendingPayments.length === 0 ? (
              <p className="text-xs text-gray-400 bg-gray-50 rounded-xl px-3.5 py-2.5">All UPI deposits are verified.</p>
            ) : (
              pendingPayments.slice(0, 3).map((o) => (
                <div key={o._id} className="flex items-center justify-between gap-3 bg-orange-50/40 border border-orange-100 rounded-xl px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-gray-800 truncate">
                      ₹{o.totalAmount} • <span className="font-mono text-orange-600">{o.paymentUTR}</span>
                    </p>
                    <p className="text-[10px] text-gray-500 truncate">{o.user?.fullName || "Customer"}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {o.paymentScreenshot && (
                      <button
                        onClick={() => onInspectPayment(o)}
                        className="text-[10px] font-bold bg-white border border-gray-200 px-2.5 py-1 rounded-lg hover:bg-gray-50 cursor-pointer"
                      >
                        Receipt
                      </button>
                    )}
                    <button
                      onClick={() => onVerifyPayment(o._id, "approve")}
                      className="text-[10px] font-bold bg-emerald-500 text-white px-2.5 py-1 rounded-lg hover:bg-emerald-600 cursor-pointer"
                    >
                      Approve
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pending Shops */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              <span className="flex items-center gap-1.5">
                <MdStorefront /> Shops Awaiting Approval ({pendingShopsList.length})
              </span>
            </div>
            {pendingShopsList.length === 0 ? (
              <p className="text-xs text-gray-400 bg-gray-50 rounded-xl px-3.5 py-2.5">No pending restaurant approvals.</p>
            ) : (
              pendingShopsList.slice(0, 3).map((s) => (
                <div key={s._id} className="flex items-center justify-between gap-3 bg-amber-50/40 border border-amber-100 rounded-xl px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-gray-800 truncate">{s.name}</p>
                    <p className="text-[10px] text-gray-500 truncate">{s.city} • {s.owner?.fullName || "Owner"}</p>
                  </div>
                  <button
                    onClick={() => onApproveShop(s._id, "approved")}
                    className="text-[10px] font-bold bg-emerald-500 text-white px-2.5 py-1 rounded-lg hover:bg-emerald-600 shrink-0 cursor-pointer"
                  >
                    Approve
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Expiry Alert Summary */}
          <button
            onClick={() => onNavigateTab("food")}
            className="w-full flex items-center justify-between bg-gray-50 hover:bg-orange-50/60 border border-gray-200 hover:border-orange-200 rounded-xl px-4 py-3 text-xs transition cursor-pointer"
          >
            <span className="flex items-center gap-2 font-bold text-gray-700">
              <MdAccessTime className="text-orange-500 text-base" />
              Food Expiry Radar
            </span>
            <span className="flex items-center gap-2 font-bold">
              <span className="text-orange-600">{stats.expiringSoonItems || 0} expiring soon</span>
              <span className="text-gray-300">•</span>
              <span className="text-red-600">{stats.expiredItems || 0} expired</span>
            </span>
          </button>
        </div>

        {/* Live Activity Stream */}
        <div className="bg-white border border-gray-200/80 rounded-2xl p-6 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-extrabold text-gray-900 flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              Live Platform Activity
            </h3>
            <button
              onClick={() => onNavigateTab("logs")}
              className="text-xs font-bold text-orange-600 hover:underline cursor-pointer"
            >
              Audit Logs →
            </button>
          </div>

          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {liveActivities.length === 0 ? (
              <p className="text-xs text-gray-400 py-8 text-center">Waiting for live platform activity...</p>
            ) : (
              liveActivities.slice(0, 12).map((act, idx) => (
                <div key={act._id || idx} className="flex items-start gap-3 text-xs pb-3 border-b border-gray-100 last:border-b-0">
                  <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${dotColors[act.status] || "bg-gray-400"}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-gray-800 truncate">{act.action}</span>
                      <span className="text-[10px] text-gray-400 font-semibold shrink-0">
                        {new Date(act.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-2">{act.description}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[9px] font-bold uppercase text-gray-400">{act.userName} • {act.userRole}</span>
                      <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border ${statusColors[act.status] || statusColors.neutral}`}>
                        {act.activityType}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default OverviewTab;
