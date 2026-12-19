import React, { useEffect, useState } from "react";
import axios from "axios";
import { FaHandsHelping, FaPlus } from "react-icons/fa";
import { serverUrl } from "../../App.jsx";

function DonationsTab({ shopId }) {
  const [donations, setDonations] = useState([]);
  const [ngos, setNgos] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [form, setForm] = useState({
    itemName: "",
    category: "Meals",
    quantity: 10,
    foodType: "veg",
    storageType: "ambient",
    expiryHours: 3,
    safetyConfirmed: false,
    notes: "",
  });

  const loadData = async () => {
    try {
      const [donRes, ngoRes] = await Promise.all([
        axios.get(`${serverUrl}/api/donation/my`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/donation/ngos`, { withCredentials: true }),
      ]);
      setDonations(donRes.data || []);
      setNgos(ngoRes.data || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg({ type: "", text: "" });
    setSaving(true);
    try {
      await axios.post(
        `${serverUrl}/api/donation/create`,
        { ...form, shopId },
        { withCredentials: true }
      );
      setMsg({ type: "success", text: "Surplus food listed for verified NGO donation!" });
      setForm({
        itemName: "",
        category: "Meals",
        quantity: 10,
        foodType: "veg",
        storageType: "ambient",
        expiryHours: 3,
        safetyConfirmed: false,
        notes: "",
      });
      await loadData();
    } catch (err) {
      setMsg({ type: "error", text: err?.response?.data?.message || "Failed to list donation." });
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPickedUp = async (id) => {
    try {
      await axios.patch(
        `${serverUrl}/api/donation/${id}/status`,
        { status: "picked_up" },
        { withCredentials: true }
      );
      await loadData();
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update donation status.");
    }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <FaHandsHelping size={16} />
          </span>
          <div>
            <h3 className="text-base font-extrabold text-gray-900">Donate Safe Surplus Food to Verified NGOs</h3>
            <p className="text-xs text-gray-500">
              {ngos.length} verified NGO partner(s) available • only fresh, safe surplus food within its use-by deadline
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <input
            required
            type="text"
            placeholder="Food item (e.g. Veg Biryani Trays)"
            value={form.itemName}
            onChange={(e) => setForm({ ...form, itemName: e.target.value })}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-emerald-500"
          />
          <input
            required
            type="number"
            min="1"
            placeholder="Quantity (meals)"
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-emerald-500"
          />
          <input
            required
            type="number"
            min="1"
            max="48"
            step="0.5"
            placeholder="Safe Hours Left"
            value={form.expiryHours}
            onChange={(e) => setForm({ ...form, expiryHours: Number(e.target.value) })}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-emerald-500"
          />
          <select
            value={form.foodType}
            onChange={(e) => setForm({ ...form, foodType: e.target.value })}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 bg-white outline-none"
          >
            <option value="veg">Veg</option>
            <option value="non veg">Non-Veg</option>
          </select>
          <select
            value={form.storageType}
            onChange={(e) => setForm({ ...form, storageType: e.target.value })}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 bg-white outline-none"
          >
            <option value="ambient">Room Temp</option>
            <option value="refrigerated">Refrigerated</option>
            <option value="hot_held">Hot-Held</option>
            <option value="frozen">Frozen</option>
          </select>
          <input
            type="text"
            placeholder="Pickup notes (optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-emerald-500"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.safetyConfirmed}
            onChange={(e) => setForm({ ...form, safetyConfirmed: e.target.checked })}
            className="w-4 h-4 accent-emerald-600"
          />
          I confirm this food is freshly prepared, hygienically sealed, properly stored, and safe for consumption before expiry.
        </label>

        {msg.text && (
          <p className={`text-xs font-bold ${msg.type === "error" ? "text-red-600" : "text-emerald-600"}`}>
            {msg.text}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer"
        >
          <FaPlus size={11} /> {saving ? "Listing..." : "List for NGO Donation"}
        </button>
      </form>

      <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-3">
        <h3 className="text-sm font-extrabold text-gray-900">Your Donation History ({donations.length})</h3>
        {donations.length === 0 ? (
          <p className="text-xs text-gray-400 py-6 text-center">No donations listed yet.</p>
        ) : (
          <div className="space-y-2.5">
            {donations.map((d) => (
              <div key={d._id} className="flex flex-wrap items-center justify-between gap-3 bg-gray-50 border border-gray-200 rounded-2xl p-4 text-xs">
                <div>
                  <p className="font-bold text-gray-900">{d.quantity}× {d.itemName} (~{d.estimatedWeightKg} kg)</p>
                  <p className="text-[11px] text-gray-500">
                    {d.foodType} • {d.storageType} • Use by {new Date(d.expiresAt).toLocaleString()}
                  </p>
                  {d.claimedByNgo && (
                    <p className="text-[11px] font-bold text-emerald-700 mt-0.5">
                      Claimed by: {d.claimedByNgo.name} ({d.claimedByNgo.phone})
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-white border border-gray-200 text-gray-700">
                    {d.status.replace("_", " ")}
                  </span>
                  {(d.status === "available" || d.status === "claimed") && (
                    <button
                      type="button"
                      onClick={() => handleMarkPickedUp(d._id)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      Mark Picked Up
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default DonationsTab;
