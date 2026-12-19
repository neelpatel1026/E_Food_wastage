import React, { useEffect, useState } from "react";
import { FaMinus, FaPlus } from "react-icons/fa";
import { CiTrash } from "react-icons/ci";
import { useDispatch } from "react-redux";
import { removeCartItem, updateQuantity } from "../redux/userSlice.js";
import { formatPrice } from "../utils/formatPrice";

function CartItemCard({ data }) {
  const dispatch = useDispatch();
  const [now, setNow] = useState(() => Date.now());
  const unitPrice = data.finalPrice ?? data.price ?? 0;

  useEffect(() => {
    if (!data.expiresAt) return;
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, [data.expiresAt]);

  const handleIncrease = () => {
    if (data.quantity >= data.stock) {
      alert(`Only ${data.stock} items available`);
      return;
    }
    dispatch(updateQuantity({ id: data._id, quantity: data.quantity + 1 }));
  };

  const handleDecrease = () => {
    if (data.quantity > 1) {
      dispatch(updateQuantity({ id: data._id, quantity: data.quantity - 1 }));
    }
  };

  const isExpired = data.isExpired || (data.expiresAt && new Date(data.expiresAt).getTime() <= now);

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between bg-white rounded-2xl border transition p-4 gap-4 ${
        isExpired ? "opacity-65 border-red-200 bg-red-50/10" : "border-gray-200 shadow-xs hover:shadow-sm"
      }`}
    >
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-gray-100 shrink-0 bg-gray-50">
          <img src={data.image} alt={data.name} className="w-full h-full object-cover" />
        </div>

        <div className="flex flex-col min-w-0">
          <h2 className="font-bold text-gray-900 text-sm flex items-center flex-wrap gap-2">
            <span className="truncate">{data.name}</span>
            {isExpired && (
              <span className="text-[9px] font-black text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-md uppercase shrink-0">
                Expired
              </span>
            )}
          </h2>

          <p className="text-xs text-gray-500 mt-0.5">
            ₹{formatPrice(unitPrice)} × {data.quantity}
            {data.discount > 0 && (
              <span className="ml-2 text-red-500 font-bold">({data.discount}% off)</span>
            )}
          </p>

          <p className="font-extrabold text-orange-500 text-sm mt-1">
            ₹{formatPrice(unitPrice * data.quantity)}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 shrink-0">
        <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-full px-2.5 py-1">
          <button
            type="button"
            disabled={isExpired || data.quantity <= 1}
            className="p-1 text-gray-500 hover:text-orange-500 transition disabled:opacity-30 cursor-pointer"
            onClick={handleDecrease}
          >
            <FaMinus size={10} />
          </button>
          <span className="font-bold text-xs w-6 text-center text-gray-800">{data.quantity}</span>
          <button
            type="button"
            disabled={isExpired}
            className="p-1 text-gray-500 hover:text-orange-500 transition disabled:opacity-30 cursor-pointer"
            onClick={handleIncrease}
          >
            <FaPlus size={10} />
          </button>
        </div>

        <button
          type="button"
          className="p-2 rounded-xl bg-red-50 text-red-500 border border-red-100 hover:bg-red-100 transition cursor-pointer"
          onClick={() => dispatch(removeCartItem(data._id))}
          aria-label="Remove item"
        >
          <CiTrash size={18} />
        </button>
      </div>
    </div>
  );
}

export default CartItemCard;