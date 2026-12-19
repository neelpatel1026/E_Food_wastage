import React, { useEffect, useState } from "react";
import { IoIosArrowRoundBack } from "react-icons/io";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import CartItemCard from "../components/CartItemCard.jsx";
import { formatPrice } from "../utils/formatPrice";

function CartPage() {
  const navigate = useNavigate();
  const { cartItems, totalAmount } = useSelector((state) => state.user);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  const hasExpiredItems = cartItems?.some(
    (item) => item.isExpired || (item.expiresAt && new Date(item.expiresAt).getTime() <= now)
  );

  return (
    <div className="min-h-screen flex justify-center px-4 sm:px-6 py-8 sm:py-10 bg-[#FAFAFA]">
      <div className="w-full max-w-3xl">
        <div className="flex items-center gap-3 sm:gap-4 mb-6 sm:mb-8">
          <button
            type="button"
            className="p-2 rounded-full bg-white shadow-xs border border-gray-200 hover:scale-105 transition cursor-pointer"
            onClick={() => navigate("/")}
            aria-label="Go back"
          >
            <IoIosArrowRoundBack size={28} className="text-orange-500" />
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Your Cart</h1>
        </div>

        {!cartItems || cartItems.length === 0 ? (
          <div className="bg-white shadow-xs rounded-3xl p-8 sm:p-12 flex flex-col items-center justify-center text-center border border-gray-200">
            <p className="text-gray-500 text-base mb-6 font-medium">Your cart is empty.</p>
            <button
              type="button"
              className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 rounded-xl font-bold transition shadow-xs cursor-pointer"
              onClick={() => navigate("/")}
            >
              Explore Food Menu
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {cartItems.map((item) => (
                <CartItemCard data={item} key={item._id} />
              ))}
            </div>

            <div className="mt-6 bg-white shadow-xs rounded-2xl p-5 flex justify-between items-center border border-gray-200">
              <h2 className="text-sm sm:text-base font-semibold text-gray-700">Subtotal</h2>
              <span className="text-xl sm:text-2xl font-extrabold text-orange-500">
                ₹{formatPrice(totalAmount)}
              </span>
            </div>

            <div className="mt-5 flex flex-col items-stretch sm:items-end gap-3">
              {hasExpiredItems && (
                <span className="text-red-600 text-xs font-bold bg-red-50 border border-red-200 px-4 py-2.5 rounded-xl">
                  Some items in your cart have expired. Please remove them before checkout.
                </span>
              )}
              <button
                type="button"
                disabled={hasExpiredItems}
                className={`px-8 py-3.5 rounded-xl text-sm sm:text-base font-bold uppercase tracking-wider shadow-xs transition ${
                  hasExpiredItems
                    ? "bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200"
                    : "bg-orange-500 hover:bg-orange-600 text-white cursor-pointer"
                }`}
                onClick={() => navigate("/checkout")}
              >
                Proceed to Checkout
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default CartPage;