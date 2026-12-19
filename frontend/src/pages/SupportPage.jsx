import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import axios from "axios";
import { IoIosArrowRoundBack } from "react-icons/io";
import { FaLifeRing } from "react-icons/fa";
import { serverUrl } from "../App";

const CATEGORIES = [
  "Expired / Unsafe Food",
  "Food Quality",
  "Late Delivery",
  "Missing Item",
  "Payment Issue",
  "Account / App Issue",
  "Other",
];

const STATUS_STYLE = {
  open: "bg-red-50 text-red-600 border-red-200",
  in_progress: "bg-amber-50 text-amber-700 border-amber-200",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-gray-100 text-gray-600 border-gray-200",
};

function SupportPage() {
  const navigate = useNavigate();
  const { userData, myOrders = [] } = useSelector((state) => state.user);

  const [tickets, setTickets] = useState([]);
  const [category, setCategory] = useState("Expired / Unsafe Food");
  const [orderId, setOrderId] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadTickets = async () => {
    try {
      const res = await axios.get(`${serverUrl}/api/complaint/my-complaints`, {
        withCredentials: true,
      });
      setTickets(res.data || []);
    } catch (error) {
      console.error("Failed to fetch tickets:", error);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      setFeedback({ type: "error", text: "Please fill in both subject and details." });
      return;
    }
    setSubmitting(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await axios.post(
        `${serverUrl}/api/complaint`,
        {
          category,
          subject: subject.trim(),
          description: description.trim(),
          orderId: orderId || undefined,
        },
        { withCredentials: true }
      );
      setTickets((prev) => [res.data, ...prev]);
      setSubject("");
      setDescription("");
      setOrderId("");
      setFeedback({
        type: "success",
        text: `Ticket ${res.data.ticketNumber} submitted. Our Admin team will review it shortly.`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error?.response?.data?.message || "Failed to submit complaint.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const backPath =
    userData?.role === "owner"
      ? "/owner"
      : userData?.role === "deliveryBoy"
      ? "/delivery"
      : userData?.role === "superAdmin"
      ? "/admin"
      : "/";

  return (
    <div className="min-h-screen w-full bg-[#FAFAFA] px-4 sm:px-6 py-6 sm:py-10 flex flex-col items-center">
      <div className="w-full max-w-3xl space-y-6">
        <button
          type="button"
          onClick={() => navigate(backPath)}
          className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-gray-200 shadow-xs text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
        >
          <IoIosArrowRoundBack size={22} className="text-orange-500" />
          Back to Panel
        </button>

        <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-orange-50 border border-orange-100 rounded-2xl text-orange-500">
              <FaLifeRing size={22} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">Help & Complaints</h1>
              <p className="text-xs text-gray-500">
                Report expired/unsafe food, delivery delays, payment issues, or request admin support.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">Issue Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-orange-500"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">Related Order (optional)</label>
                <select
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-orange-500"
                >
                  <option value="">No specific order</option>
                  {myOrders.map((o) => (
                    <option key={o._id} value={o._id}>
                      {o.orderNumber || `#${String(o._id).slice(-6).toUpperCase()}`} — ₹{o.totalAmount ?? o.shopOrders?.subtotal ?? 0}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">Subject *</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of the issue"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">Details *</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what happened so our Admin team can resolve it fast..."
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-orange-500 resize-none"
              />
            </div>

            {feedback.text && (
              <p
                className={`text-xs font-bold px-3 py-2 rounded-xl border ${
                  feedback.type === "error"
                    ? "bg-red-50 text-red-600 border-red-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}
              >
                {feedback.text}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider px-6 py-3 rounded-xl cursor-pointer"
            >
              {submitting ? "Submitting..." : "Submit Ticket"}
            </button>
          </form>
        </div>

        {/* My Submitted Tickets */}
        <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-xs space-y-4">
          <h2 className="text-base font-extrabold text-gray-900">Your Tickets ({tickets.length})</h2>
          {tickets.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">No support tickets submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <div key={t._id} className="border border-gray-200 rounded-2xl p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-orange-600">{t.ticketNumber}</span>
                      <span className="text-[10px] font-bold text-gray-400 uppercase">{t.category}</span>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_STYLE[t.status] || STATUS_STYLE.open}`}>
                      {t.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold text-gray-900">{t.subject}</p>
                  <p className="text-xs text-gray-600">{t.description}</p>
                  {t.adminResponse && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-800">
                      <span className="font-extrabold uppercase text-[10px] block mb-0.5">Admin Response</span>
                      {t.adminResponse}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default SupportPage;
