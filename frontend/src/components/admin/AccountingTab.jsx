import React from "react";

function AccountingTab({ accountingData, bulkOrdersData = [], onUpdateBulkOrder }) {
  const t = accountingData?.totals || {};
  const ex = accountingData?.exampleSplit || {
    originalFoodTotal: 100,
    foodSubtotal: 50,
    commissionRate: 10,
    commissionAmount: 5,
    ownerPayout: 45,
    commissionGst: 0.9,
  };

  return (
    <div className="space-y-6">
      {/* Separated Accounting Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Gross Food Sales", value: `₹${t.foodSubtotal || 0}`, sub: `Original MRP: ₹${t.originalFoodTotal || 0}`, tone: "text-gray-900" },
          { label: "Order Commissions", value: `₹${t.commissionAmount || 0}`, sub: `GST (18% sep.): ₹${t.commissionGst || 0}`, tone: "text-orange-600" },
          { label: "Delivery Fees", value: `₹${t.deliveryFees || 0}`, sub: `GST (18% sep.): ₹${t.deliveryGst || 0}`, tone: "text-blue-600" },
          { label: "Net ReBite Revenue", value: `₹${t.netRebiteRevenue || 0}`, sub: "Comm + Deliv + Plans + Featured - Refunds", tone: "text-emerald-700" },
          { label: "Owner Payouts", value: `₹${t.ownerPayouts || 0}`, sub: "Payable to restaurants", tone: "text-gray-900" },
          { label: "Subscriptions", value: `₹${t.subscriptionRevenue || 0}`, sub: `${accountingData?.activePaidPlans || 0} paid shops`, tone: "text-purple-600" },
          { label: "Featured Promos", value: `₹${t.featuredRevenue || 0}`, sub: `${accountingData?.featuredShopsCount || 0} featured shops`, tone: "text-amber-600" },
          { label: "Refunds", value: `₹${t.refundsTotal || 0}`, sub: "Separated refund ledger", tone: "text-red-600" },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{card.label}</p>
            <p className={`text-xl font-black mt-1 ${card.tone}`}>{card.value}</p>
            <p className="text-[10px] text-gray-400 mt-0.5">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Illustrative Revenue Split Table */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-3">
        <h3 className="text-sm font-extrabold text-gray-900">Illustrative Commission Model (GST Separated)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 uppercase font-bold">
                <th className="py-2.5 px-4">Item</th>
                <th className="py-2.5 px-4">Amount</th>
              </tr>
            </thead>
            <tbody className="text-gray-700 font-medium">
              <tr className="border-b border-gray-100"><td className="py-2.5 px-4">Original Food Price</td><td className="py-2.5 px-4 font-bold">₹{ex.originalFoodTotal}</td></tr>
              <tr className="border-b border-gray-100"><td className="py-2.5 px-4">Discounted Selling Price</td><td className="py-2.5 px-4 font-bold">₹{ex.foodSubtotal}</td></tr>
              <tr className="border-b border-gray-100"><td className="py-2.5 px-4">Platform Commission ({ex.commissionRate}%)</td><td className="py-2.5 px-4 font-bold text-orange-600">₹{ex.commissionAmount}</td></tr>
              <tr className="border-b border-gray-100"><td className="py-2.5 px-4">Owner Receives</td><td className="py-2.5 px-4 font-bold text-emerald-700">₹{ex.ownerPayout}</td></tr>
              <tr><td className="py-2.5 px-4">GST on Service Commission (18%, separate)</td><td className="py-2.5 px-4 font-bold text-blue-600">₹{ex.commissionGst}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Bulk Food Orders Queue */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-gray-200">
          <h3 className="text-sm font-extrabold text-gray-900">Bulk Food Order Requests ({bulkOrdersData.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 uppercase font-bold">
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">Event / Meals</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {bulkOrdersData.length === 0 ? (
                <tr><td colSpan={5} className="py-8 text-center text-gray-400">No bulk order requests yet.</td></tr>
              ) : (
                bulkOrdersData.map((b) => (
                  <tr key={b._id} className="border-b border-gray-100">
                    <td className="py-3 px-4">
                      <p className="font-bold text-gray-900">{b.organizationName}</p>
                      <p className="text-[10px] text-gray-400">{b.user?.fullName} • {b.city}</p>
                    </td>
                    <td className="py-3 px-4 font-semibold">{b.eventType} • {b.mealCount} meals ({b.dietPreference})</td>
                    <td className="py-3 px-4 text-gray-500">{new Date(b.eventDate).toLocaleDateString()}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-gray-100 text-gray-700">{b.status}</span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {onUpdateBulkOrder && b.status === "requested" && (
                        <button
                          type="button"
                          onClick={() => onUpdateBulkOrder(b._id, { status: "quoted", quotedAmount: b.budget || b.mealCount * 45 })}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer"
                        >
                          Send Quote
                        </button>
                      )}
                      {onUpdateBulkOrder && b.status === "quoted" && (
                        <button
                          type="button"
                          onClick={() => onUpdateBulkOrder(b._id, { status: "completed" })}
                          className="bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer"
                        >
                          Mark Completed
                        </button>
                      )}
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

export default AccountingTab;
