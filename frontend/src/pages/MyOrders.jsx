import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IoIosArrowRoundBack } from "react-icons/io";
import { useNavigate } from "react-router-dom";
import UserOrderCard from "../components/UserOrderCard";
import OwnerOrderCard from "../components/OwnerOrderCard";
import { addMyOrder, updateRealtimeOrderStatus } from "../redux/userSlice";

function MyOrders() {
  const { userData, myOrders, socket } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  useEffect(() => {
    if (!socket || !userData) return;

    const handleNewOrder = (data) => {
      const ownerId = data?.shopOrders?.owner?._id || data?.shopOrders?.owner;
      if (ownerId && String(ownerId) === String(userData._id)) {
        dispatch(addMyOrder(data));
      }
    };

    const handleStatusUpdate = ({ orderId, shopId, status, userId }) => {
      if (String(userId) === String(userData._id)) {
        dispatch(updateRealtimeOrderStatus({ orderId, shopId, status }));
      }
    };

    socket.on("newOrder", handleNewOrder);
    socket.on("update-status", handleStatusUpdate);

    return () => {
      socket.off("newOrder", handleNewOrder);
      socket.off("update-status", handleStatusUpdate);
    };
  }, [socket, userData, dispatch]);

  return (
    <div className="w-full min-h-screen flex justify-center px-4 sm:px-6 py-8 sm:py-10 bg-[#FAFAFA]">
      <div className="w-full max-w-4xl">
        <div className="flex items-center gap-3 sm:gap-4 mb-6 sm:mb-8">
          <button
            type="button"
            className="p-2 rounded-full bg-white shadow-xs border border-gray-200 hover:scale-105 transition cursor-pointer"
            onClick={() => navigate("/")}
            aria-label="Go back"
          >
            <IoIosArrowRoundBack size={26} className="text-orange-500" />
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">My Orders</h1>
        </div>

        {myOrders?.length > 0 ? (
          <div className="space-y-5">
            {myOrders.map((order) =>
              userData?.role === "user" ? (
                <UserOrderCard data={order} key={order._id} />
              ) : userData?.role === "owner" ? (
                <OwnerOrderCard data={order} key={order._id} />
              ) : null
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-center py-16 sm:py-20 bg-white rounded-3xl shadow-xs border border-gray-200 px-6">
            <h2 className="text-xl font-bold text-gray-800 mb-2">No Orders Yet</h2>
            <p className="text-gray-500 text-sm">Your orders will appear here once you place one.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default MyOrders;