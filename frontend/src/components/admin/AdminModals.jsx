import React, { useEffect, useState } from "react";
import { MdDelete } from "react-icons/md";

export function EditUserModal({ selectedUser, editUserForm, setEditUserForm, onClose, onSave }) {
  if (!selectedUser) return null;
  return (
    <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="bg-white border border-gray-200 rounded-3xl p-7 w-full max-w-md shadow-2xl">
        <h3 className="text-base font-extrabold text-gray-900 mb-5">Modify User Account</h3>
        <form onSubmit={onSave} className="space-y-4 text-xs font-medium">
          <div>
            <label className="block text-gray-700 font-bold mb-1">Full Name</label>
            <input
              type="text"
              required
              value={editUserForm.fullName}
              onChange={(e) => setEditUserForm({ ...editUserForm, fullName: e.target.value })}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-orange-500 text-gray-800"
            />
          </div>
          <div>
            <label className="block text-gray-700 font-bold mb-1">Mobile</label>
            <input
              type="text"
              required
              value={editUserForm.mobile}
              onChange={(e) => setEditUserForm({ ...editUserForm, mobile: e.target.value })}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-orange-500 text-gray-800"
            />
          </div>
          {selectedUser.role !== "superAdmin" && (
            <>
              <div>
                <label className="block text-gray-700 font-bold mb-1">Role</label>
                <select
                  value={editUserForm.role}
                  onChange={(e) => setEditUserForm({ ...editUserForm, role: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-gray-800 outline-none"
                >
                  <option value="user">Customer</option>
                  <option value="owner">Shop Owner</option>
                  <option value="deliveryBoy">Delivery Partner</option>
                </select>
              </div>
              <div>
                <label className="block text-gray-700 font-bold mb-1">Account Status</label>
                <select
                  value={editUserForm.status}
                  onChange={(e) => setEditUserForm({ ...editUserForm, status: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-gray-800 outline-none"
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </>
          )}
          <div className="flex gap-2 pt-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold px-4 py-2.5 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-5 py-2.5 rounded-xl cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ShopItemRow({ item, onDelete }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!item.expiresAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [item.expiresAt]);

  let label = "No Expiry";
  let expired = false;
  if (item.expiresAt) {
    const dist = new Date(item.expiresAt).getTime() - now;
    if (dist <= 0) {
      label = "Expired";
      expired = true;
    } else {
      const h = Math.floor(dist / 3600000);
      const m = Math.floor((dist % 3600000) / 60000);
      label = h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h left` : `${h}h ${m}m left`;
    }
  }

  return (
    <div className="flex justify-between items-center text-xs font-bold text-gray-700 py-3 border-b border-gray-100 gap-3">
      <div className="min-w-0">
        <p className="text-gray-900 font-extrabold truncate">{item.name}</p>
        <p className="text-[10px] text-gray-400 uppercase">{item.category} • Stock: {item.stock} • -{item.discount || 0}%</p>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <div className="text-right">
          <p className="text-gray-900 font-black">₹{item.price}</p>
          <span
            className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${
              expired ? "bg-red-50 text-red-600 border-red-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"
            }`}
          >
            {label}
          </span>
        </div>
        <button
          onClick={() => onDelete(item._id)}
          className="p-2 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 border border-red-100 cursor-pointer"
        >
          <MdDelete size={16} />
        </button>
      </div>
    </div>
  );
}

export function ShopItemsModal({ selectedShop, onClose, onDeleteItem }) {
  if (!selectedShop) return null;
  return (
    <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white border border-gray-200 rounded-3xl p-6 w-full max-w-xl shadow-2xl max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-sm font-extrabold text-gray-900">{selectedShop.name}</h3>
            <p className="text-[11px] text-gray-400">{selectedShop.address}, {selectedShop.city}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 font-bold text-xs cursor-pointer">
            Close
          </button>
        </div>
        {!selectedShop.items || selectedShop.items.length === 0 ? (
          <p className="text-xs text-gray-400 py-6 text-center">No food items listed by this shop.</p>
        ) : (
          selectedShop.items.map((item) => (
            <ShopItemRow key={item._id} item={item} onDelete={onDeleteItem} />
          ))
        )}
      </div>
    </div>
  );
}

export function OrderDetailsModal({ selectedOrder, onClose, onOverrideStatus }) {
  if (!selectedOrder) return null;
  return (
    <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white border border-gray-200 rounded-3xl p-7 w-full max-w-2xl shadow-2xl max-h-[88vh] overflow-y-auto space-y-5">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-base font-extrabold text-gray-900">
              Order #{String(selectedOrder._id).slice(-6).toUpperCase()}
            </h3>
            <p className="text-[11px] text-gray-400 font-mono">{selectedOrder._id}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 font-bold text-xs cursor-pointer">
            Close
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-gray-50 border border-gray-200 rounded-2xl p-4">
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold">Customer</p>
            <p className="font-bold text-gray-800 mt-0.5">{selectedOrder.user?.fullName || "Guest"}</p>
          </div>
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold">Total</p>
            <p className="font-black text-orange-600 mt-0.5">₹{selectedOrder.totalAmount}</p>
          </div>
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold">Method</p>
            <p className="font-bold text-gray-800 uppercase mt-0.5">{selectedOrder.paymentMethod}</p>
          </div>
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold">Payment</p>
            <p className="font-bold text-gray-800 mt-0.5">{selectedOrder.paymentStatus}</p>
          </div>
        </div>

        <div className="text-xs">
          <p className="text-[10px] text-gray-400 uppercase font-bold">Delivery Address</p>
          <p className="text-gray-800 font-semibold mt-1">{selectedOrder.deliveryAddress?.text}</p>
        </div>

        <div className="space-y-3">
          <p className="text-[10px] text-gray-400 uppercase font-bold">Kitchen Sub-Orders & Manual Override</p>
          {(selectedOrder.shopOrders || []).map((so) => (
            <div key={so._id} className="border border-gray-200 rounded-2xl p-4 bg-white space-y-3 text-xs">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <p className="font-extrabold text-gray-900">{so.shop?.name || "Shop"}</p>
                  {so.assignedDeliveryBoy && (
                    <p className="text-[10px] text-teal-600 font-bold">
                      Rider: {so.assignedDeliveryBoy.fullName} ({so.assignedDeliveryBoy.mobile})
                    </p>
                  )}
                </div>
                <select
                  value={so.status}
                  onChange={(e) => onOverrideStatus(selectedOrder._id, so._id, e.target.value)}
                  className="border border-orange-200 bg-orange-50/50 text-orange-700 font-bold text-[11px] rounded-xl px-3 py-1.5 outline-none cursor-pointer"
                >
                  <option value="pending">Pending</option>
                  <option value="preparing">Preparing</option>
                  <option value="out of delivery">Out for Delivery</option>
                  <option value="delivered">Delivered</option>
                </select>
              </div>
              <div className="space-y-1 text-[11px] text-gray-600 border-t border-gray-100 pt-2">
                {(so.shopOrderItems || []).map((item, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>{item.name} × {item.quantity}</span>
                    <span className="font-semibold">₹{(item.price || 0) * (item.quantity || 1)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-bold text-gray-900 border-t border-gray-100 pt-2">
                <span>Subtotal</span>
                <span>₹{so.subtotal}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ScreenshotModal({ screenshotZoom, onClose, onVerifyPayment }) {
  if (!screenshotZoom) return null;
  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-[60]">
      <div className="bg-white rounded-3xl p-6 w-full max-w-2xl flex flex-col items-center space-y-4">
        <div className="w-full flex justify-between items-center">
          <h4 className="text-sm font-extrabold text-gray-900">
            Payment Receipt — UTR: <span className="font-mono text-orange-500">{screenshotZoom.paymentUTR}</span>
          </h4>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800 font-bold text-xs cursor-pointer">
            Close
          </button>
        </div>
        <img
          src={screenshotZoom.paymentScreenshot}
          alt="Payment Receipt"
          className="w-full max-h-[60vh] object-contain rounded-2xl border border-gray-200"
        />
        <div className="w-full flex justify-end gap-2 pt-2">
          {screenshotZoom.paymentStatus !== "Verified" && (
            <button
              onClick={() => onVerifyPayment(screenshotZoom._id, "approve")}
              className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs px-5 py-2.5 rounded-xl cursor-pointer"
            >
              Approve Payment
            </button>
          )}
          {screenshotZoom.paymentStatus !== "Verified" && screenshotZoom.paymentStatus !== "Rejected" && (
            <button
              onClick={() => onVerifyPayment(screenshotZoom._id, "reject")}
              className="bg-red-500 hover:bg-red-600 text-white font-bold text-xs px-5 py-2.5 rounded-xl cursor-pointer"
            >
              Reject Payment
            </button>
          )}
          {screenshotZoom.paymentStatus === "Verified" && (
            <button
              onClick={() => onVerifyPayment(screenshotZoom._id, "refund")}
              className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold text-xs px-5 py-2.5 rounded-xl cursor-pointer"
            >
              Mark Refunded
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
