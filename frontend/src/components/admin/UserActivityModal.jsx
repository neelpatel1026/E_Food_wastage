import React, { useEffect, useState } from "react";
import axios from "axios";
import { serverUrl } from "../../App.jsx";
import { ClipLoader } from "react-spinners";
import { MdClose, MdPhone, MdEmail, MdLocationOn, MdCalendarToday } from "react-icons/md";

const statusBadgeClass = (status) => {
  switch (status) {
    case "success":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "failed":
      return "bg-red-50 text-red-600 border-red-200";
    case "warning":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "info":
      return "bg-blue-50 text-blue-700 border-blue-200";
    default:
      return "bg-gray-50 text-gray-600 border-gray-200";
  }
};

function UserActivityModal({ userId, onClose }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [details, setDetails] = useState(null);
  const [tab, setTab] = useState("activity");

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const load = async () => {
      try {
        const res = await axios.get(`${serverUrl}/api/admin/users/${userId}/details`, {
          withCredentials: true,
        });
        if (active) {
          setDetails(res.data);
          setError("");
        }
      } catch (err) {
        if (active) setError(err?.response?.data?.message || "Failed to load account details.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [userId]);

  if (!userId) return null;

  const user = details?.user;
  const summary = details?.summary || {};
  const role = user?.role;
  const coords = user?.location?.coordinates;
  const hasGps = coords && coords.length === 2 && (coords[0] !== 0 || coords[1] !== 0);

  return (
    <div className="fixed inset-0 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 z-[70]">
      <div className="bg-white border border-gray-200 rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-gray-200 bg-slate-900 text-white shrink-0">
          {loading ? (
            <p className="text-sm font-bold">Loading account profile...</p>
          ) : user ? (
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-orange-500 text-white font-black text-xl flex items-center justify-center shrink-0">
                {user.fullName?.slice(0, 1).toUpperCase() || "?"}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base sm:text-lg font-extrabold truncate">{user.fullName}</h3>
                  <span className="text-[10px] font-black uppercase bg-orange-500/20 text-orange-300 border border-orange-500/30 px-2 py-0.5 rounded-full">
                    {user.role}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      user.isOnline ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    {user.isOnline ? "Online" : "Offline"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300 mt-1">
                  <span className="flex items-center gap-1"><MdEmail /> {user.email}</span>
                  <span className="flex items-center gap-1"><MdPhone /> {user.mobile}</span>
                  <span className="flex items-center gap-1">
                    <MdCalendarToday /> Joined {new Date(user.createdAt).toLocaleDateString("en-GB")}
                  </span>
                  {hasGps && (
                    <span className="flex items-center gap-1 font-mono">
                      <MdLocationOn /> {coords[1].toFixed(3)}, {coords[0].toFixed(3)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm font-bold text-red-300">Account not found</p>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer shrink-0"
          >
            <MdClose size={22} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {loading ? (
            <div className="py-16 flex justify-center">
              <ClipLoader size={36} color="#F97316" />
            </div>
          ) : error ? (
            <div className="bg-red-50 border border-red-200 text-red-600 rounded-2xl p-4 text-xs font-bold">
              {error}
            </div>
          ) : (
            <>
              {/* Role-Specific Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {role === "owner" ? (
                  <>
                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5">
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Menu Items</p>
                      <p className="text-xl font-black text-gray-900 mt-0.5">{summary.shopItemCount}</p>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5">
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Shop Orders</p>
                      <p className="text-xl font-black text-orange-600 mt-0.5">{summary.ownerOrderCount}</p>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5 col-span-2 sm:col-span-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Shop Revenue</p>
                      <p className="text-xl font-black text-emerald-600 mt-0.5">₹{summary.ownerRevenue}</p>
                    </div>
                  </>
                ) : role === "deliveryBoy" ? (
                  <>
                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5">
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Active Deliveries</p>
                      <p className="text-xl font-black text-orange-600 mt-0.5">{summary.activeDeliveries}</p>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5">
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Completed</p>
                      <p className="text-xl font-black text-teal-600 mt-0.5">{summary.completedDeliveries}</p>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5 col-span-2 sm:col-span-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Est. Earnings</p>
                      <p className="text-xl font-black text-emerald-600 mt-0.5">₹{summary.estimatedEarnings}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5">
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Orders Placed</p>
                      <p className="text-xl font-black text-gray-900 mt-0.5">{summary.customerOrderCount}</p>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5">
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Total Spent</p>
                      <p className="text-xl font-black text-orange-600 mt-0.5">₹{summary.totalSpent}</p>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5 col-span-2 sm:col-span-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Activities Logged</p>
                      <p className="text-xl font-black text-blue-600 mt-0.5">{details?.activities?.length || 0}</p>
                    </div>
                  </>
                )}
              </div>

              {/* Inner Tabs */}
              <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
                {[
                  { id: "activity", label: `Activity Timeline (${details?.activities?.length || 0})` },
                  ...(role === "user" ? [{ id: "orders", label: `Orders (${details?.customerOrders?.length || 0})` }] : []),
                  ...(role === "owner" ? [{ id: "ownerOrders", label: `Kitchen Orders (${details?.ownerOrders?.length || 0})` }] : []),
                  ...(role === "owner" && details?.shop ? [{ id: "shop", label: `Shop & Menu (${details.shop.items?.length || 0})` }] : []),
                  ...(role === "deliveryBoy" ? [{ id: "deliveries", label: `Deliveries (${details?.deliveries?.length || 0})` }] : []),
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      tab === t.id ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Activity Timeline */}
              {tab === "activity" && (
                <div className="space-y-3">
                  {!details?.activities?.length ? (
                    <p className="text-xs text-gray-400 text-center py-6">No logged activities for this account yet.</p>
                  ) : (
                    details.activities.map((act) => (
                      <div key={act._id} className="border border-gray-200 rounded-2xl p-3.5 text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-extrabold text-gray-900">{act.action}</span>
                          <span className="text-[10px] text-gray-400 font-semibold">
                            {new Date(act.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-gray-600 font-medium">{act.description}</p>
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px]">
                          <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-bold uppercase">
                            {act.activityType}
                          </span>
                          <span className={`border px-2 py-0.5 rounded-full font-bold uppercase ${statusBadgeClass(act.status)}`}>
                            {act.status}
                          </span>
                          {act.ipAddress && <span className="text-gray-400 font-mono">IP: {act.ipAddress}</span>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Customer Orders */}
              {tab === "orders" && (
                <div className="space-y-2.5">
                  {!details?.customerOrders?.length ? (
                    <p className="text-xs text-gray-400 text-center py-6">No orders placed yet.</p>
                  ) : (
                    details.customerOrders.map((o) => (
                      <div key={o._id} className="border border-gray-200 rounded-2xl p-3.5 text-xs flex flex-wrap justify-between items-center gap-2">
                        <div>
                          <p className="font-mono font-bold text-gray-900">#{String(o._id).slice(-6).toUpperCase()}</p>
                          <p className="text-[11px] text-gray-500">
                            {(o.shopOrders || []).map((so) => so.shop?.name).filter(Boolean).join(", ")} • {new Date(o.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-orange-600">₹{o.totalAmount}</p>
                          <p className="text-[10px] font-bold uppercase text-gray-500">{o.paymentMethod} • {o.paymentStatus}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Owner Kitchen Orders */}
              {tab === "ownerOrders" && (
                <div className="space-y-2.5">
                  {!details?.ownerOrders?.length ? (
                    <p className="text-xs text-gray-400 text-center py-6">No kitchen orders yet.</p>
                  ) : (
                    details.ownerOrders.map((o, idx) => (
                      <div key={idx} className="border border-gray-200 rounded-2xl p-3.5 text-xs flex flex-wrap justify-between items-center gap-2">
                        <div>
                          <p className="font-bold text-gray-900">
                            #{String(o.orderId).slice(-6).toUpperCase()} — {o.customerName}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {o.itemCount} items • {o.riderName ? `Rider: ${o.riderName}` : "No rider yet"} • {new Date(o.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-emerald-600">₹{o.subtotal}</p>
                          <p className="text-[10px] font-bold uppercase text-orange-600">{o.status}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Owner Shop & Menu */}
              {tab === "shop" && details?.shop && (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 bg-gray-50 border border-gray-200 rounded-2xl p-3.5">
                    <img src={details.shop.image} alt={details.shop.name} className="w-16 h-16 rounded-xl object-cover border border-gray-200" />
                    <div className="text-xs">
                      <p className="font-extrabold text-gray-900 text-sm">{details.shop.name}</p>
                      <p className="text-gray-500">{details.shop.address}, {details.shop.city}</p>
                      <span className="inline-block mt-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-200">
                        {details.shop.status}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(details.shop.items || []).map((item) => (
                      <div key={item._id} className="flex items-center gap-3 border border-gray-200 rounded-xl p-2.5 text-xs">
                        <img src={item.image} alt={item.name} className="w-11 h-11 rounded-lg object-cover shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-gray-900 truncate">{item.name}</p>
                          <p className="text-[10px] text-gray-500">₹{item.price} • Stock: {item.stock} • -{item.discount || 0}%</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Delivery Partner History */}
              {tab === "deliveries" && (
                <div className="space-y-2.5">
                  {!details?.deliveries?.length ? (
                    <p className="text-xs text-gray-400 text-center py-6">No delivery assignments yet.</p>
                  ) : (
                    details.deliveries.map((d, idx) => (
                      <div key={idx} className="border border-gray-200 rounded-2xl p-3.5 text-xs flex flex-wrap justify-between items-center gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-gray-900">
                            #{String(d.orderId).slice(-6).toUpperCase()} — {d.shopName}
                          </p>
                          <p className="text-[11px] text-gray-500 truncate">
                            To: {d.customerName} ({d.address})
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-black text-emerald-600">₹{d.subtotal}</p>
                          <p className="text-[10px] font-bold uppercase text-orange-600">{d.status}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default UserActivityModal;
