import React, { useState } from "react";
import { MdOutlineSearch, MdTwoWheeler } from "react-icons/md";

function FleetTab({ deliveryBoysData, onSuspendToggle, onInspectUser, onApproveRider }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const onlineFree = deliveryBoysData.filter((d) => d.isOnline && !d.isBusy).length;
  const busyCount = deliveryBoysData.filter((d) => d.isBusy).length;
  const offlineCount = deliveryBoysData.filter((d) => !d.isOnline && !d.isBusy).length;

  const filtered = deliveryBoysData.filter((d) => {
    if (statusFilter === "online" && !(d.isOnline && !d.isBusy)) return false;
    if (statusFilter === "busy" && !d.isBusy) return false;
    if (statusFilter === "offline" && (d.isOnline || d.isBusy)) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (d.fullName || "").toLowerCase().includes(q) ||
      (d.email || "").toLowerCase().includes(q) ||
      (d.mobile || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Fleet Counters */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Partners", value: deliveryBoysData.length, color: "text-gray-900", id: "all" },
          { label: "Online & Available", value: onlineFree, color: "text-emerald-600", id: "online" },
          { label: "On Delivery (Busy)", value: busyCount, color: "text-orange-600", id: "busy" },
          { label: "Offline", value: offlineCount, color: "text-gray-500", id: "offline" },
        ].map((c) => (
          <button
            key={c.id}
            onClick={() => setStatusFilter(c.id)}
            className={`bg-white border rounded-2xl p-4 text-left transition cursor-pointer ${
              statusFilter === c.id ? "border-orange-500 ring-2 ring-orange-100" : "border-gray-200 hover:bg-gray-50"
            }`}
          >
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{c.label}</p>
            <p className={`text-2xl font-black mt-1 ${c.color}`}>{c.value}</p>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
        <div className="relative max-w-md">
          <MdOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg" />
          <input
            type="text"
            placeholder="Search delivery partner by name, phone, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-xs focus:outline-none focus:border-orange-500"
          />
        </div>
      </div>

      {/* Rider Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center text-xs text-gray-400">
          No delivery partners match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((d) => {
            const dp = d.deliveryProfile || {};
            return (
              <div
                key={d._id}
                className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-4 hover:shadow-md transition"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 bg-slate-800 text-white font-black rounded-full flex items-center justify-center text-base shrink-0">
                      {d.fullName?.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-gray-900 truncate">{d.fullName}</h4>
                      <p className="text-[11px] text-gray-400 truncate">{d.email}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 border ${
                      d.isBusy
                        ? "bg-orange-50 text-orange-600 border-orange-200"
                        : d.isOnline
                        ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                        : "bg-gray-100 text-gray-500 border-gray-200"
                    }`}
                  >
                    {d.isBusy ? "On Delivery" : d.isOnline ? "Online" : "Offline"}
                  </span>
                </div>

                {/* Vehicle & Verification Badge */}
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                  <span className={`px-2 py-0.5 rounded-full border uppercase ${
                    dp.adminApproved
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : dp.documentStatus === "rejected"
                      ? "bg-red-50 text-red-600 border-red-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}>
                    {dp.adminApproved ? "Approved" : dp.documentStatus === "rejected" ? "Docs Rejected" : "Pending Approval"}
                  </span>
                  {dp.vehicleNumber && (
                    <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-mono">
                      {dp.vehicleNumber}
                    </span>
                  )}
                </div>

                {d.activeDelivery && (
                  <div className="bg-orange-50/70 border border-orange-200 rounded-xl px-3 py-2 text-[11px] text-orange-800 font-semibold flex items-center gap-2">
                    <MdTwoWheeler className="text-base shrink-0" />
                    <span className="truncate">
                      Active: {d.activeDelivery.shopName} (#{String(d.activeDelivery.orderId).slice(-6).toUpperCase()})
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 text-xs border-t border-gray-100 pt-3">
                  <div>
                    <p className="text-[10px] text-gray-400 uppercase font-bold">Mobile</p>
                    <p className="font-bold text-gray-800 mt-0.5">{d.mobile}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-gray-400 uppercase font-bold">Today</p>
                    <p className="font-black text-teal-600 mt-0.5">{d.todayDeliveries || 0}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-gray-400 uppercase font-bold">Total</p>
                    <p className="font-black text-orange-500 mt-0.5">{d.completedDeliveries || 0}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                  <div className="flex items-center gap-1.5">
                    {onApproveRider && !dp.adminApproved && (
                      <button
                        onClick={() => onApproveRider(d._id, "approve")}
                        className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                      >
                        Approve
                      </button>
                    )}
                    {onApproveRider && dp.documentStatus !== "rejected" && (
                      <button
                        onClick={() => onApproveRider(d._id, "reject")}
                        className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer"
                      >
                        Reject Docs
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onInspectUser?.(d._id)}
                      className="text-[10px] font-bold px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                    >
                      Details
                    </button>
                    <button
                      onClick={() => onSuspendToggle(d)}
                      className={`text-[10px] font-bold px-3 py-1 rounded-lg border cursor-pointer ${
                        d.status === "suspended"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : "bg-red-50 border-red-200 text-red-600"
                      }`}
                    >
                      {d.status === "suspended" ? "Activate" : "Suspend"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default FleetTab;
