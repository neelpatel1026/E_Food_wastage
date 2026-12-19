import React, { useMemo, useState } from "react";
import { MdOutlineSearch } from "react-icons/md";

const orderStatusBadge = (status) => {
  switch (status) {
    case "pending":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "preparing":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "out of delivery":
      return "bg-orange-50 text-orange-700 border-orange-200";
    case "delivered":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    default:
      return "bg-gray-50 text-gray-600 border-gray-200";
  }
};

function OrdersTab({ ordersData, onViewOrder }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");

  const counts = useMemo(() => {
    const c = { all: ordersData.length, pending: 0, preparing: 0, "out of delivery": 0, delivered: 0 };
    ordersData.forEach((o) => {
      const statuses = (o.shopOrders || []).map((so) => so.status);
      if (statuses.includes("pending")) c.pending += 1;
      if (statuses.includes("preparing")) c.preparing += 1;
      if (statuses.includes("out of delivery")) c["out of delivery"] += 1;
      if (statuses.length > 0 && statuses.every((s) => s === "delivered")) c.delivered += 1;
    });
    return c;
  }, [ordersData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ordersData.filter((o) => {
      if (paymentFilter !== "all" && o.paymentStatus !== paymentFilter) return false;
      if (statusFilter !== "all") {
        const statuses = (o.shopOrders || []).map((so) => so.status);
        if (statusFilter === "delivered") {
          if (!(statuses.length > 0 && statuses.every((s) => s === "delivered"))) return false;
        } else if (!statuses.includes(statusFilter)) {
          return false;
        }
      }
      if (!q) return true;
      const shopNames = (o.shopOrders || []).map((so) => so.shop?.name || "").join(" ").toLowerCase();
      return (
        String(o._id).toLowerCase().includes(q) ||
        (o.user?.fullName || "").toLowerCase().includes(q) ||
        (o.user?.email || "").toLowerCase().includes(q) ||
        shopNames.includes(q)
      );
    });
  }, [ordersData, search, statusFilter, paymentFilter]);

  return (
    <div className="space-y-5">
      {/* Pipeline Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "all", label: "All Orders", count: counts.all },
          { id: "pending", label: "Pending", count: counts.pending },
          { id: "preparing", label: "Preparing", count: counts.preparing },
          { id: "out of delivery", label: "Out for Delivery", count: counts["out of delivery"] },
          { id: "delivered", label: "Delivered", count: counts.delivered },
        ].map((pill) => (
          <button
            key={pill.id}
            onClick={() => setStatusFilter(pill.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-2 ${
              statusFilter === pill.id
                ? "bg-orange-500 text-white border-orange-500 shadow-xs"
                : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
            }`}
          >
            <span>{pill.label}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                statusFilter === pill.id ? "bg-white/25 text-white" : "bg-gray-100 text-gray-600"
              }`}
            >
              {pill.count}
            </span>
          </button>
        ))}
      </div>

      {/* Search & Payment Filter */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <MdOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg" />
          <input
            type="text"
            placeholder="Search order ID, customer, or restaurant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-xs focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
          />
        </div>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-gray-600 outline-none"
        >
          <option value="all">All Payment Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Under Verification">Under Verification</option>
          <option value="Verified">Verified</option>
          <option value="Rejected">Rejected</option>
          <option value="Refunded">Refunded</option>
        </select>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 font-bold uppercase tracking-wider">
                <th className="py-3.5 px-5">Order</th>
                <th className="py-3.5 px-5">Customer</th>
                <th className="py-3.5 px-5">Kitchen(s)</th>
                <th className="py-3.5 px-5">Fulfillment</th>
                <th className="py-3.5 px-5">Amount</th>
                <th className="py-3.5 px-5">Payment</th>
                <th className="py-3.5 px-5 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-400">
                    No orders match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((o) => {
                  const primaryStatus = o.shopOrders?.[0]?.status || "pending";
                  return (
                    <tr key={o._id} className="border-b border-gray-100 hover:bg-gray-50/60 font-medium text-gray-700">
                      <td className="py-3.5 px-5">
                        <p className="font-mono font-bold text-gray-800">#{String(o._id).slice(-6).toUpperCase()}</p>
                        <p className="text-[10px] text-gray-400">{new Date(o.createdAt).toLocaleString()}</p>
                      </td>
                      <td className="py-3.5 px-5">
                        <p className="font-bold text-gray-800">{o.user?.fullName || "Anonymous"}</p>
                        <p className="text-[10px] text-gray-400">{o.user?.mobile || o.user?.email}</p>
                      </td>
                      <td className="py-3.5 px-5 max-w-[180px] truncate">
                        {(o.shopOrders || []).map((so) => so.shop?.name || "Shop").join(", ")}
                      </td>
                      <td className="py-3.5 px-5">
                        <span className={`px-2.5 py-0.5 text-[10px] font-bold uppercase rounded-full border ${orderStatusBadge(primaryStatus)}`}>
                          {primaryStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-5">
                        <p className="font-black text-gray-900">₹{o.totalAmount}</p>
                        <p className="text-[10px] uppercase text-gray-400">{o.paymentMethod}</p>
                      </td>
                      <td className="py-3.5 px-5">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
                            o.paymentStatus === "Verified"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : o.paymentStatus === "Under Verification"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : o.paymentStatus === "Pending"
                              ? "bg-gray-50 text-gray-600 border-gray-200"
                              : "bg-red-50 text-red-600 border-red-200"
                          }`}
                        >
                          {o.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        <button
                          onClick={() => onViewOrder(o)}
                          className="bg-orange-500 hover:bg-orange-600 text-white text-[10px] font-bold px-3.5 py-1.5 rounded-lg cursor-pointer transition"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default OrdersTab;
