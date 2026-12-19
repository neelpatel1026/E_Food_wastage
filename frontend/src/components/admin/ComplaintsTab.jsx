import React, { useState } from "react";
import { MdClose, MdSupportAgent } from "react-icons/md";

const STATUS_STYLE = {
  open: "bg-red-50 text-red-600 border-red-200",
  in_progress: "bg-amber-50 text-amber-700 border-amber-200",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-gray-100 text-gray-600 border-gray-200",
};

const PRIORITY_STYLE = {
  critical: "bg-red-600 text-white",
  high: "bg-orange-100 text-orange-700 border border-orange-200",
  medium: "bg-blue-50 text-blue-700 border border-blue-200",
  low: "bg-gray-100 text-gray-600 border border-gray-200",
};

function ComplaintsTab({ complaintsData, onUpdateComplaint, onSuspendShop }) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [responseText, setResponseText] = useState("");
  const [saving, setSaving] = useState(false);

  const filtered = complaintsData.filter((c) => {
    if (statusFilter === "all") return true;
    return c.status === statusFilter;
  });

  const openTicket = (c) => {
    setSelected(c);
    setResponseText(c.adminResponse || "");
  };

  const handleSave = async (nextStatus) => {
    if (!selected) return;
    setSaving(true);
    try {
      await onUpdateComplaint(selected._id, {
        status: nextStatus || selected.status,
        adminResponse: responseText,
      });
      setSelected(null);
    } finally {
      setSaving(false);
    }
  };

  const linkedShop = selected?.order?.shopOrders?.[0]?.shop || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          { id: "all", label: "All Tickets", count: complaintsData.length },
          { id: "open", label: "Open", count: complaintsData.filter((c) => c.status === "open").length },
          { id: "in_progress", label: "In Progress", count: complaintsData.filter((c) => c.status === "in_progress").length },
          { id: "resolved", label: "Resolved", count: complaintsData.filter((c) => c.status === "resolved").length },
          { id: "closed", label: "Closed", count: complaintsData.filter((c) => c.status === "closed").length },
        ].map((p) => (
          <button
            key={p.id}
            onClick={() => setStatusFilter(p.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-2 ${
              statusFilter === p.id
                ? "bg-orange-500 text-white border-orange-500"
                : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
            }`}
          >
            <span>{p.label}</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${statusFilter === p.id ? "bg-white/25" : "bg-gray-100"}`}>
              {p.count}
            </span>
          </button>
        ))}
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-gray-900">Complaints & Food-Safety Reports</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Handle disputes from customers, owners, and delivery partners. Expired/unsafe food reports can immediately suspend the business.
            </p>
          </div>
          <MdSupportAgent className="text-2xl text-orange-500 shrink-0" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 font-bold uppercase tracking-wider">
                <th className="py-3.5 px-5">Ticket</th>
                <th className="py-3.5 px-5">Reported By</th>
                <th className="py-3.5 px-5">Category / Subject</th>
                <th className="py-3.5 px-5">Priority</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-400">
                    No complaints match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c._id} className="border-b border-gray-100 hover:bg-gray-50/50 text-gray-700">
                    <td className="py-3.5 px-5 font-mono font-bold text-gray-900">
                      {c.ticketNumber || `#${String(c._id).slice(-6).toUpperCase()}`}
                      <p className="text-[10px] font-sans text-gray-400 font-medium">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </p>
                    </td>
                    <td className="py-3.5 px-5">
                      <p className="font-bold text-gray-900">{c.user?.fullName || "Unknown"}</p>
                      <p className="text-[10px] text-gray-400 uppercase">{c.userRole}</p>
                    </td>
                    <td className="py-3.5 px-5 max-w-xs">
                      <p className="text-[10px] font-bold uppercase text-orange-600">{c.category}</p>
                      <p className="font-bold text-gray-900 truncate">{c.subject}</p>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${PRIORITY_STYLE[c.priority] || PRIORITY_STYLE.medium}`}>
                        {c.priority}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_STYLE[c.status] || STATUS_STYLE.open}`}>
                        {c.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <button
                        onClick={() => openTicket(c)}
                        className="bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold px-3.5 py-1.5 rounded-lg cursor-pointer"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review Ticket Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-gray-200">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-mono font-bold text-orange-600 uppercase">{selected.ticketNumber}</p>
                <h4 className="text-lg font-extrabold text-gray-900">{selected.subject}</h4>
                <p className="text-xs text-gray-500">
                  {selected.category} • By {selected.user?.fullName} ({selected.userRole})
                  {selected.order?.orderNumber ? ` • Order ${selected.order.orderNumber}` : ""}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="p-2 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
              >
                <MdClose size={18} />
              </button>
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-xs text-gray-700 leading-relaxed">
              {selected.description}
            </div>

            {/* Emergency Business Suspension for Food-Safety Complaints */}
            {onSuspendShop && linkedShop && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-red-800">
                  <p className="font-extrabold">Linked Business: {linkedShop.name}</p>
                  <p className="text-[11px]">Status: <span className="uppercase font-bold">{linkedShop.status}</span></p>
                </div>
                {linkedShop.status !== "disabled" && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await onSuspendShop(selected._id, linkedShop._id, linkedShop.name);
                        setSelected(null);
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="bg-red-600 hover:bg-red-700 text-white text-[11px] font-black uppercase px-3.5 py-2 rounded-xl cursor-pointer shrink-0"
                  >
                    Suspend Business Now
                  </button>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">Admin Resolution / Response</label>
              <textarea
                rows={3}
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
                placeholder="Write a clear resolution or refund/safety action message..."
                className="w-full border border-gray-200 focus:border-orange-500 rounded-xl p-3 text-xs outline-none resize-none"
              />
            </div>

            <div className="flex flex-wrap gap-2 justify-end pt-2">
              <button
                disabled={saving}
                onClick={() => handleSave("in_progress")}
                className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Mark In Progress
              </button>
              <button
                disabled={saving}
                onClick={() => handleSave("resolved")}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Resolve Ticket
              </button>
              <button
                disabled={saving}
                onClick={() => handleSave("closed")}
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ComplaintsTab;
