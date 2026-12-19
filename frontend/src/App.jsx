import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import SignUp from "./pages/SignUp";
import SignIn from "./pages/SignIn";
import ForgotPassword from "./pages/ForgotPassword";
import useGetCurrentUser from "./hooks/useGetCurrentUser";
import { useDispatch, useSelector } from "react-redux";
import Home from "./pages/Home";
import useGetCity from "./hooks/useGetCity";
import useGetMyshop from "./hooks/useGetMyShop";
import CreateEditShop from "./pages/CreateEditShop";
import AddItem from "./pages/AddItem";
import EditItem from "./pages/EditItem";
import useGetShopByCity from "./hooks/useGetShopByCity";
import useGetItemsByCity from "./hooks/useGetItemsByCity";
import CartPage from "./pages/CartPage";
import CheckOut from "./pages/CheckOut";
import OrderPlaced from "./pages/OrderPlaced";
import MyOrders from "./pages/MyOrders";
import useGetMyOrders from "./hooks/useGetMyOrders";
import useUpdateLocation from "./hooks/useUpdateLocation";
import TrackOrderPage from "./pages/TrackOrderPage";
import Shop from "./pages/Shop";
import PaymentPage from "./pages/PaymentPage";
import AdminDashboard from "./pages/AdminDashboard";
import SupportPage from "./pages/SupportPage";
import ProfilePage from "./pages/ProfilePage";
import ImpactDashboard from "./pages/ImpactDashboard";
import RewardsPage from "./pages/RewardsPage";
import SupportChatbot from "./components/SupportChatbot";
import OwnerDashboard from "./components/OwnerDashboard";
import DeliveryBoy from "./components/DeliveryBoy";
import Footer from "./components/Footer";
import { useEffect } from "react";
import { io } from "socket.io-client";
import { setSocket } from "./redux/userSlice";

// export const serverUrl="http://localhost:8000"
// eslint-disable-next-line react-refresh/only-export-components
export const serverUrl = import.meta.env.VITE_API_URL;

const getRoleHome = (role) => {
  if (role === "superAdmin") return "/admin";
  if (role === "owner") return "/owner";
  if (role === "deliveryBoy") return "/delivery";
  return "/";
};

function App() {
  const { userData, isLoading, socket } = useSelector((state) => state.user);
  const dispatch = useDispatch();
  useGetCurrentUser();
  useUpdateLocation();
  useGetCity();
  useGetMyshop();
  useGetShopByCity();
  useGetItemsByCity();
  useGetMyOrders();

  // Connect Socket.IO only for authenticated users (prevents polling spam on /signin)
  useEffect(() => {
    if (!userData?._id || !serverUrl) {
      dispatch(setSocket(null));
      return;
    }

    const socketInstance = io(serverUrl, {
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnectionAttempts: 8,
      reconnectionDelay: 2000,
    });
    dispatch(setSocket(socketInstance));

    return () => {
      socketInstance.disconnect();
      dispatch(setSocket(null));
    };
  }, [dispatch, userData?._id]);

  // Handle identity mapping and connection/reconnection events
  useEffect(() => {
    if (!socket || !userData?._id) return;

    const handleConnect = () => {
      socket.emit("identity", { userId: userData._id });
    };

    if (socket.connected) {
      handleConnect();
    }

    socket.on("connect", handleConnect);
    return () => {
      socket.off("connect", handleConnect);
    };
  }, [socket, userData?._id]);

  if (isLoading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#FAFAFA]">
        <div className="w-14 h-14 rounded-full bg-orange-500 flex items-center justify-center text-2xl animate-bounce shadow-md">
          🥑
        </div>
        <h1 className="text-xl font-extrabold text-orange-500 mt-4 tracking-wider animate-pulse">
          Rebite Loading...
        </h1>
      </div>
    );
  }

  const isOwnerOrAdmin = userData && (userData.role === "owner" || userData.role === "superAdmin");
  const isCustomer = userData && userData.role === "user";
  const isDelivery = userData && userData.role === "deliveryBoy";
  const roleHome = userData ? getRoleHome(userData.role) : "/signin";

  return (
    <>
    <Routes>
      <Route
        path="/signup"
        element={!userData ? <SignUp /> : <Navigate to={roleHome} replace />}
      />
      <Route
        path="/signin"
        element={!userData ? <SignIn /> : <Navigate to={roleHome} replace />}
      />
      <Route
        path="/forgot-password"
        element={!userData ? <ForgotPassword /> : <Navigate to={roleHome} replace />}
      />
      <Route
        path="/"
        element={
          !userData ? (
            <Navigate to="/signin" replace />
          ) : userData.role !== "user" ? (
            <Navigate to={roleHome} replace />
          ) : (
            <Home />
          )
        }
      />
      <Route
        path="/owner"
        element={
          isOwnerOrAdmin ? (
            <div className="w-full min-h-screen pt-20 sm:pt-24 flex flex-col justify-between items-center bg-[#FAFAFA] overflow-x-hidden">
              <div className="w-full flex flex-col items-center flex-grow">
                <OwnerDashboard />
              </div>
              <Footer />
            </div>
          ) : (
            <Navigate to={roleHome} replace />
          )
        }
      />
      <Route
        path="/delivery"
        element={
          isDelivery ? (
            <div className="w-full min-h-screen pt-20 sm:pt-24 flex flex-col justify-between items-center bg-[#FAFAFA] overflow-x-hidden">
              <DeliveryBoy />
            </div>
          ) : (
            <Navigate to={roleHome} replace />
          )
        }
      />
      <Route
        path="/create-edit-shop"
        element={isOwnerOrAdmin ? <CreateEditShop /> : <Navigate to={roleHome} />}
      />
      <Route
        path="/add-item"
        element={isOwnerOrAdmin ? <AddItem /> : <Navigate to={roleHome} />}
      />
      <Route
        path="/edit-item/:itemId"
        element={isOwnerOrAdmin ? <EditItem /> : <Navigate to={roleHome} />}
      />
      <Route
        path="/cart"
        element={isCustomer ? <CartPage /> : <Navigate to={roleHome} />}
      />
      <Route
        path="/checkout"
        element={isCustomer ? <CheckOut /> : <Navigate to={roleHome} />}
      />
      <Route
        path="/order-placed"
        element={isCustomer ? <OrderPlaced /> : <Navigate to={roleHome} />}
      />
      <Route
        path="/my-orders"
        element={userData ? <MyOrders /> : <Navigate to="/signin" />}
      />
      <Route
        path="/track-order/:orderId"
        element={userData ? <TrackOrderPage /> : <Navigate to="/signin" />}
      />
      <Route
        path="/shop/:shopId"
        element={userData ? <Shop /> : <Navigate to="/signin" />}
      />
      <Route
        path="/payment/:orderId"
        element={isCustomer ? <PaymentPage /> : <Navigate to={roleHome} />}
      />
      <Route
        path="/profile"
        element={userData ? <ProfilePage /> : <Navigate to="/signin" />}
      />
      <Route
        path="/support"
        element={userData ? <SupportPage /> : <Navigate to="/signin" />}
      />
      <Route
        path="/impact"
        element={userData ? <ImpactDashboard /> : <Navigate to="/signin" />}
      />
      <Route
        path="/rewards"
        element={userData ? <RewardsPage /> : <Navigate to="/signin" />}
      />
      <Route
        path="/admin"
        element={
          userData && userData.role === "superAdmin" ? (
            <AdminDashboard />
          ) : (
            <Navigate to={roleHome} replace />
          )
        }
      />
    </Routes>
    {userData && <SupportChatbot />}
    </>
  );
}

export default App;
