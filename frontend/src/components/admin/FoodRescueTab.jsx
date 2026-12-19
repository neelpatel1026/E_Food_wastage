import React, { useEffect, useState } from "react";
import { MdCheckCircle, MdDelete, MdFlag, MdOutlineSearch, MdEco } from "react-icons/md";
import { getStorageMeta } from "../../utils/foodSafety";

function FoodRescueTab({ itemsData, onDeleteItem, onSafetyAction }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const getExpiryInfo = (item) => {
    if (!item.expiresAt) return { label: "No Expiry", state: "fresh" };
    const dist = new Date(item.expiresAt).getTime() - now;
    if (dist <= 0) return { label: "Expired", state: "expired" };
    const cutoffMins = Number(item.cutoffMinutesBeforeExpiry ?? item.cutoffMinutes ?? 30);
    if (dist <= cutoffMins * 60000 || item.safetyStatus === "auto_delisted") {
      return { label: `Cutoff (${cutoffMins}m)`, state: "cutoff" };
    }
    const hours = Math.floor(dist / (1000 * 60 * 60));
    const minutes = Math.floor((dist % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((dist % (1000 * 60)) / 1000);
    if (hours >= 24) {
      const days = Math.floor(hours / 24);
      return { label: `${days}d ${hours % 24}h left`, state: "ok" };
    }
    return {
      label: `${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`,
      state: "expiring",
    };
  };

  const filtered = itemsData.filter((item) => {
    const info = getExpiryInfo(item);
    if (filter === "expired" && info.state !== "expired") return false;
    if (filter === "cutoff" && info.state !== "cutoff") return false;
    if (filter === "flagged" && item.safetyStatus !== "flagged") return false;
    if (filter === "expiring" && info.state !== "expiring") return false;
    if (filter === "discounted" && !(item.discount > 0)) return false;
    if (filter === "out_of_stock" && item.stock > 0) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (item.name || "").toLowerCase().includes(q) ||
      (item.category || "").toLowerCase().includes(q) ||
      (item.shop?.name || "").toLowerCase().includes(q)
    );
  });

  const expiredCount = itemsData.filter((i) => getExpiryInfo(i).state === "expired").length;
  const cutoffCount = itemsData.filter((i) => getExpiryInfo(i).state === "cutoff").length;
  const flaggedCount = itemsData.filter((i) => i.safetyStatus === "flagged").length;
  const expiringCount = itemsData.filter((i) => getExpiryInfo(i).state === "expiring").length;
  const discountedCount = itemsData.filter((i) => i.discount > 0).length;

  return (
    <div className="space-y-5">
      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "all", label: "All Items", count: itemsData.length },
          { id: "expiring", label: "Expiring < 24h", count: expiringCount },
          { id: "cutoff", label: "Auto-Delisted (Cutoff)", count: cutoffCount },
          { id: "expired", label: "Expired (Remove)", count: expiredCount },
          { id: "flagged", label: "Flagged Unsafe", count: flaggedCount },
          { id: "discounted", label: "Discounted Deals", count: discountedCount },
          { id: "out_of_stock", label: "Out of Stock", count: itemsData.filter((i) => i.stock <= 0).length },
        ].map((p) => (
          <button
            key={p.id}
            onClick={() => setFilter(p.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-2 ${
              filter === p.id
                ? "bg-orange-500 text-white border-orange-500"
                : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
            }`}
          >
            <span>{p.label}</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${filter === p.id ? "bg-white/25" : "bg-gray-100"}`}>
              {p.count}
            </span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <MdOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg" />
          <input
            type="text"
            placeholder="Search food item, category, or restaurant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-xs focus:outline-none focus:border-orange-500"
          />
        </div>
        <span className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-emerald-600">
          <MdEco className="text-base" /> Live Safety & Cutoff Radar
        </span>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 font-bold uppercase tracking-wider">
                <th className="py-3.5 px-5">Food Item</th>
                <th className="py-3.5 px-5">Restaurant</th>
                <th className="py-3.5 px-5">Price / Discount</th>
                <th className="py-3.5 px-5">Storage & Safety</th>
                <th className="py-3.5 px-5">Stock</th>
                <th className="py-3.5 px-5">Use-By / Cutoff</th>
                <th className="py-3.5 px-5 text-center">Moderation</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-400">
                    No food items match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const exp = getExpiryInfo(item);
                  const storageMeta = getStorageMeta(item.storageType);
                  const discountedPrice = Math.round((item.price || 0) * (1 - (item.discount || 0) / 100));
                  const isFlagged = item.safetyStatus === "flagged";
                  return (
                    <tr key={item._id} className="border-b border-gray-100 hover:bg-gray-50/50 font-medium text-gray-700">
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-3">
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-10 h-10 rounded-xl object-cover border border-gray-200 shrink-0"
                          />
                          <div>
                            <p className="font-bold text-gray-900">{item.name}</p>
                            <p className="text-[10px] text-gray-400 uppercase">{item.category} • {item.foodType}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-5">
                        <p className="font-bold text-gray-800">{item.shop?.name || "Unlinked"}</p>
                        <p className="text-[10px] text-gray-400">{item.shop?.city || ""}</p>
                      </td>
                      <td className="py-3 px-5">
                        <span className="font-black text-gray-900">₹{discountedPrice}</span>
                        {item.discount > 0 && (
                          <span className="ml-1.5 text-[10px] font-bold bg-red-50 text-red-600 px-1.5 py-0.5 rounded">
                            -{item.discount}%
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-5">
                        <div className="flex flex-col gap-1 items-start">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase border ${storageMeta.badgeClass}`}>
                            {storageMeta.label}
                          </span>
                          <span
                            className={`text-[9px] font-extrabold uppercase ${
                              isFlagged
                                ? "text-red-600"
                                : item.safetyStatus === "verified"
                                ? "text-emerald-600"
                                : "text-amber-600"
                            }`}
                          >
                            {item.safetyStatus === "verified"
                              ? "Safety Verified"
                              : item.safetyStatus === "flagged"
                              ? "Flagged Unsafe"
                              : item.safetyStatus === "auto_delisted"
                              ? "Auto-Delisted"
                              : "Pending Check"}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-5">
                        <span
                          className={`font-bold ${
                            item.stock <= 0 ? "text-red-600" : item.stock <= 5 ? "text-amber-600" : "text-gray-700"
                          }`}
                        >
                          {item.stock} units
                        </span>
                      </td>
                      <td className="py-3 px-5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold border font-mono ${
                            exp.state === "expired"
                              ? "bg-red-50 text-red-600 border-red-200"
                              : exp.state === "cutoff"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : exp.state === "expiring"
                              ? "bg-orange-50 text-orange-600 border-orange-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {exp.label}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {onSafetyAction && (
                            <button
                              onClick={() => onSafetyAction(item._id, isFlagged ? "verify" : "flag")}
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1.5 rounded-lg border transition cursor-pointer ${
                                isFlagged
                                  ? "bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border-emerald-200"
                                  : "bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border-amber-200"
                              }`}
                            >
                              {isFlagged ? <MdCheckCircle size={13} /> : <MdFlag size={13} />}
                              {isFlagged ? "Restore" : "Flag"}
                            </button>
                          )}
                          <button
                            onClick={() => onDeleteItem(item._id)}
                            className="inline-flex items-center gap-1 bg-red-50 hover:bg-red-500 text-red-600 hover:text-white border border-red-200 text-[10px] font-bold px-2.5 py-1.5 rounded-lg transition cursor-pointer"
                          >
                            <MdDelete size={14} /> Remove
                          </button>
                        </div>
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

export default FoodRescueTab;
