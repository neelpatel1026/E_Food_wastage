import React from "react";
import { useSelector } from "react-redux";
import { Navigate } from "react-router-dom";
import UserDashboard from "../components/UserDashboard.jsx";
import Footer from "../components/Footer.jsx";

function Home() {
  const { userData } = useSelector((state) => state.user);
  if (userData?.role === "superAdmin") return <Navigate to="/admin" replace />;
  if (userData?.role === "owner") return <Navigate to="/owner" replace />;
  if (userData?.role === "deliveryBoy") return <Navigate to="/delivery" replace />;

  return (
    <div className="w-full min-h-screen pt-20 sm:pt-24 flex flex-col justify-between items-center bg-[#FAFAFA] overflow-x-hidden">
      <div className="w-full flex flex-col items-center flex-grow">
        <UserDashboard />
      </div>
      <Footer />
    </div>
  );
}

export default Home;
