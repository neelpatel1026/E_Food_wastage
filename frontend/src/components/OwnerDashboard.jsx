import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import Nav from "./Nav.jsx";
import { useDispatch, useSelector } from "react-redux";
import {
  FaBolt,
  FaBoxOpen,
  FaBrain,
  FaChartBar,
  FaCrown,
  FaHandsHelping,
  FaLifeRing,
  FaPen,
  FaPlus,
  FaReceipt,
  FaShieldAlt,
  FaStore,
  FaUtensils,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import OwnerItemCard from "./OwnerItemCard.jsx";
import OwnerOrderCard from "./OwnerOrderCard.jsx";
import QuickSurplusTab from "./owner/QuickSurplusTab.jsx";
import OwnerAnalyticsTab from "./owner/OwnerAnalyticsTab.jsx";
import DonationsTab from "./owner/DonationsTab.jsx";
import WastePredictionTab from "./owner/WastePredictionTab.jsx";
import SubscriptionTab from "./owner/SubscriptionTab.jsx";
import { serverUrl } from "../App.jsx";
import { setMyShopData } from "../redux/ownerSlice.js";

function OwnerDashboard() {
  const { myShopData } = useSelector((state) => state.owner);
  const { myOrders = [] } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [tab, setTab] = useState("inventory");
  const [invFilter, setInvFilter] = useState("all");
  const [now] = useState(() => Date.now());
  const [branches, setBranches] = useState([]);

  useEffect(() => {
    axios
      .get(`${serverUrl}/api/shop/my-branches`, { withCredentials: true })
      .then((res) => setBranches(res.data || []))
      .catch(() => {});
  }, [myShopData?._id]);

  const statusBadge = {
    approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
    pending: "bg-amber-50 text-amber-700 border-amber-200",
    rejected: "bg-red-50 text-red-600 border-red-200",
    disabled: "bg-gray-100 text-gray-600 border-gray-200",
  };

  const items = useMemo(() => myShopData?.items || [], [myShopData]);

  const metrics = useMemo(() => {
    let liveCount = 0;
    let alertCount = 0;
    items.forEach((it) => {
      const expMs = it.expiresAt ? new Date(it.expiresAt).getTime() : null;
      const cutoffMs = expMs ? expMs - Number(it.cutoffMinutesBeforeExpiry ?? 30) * 60000 : null;
      const blocked =
        it.safetyStatus === "flagged" ||
        it.safetyStatus === "auto_delisted" ||
        (cutoffMs && cutoffMs <= now) ||
        it.isAvailable === false;
      if (blocked || it.stock <= 0) alertCount += 1;
      else liveCount += 1;
    });

    const activeOrders = myOrders.filter((o) => {
      const st = o.shopOrders?.status;
      return st && !["delivered", "cancelled", "rejected"].includes(st);
    }).length;

    const totalRevenue = myOrders
      .filter((o) => !["cancelled", "rejected"].includes(o.shopOrders?.status))
      .reduce((sum, o) => sum + Number(o.shopOrders?.subtotal || 0), 0);

    return { liveCount, alertCount, activeOrders, totalRevenue };
  }, [items, myOrders, now]);

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      const expMs = it.expiresAt ? new Date(it.expiresAt).getTime() : null;
      const cutoffMs = expMs ? expMs - Number(it.cutoffMinutesBeforeExpiry ?? 30) * 60000 : null;
      const isDelisted =
        it.safetyStatus === "flagged" ||
        it.safetyStatus === "auto_delisted" ||
        (cutoffMs && cutoffMs <= now) ||
        it.isAvailable === false;
      if (invFilter === "live") return !isDelisted && it.stock > 0;
      if (invFilter === "alerts") return isDelisted || it.stock <= 3;
      if (invFilter === "out") return it.stock <= 0;
      return true;
    });
  }, [items, invFilter, now]);

  return (
    <div className="w-full min-h-screen flex flex-col items-center bg-[#FAFAFA] pb-16 px-4 sm:px-6">
      <Nav />

      {!myShopData && (
        <div className="flex justify-center items-center w-full mt-12">
          <div className="w-full max-w-md bg-white shadow-sm rounded-3xl p-8 sm:p-10 border border-gray-200 text-center">
            <div className="flex justify-center mb-5">
              <FaUtensils className="text-orange-500 w-14 h-14 sm:w-16 sm:h-16" />
            </div>
            <h2 className="text-2xl font-extrabold text-gray-900 mb-3">Set Up Your Owner Panel</h2>
            <p className="text-gray-500 mb-7 text-sm leading-relaxed">
              Register your restaurant or bakery with FSSAI details to upload safe surplus food, manage orders, and track sales.
            </p>
            <button
              type="button"
              className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 rounded-full font-bold shadow-sm transition cursor-pointer"
              onClick={() => navigate("/create-edit-shop")}
            >
              Get Started
            </button>
          </div>
        </div>
      )}

      {myShopData && (
        <div className="w-full max-w-5xl flex flex-col gap-6 mt-5">
          {/* Owner Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-gray-200 rounded-3xl p-5 sm:p-6 shadow-xs">
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={myShopData.image}
                alt={myShopData.name}
                className="w-16 h-16 rounded-2xl object-cover border border-gray-200 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider bg-slate-900 text-white px-2 py-0.5 rounded-md">
                    Owner Panel
                  </span>
                  <span
                    className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${
                      statusBadge[myShopData.status || "approved"]
                    }`}
                  >
                    {myShopData.status || "approved"}
                  </span>
                  {myShopData.fssaiNumber && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-mono">
                      <FaShieldAlt size={8} /> FSSAI: {myShopData.fssaiNumber}
                    </span>
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 truncate mt-1">
                  {myShopData.name}
                </h1>
                <p className="text-xs text-gray-500 truncate">
                  {myShopData.city}, {myShopData.state}
                  {myShopData.openingHours?.open
                    ? ` • Open ${myShopData.openingHours.open}–${myShopData.openingHours.close}`
                    : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {branches.length > 1 && (
                <select
                  value={myShopData._id}
                  onChange={(e) => {
                    const picked = branches.find((b) => b._id === e.target.value);
                    if (picked) dispatch(setMyShopData(picked));
                  }}
                  aria-label="Switch branch"
                  className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 outline-none cursor-pointer"
                >
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.branchLabel || b.name} ({b.city})
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => setTab("quick")}
                className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl shadow-xs transition cursor-pointer"
              >
                <FaBolt size={11} className="text-orange-400" /> Quick Surplus
              </button>
              <button
                type="button"
                onClick={() => navigate("/add-item")}
                className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition cursor-pointer"
              >
                <FaPlus size={11} /> Add Item
              </button>
              <button
                type="button"
                onClick={() => navigate("/support")}
                className="flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold px-3.5 py-2.5 rounded-xl transition cursor-pointer"
              >
                <FaLifeRing size={12} /> Help
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Live Listings</p>
              <p className="text-2xl font-black text-emerald-600 mt-1">{metrics.liveCount}</p>
            </div>
            <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Cutoff / Stock Alerts</p>
              <p className="text-2xl font-black text-amber-600 mt-1">{metrics.alertCount}</p>
            </div>
            <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Active Orders</p>
              <p className="text-2xl font-black text-orange-600 mt-1">{metrics.activeOrders}</p>
            </div>
            <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Revenue</p>
              <p className="text-2xl font-black text-gray-900 mt-1">₹{Math.round(metrics.totalRevenue)}</p>
            </div>
          </div>

          {/* Panel Tabs */}
          <div className="flex items-center gap-2 border-b border-gray-200 pb-2 overflow-x-auto">
            {[
              { id: "inventory", label: `Inventory (${items.length})`, icon: FaBoxOpen },
              { id: "quick", label: "Quick Surplus", icon: FaBolt },
              { id: "orders", label: `Orders (${myOrders.length})`, icon: FaReceipt },
              { id: "predictions", label: "AI Predict", icon: FaBrain },
              { id: "donations", label: "Donations", icon: FaHandsHelping },
              { id: "analytics", label: "Analytics", icon: FaChartBar },
              { id: "plans", label: "Plans & Fees", icon: FaCrown },
              { id: "shop", label: "Shop Profile", icon: FaStore },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    tab === t.id
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <Icon size={12} /> {t.label}
                </button>
              );
            })}
          </div>

          {/* INVENTORY TAB */}
          {tab === "inventory" && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "all", label: "All Items" },
                  { id: "live", label: "Safe & Live" },
                  { id: "alerts", label: "Low Stock / Cutoff" },
                  { id: "out", label: "Sold Out" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setInvFilter(f.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                      invFilter === f.id
                        ? "bg-orange-500 text-white border-orange-500"
                        : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredItems.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-3xl p-10 text-center space-y-4">
                  <p className="text-gray-500 text-sm font-medium">
                    {items.length === 0
                      ? "You haven't uploaded any surplus food items yet."
                      : "No items match this filter."}
                  </p>
                  {items.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setTab("quick")}
                      className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold px-6 py-3 rounded-xl cursor-pointer"
                    >
                      Try Quick Surplus Upload
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {filteredItems.map((item) => (
                    <OwnerItemCard key={item._id} data={item} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* QUICK SURPLUS UPLOAD TAB */}
          {tab === "quick" && (
            <QuickSurplusTab
              onPublished={(updatedShop) => {
                dispatch(setMyShopData(updatedShop));
                setTab("inventory");
              }}
            />
          )}

          {/* INCOMING ORDERS TAB */}
          {tab === "orders" && (
            <div className="space-y-4">
              {myOrders.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-3xl p-10 text-center">
                  <p className="text-gray-500 text-sm font-medium">
                    No customer orders yet. Once customers order your surplus food, they appear here live.
                  </p>
                </div>
              ) : (
                myOrders.map((order) => (
                  <OwnerOrderCard key={order._id} data={order} />
                ))
              )}
            </div>
          )}

          {/* AI WASTE PREDICTIONS TAB */}
          {tab === "predictions" && <WastePredictionTab shopId={myShopData._id} />}

          {/* NGO DONATIONS TAB */}
          {tab === "donations" && <DonationsTab shopId={myShopData._id} />}

          {/* BUSINESS ANALYTICS & AUTO REPORTS TAB */}
          {tab === "analytics" && <OwnerAnalyticsTab shopId={myShopData._id} />}

          {/* SUBSCRIPTION PLANS & COMMISSION SPLIT TAB */}
          {tab === "plans" && <SubscriptionTab shop={myShopData} />}

          {/* SHOP PROFILE TAB */}
          {tab === "shop" && (
            <div className="relative w-full bg-white border border-gray-200 shadow-xs rounded-3xl overflow-hidden">
              <button
                type="button"
                className="absolute top-4 right-4 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-full flex items-center gap-1.5 text-xs font-bold cursor-pointer shadow-md transition z-10"
                onClick={() => navigate("/create-edit-shop")}
              >
                <FaPen size={11} /> Edit Shop
              </button>
              <img
                src={myShopData.image}
                alt={myShopData.name}
                className="w-full h-52 sm:h-64 object-cover"
              />
              <div className="p-6 space-y-2 text-sm text-gray-600">
                <h2 className="text-2xl font-extrabold text-gray-900">{myShopData.name}</h2>
                {myShopData.description && <p className="text-gray-500">{myShopData.description}</p>}
                <p className="font-semibold">{myShopData.address}, {myShopData.city}, {myShopData.state}</p>
                {myShopData.phone && <p>Phone: <span className="font-semibold text-gray-800">{myShopData.phone}</span></p>}
                {myShopData.fssaiNumber && (
                  <p>FSSAI License: <span className="font-mono font-bold text-emerald-700">{myShopData.fssaiNumber}</span></p>
                )}
                <p>
                  Hours:{" "}
                  <span className="font-semibold text-gray-800">
                    {myShopData.openingHours?.open || "09:00"} – {myShopData.openingHours?.close || "22:00"}
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default OwnerDashboard;
