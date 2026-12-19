import React from "react";
import { FaCircleCheck } from "react-icons/fa6";
import { useNavigate } from "react-router-dom";

function OrderPlaced() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center px-4 sm:px-6 bg-gradient-to-br from-orange-50 via-rose-50 to-pink-50">
      <div className="bg-white shadow-xl rounded-3xl p-8 sm:p-10 max-w-md w-full text-center border border-gray-100">
        <div className="flex justify-center mb-5">
          <div className="bg-emerald-100 p-4 rounded-full shadow-xs">
            <FaCircleCheck className="text-emerald-500 text-5xl" />
          </div>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-3">Order Placed!</h1>
        <p className="text-gray-500 text-sm leading-relaxed mb-6">
          Thank you for rescuing food with Rebite. Track your order status in{" "}
          <span className="font-semibold text-gray-700">My Orders</span>.
        </p>
        <button
          type="button"
          className="w-full bg-orange-500 hover:bg-orange-600 text-white py-3 rounded-xl font-bold transition shadow-sm cursor-pointer"
          onClick={() => navigate("/my-orders")}
        >
          Go to My Orders
        </button>
      </div>
    </div>
  );
}

export default OrderPlaced;
