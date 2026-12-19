import React from "react";

function DonationsAdminTab({ ngosData = [], donationsData = [], onUpdateNgoStatus }) {
  return (
    <div className="space-y-6">
      {/* NGOs Verification */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-gray-200">
          <h3 className="text-sm font-extrabold text-gray-900">NGO &amp; Charity Verification ({ngosData.length})</h3>
          <p className="text-xs text-gray-400">Verify registered NGOs eligible to claim surplus food donations.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 uppercase font-bold">
                <th className="py-3 px-4">NGO</th>
                <th className="py-3 px-4">Registration</th>
                <th className="py-3 px-4">City / Phone</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {ngosData.length === 0 ? (
                <tr><td colSpan={5} className="py-8 text-center text-gray-400">No NGO applications submitted yet.</td></tr>
              ) : (
                ngosData.map((n) => (
                  <tr key={n._id} className="border-b border-gray-100">
                    <td className="py-3 px-4 font-bold text-gray-900">{n.name}</td>
                    <td className="py-3 px-4 font-mono text-gray-600">{n.registrationNumber}</td>
                    <td className="py-3 px-4 text-gray-600">{n.city} • {n.phone}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-gray-100 text-gray-700">{n.status}</span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateNgoStatus(n._id, "verified")}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer"
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateNgoStatus(n._id, "rejected")}
                          className="bg-red-500 hover:bg-red-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Donations Monitor */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-gray-200">
          <h3 className="text-sm font-extrabold text-gray-900">Surplus Food Donations ({donationsData.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 uppercase font-bold">
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Kitchen</th>
                <th className="py-3 px-4">Quantity / Wt</th>
                <th className="py-3 px-4">NGO</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody>
              {donationsData.length === 0 ? (
                <tr><td colSpan={5} className="py-8 text-center text-gray-400">No food donations listed yet.</td></tr>
              ) : (
                donationsData.map((d) => (
                  <tr key={d._id} className="border-b border-gray-100">
                    <td className="py-3 px-4 font-bold text-gray-900">{d.itemName}</td>
                    <td className="py-3 px-4 text-gray-600">{d.shop?.name} ({d.city})</td>
                    <td className="py-3 px-4 font-semibold">{d.quantity} meals (~{d.estimatedWeightKg} kg)</td>
                    <td className="py-3 px-4 text-gray-600">{d.claimedByNgo?.name || "Unclaimed"}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">{d.status.replace("_", " ")}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default DonationsAdminTab;
