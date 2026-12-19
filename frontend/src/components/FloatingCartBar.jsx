import React from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { FiShoppingBag, FiArrowRight } from "react-icons/fi";
import { formatPrice } from "../utils/formatPrice";

function FloatingCartBar() {
  const { cartItems, totalAmount } = useSelector((state) => state.user);
  const navigate = useNavigate();

  if (!cartItems || cartItems.length === 0) return null;

  const totalCount = cartItems.reduce((sum, i) => sum + (i.quantity || 1), 0);
  const totalSavings = cartItems.reduce((sum, i) => {
    const mrp = Number(i.price || 0);
    const paid = Number(i.finalPrice ?? i.price ?? 0);
    return sum + Math.max(0, mrp - paid) * (i.quantity || 1);
  }, 0);

  return (
    <div className="fixed bottom-4 inset-x-0 z-50 px-4 pointer-events-none flex justify-center">
      <button
        type="button"
        onClick={() => navigate("/cart")}
        className="pointer-events-auto w-full max-w-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-2xl shadow-2xl shadow-orange-500/35 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 transition-all active:scale-[0.98] cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <FiShoppingBag size={18} />
          </div>
          <div className="text-left min-w-0">
            <p className="text-xs sm:text-sm font-black leading-tight">
              {totalCount} {totalCount === 1 ? "item" : "items"} • ₹{formatPrice(totalAmount)}
            </p>
            {totalSavings > 0 ? (
              <p className="text-[10px] sm:text-[11px] font-bold text-orange-100 truncate">
                Saving ₹{formatPrice(totalSavings)} from waste!
              </p>
            ) : (
              <p className="text-[10px] text-orange-100">Ready for checkout</p>
            )}
          </div>
        </div>

        <span className="flex items-center gap-1.5 bg-white text-orange-600 font-black text-xs px-3.5 py-2 rounded-xl shrink-0">
          View Cart <FiArrowRight size={14} />
        </span>
      </button>
    </div>
  );
}

export default FloatingCartBar;
