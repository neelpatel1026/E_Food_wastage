import React, { useEffect, useState } from "react";
import Nav from "./Nav.jsx";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { serverUrl } from "../App.jsx";
import { setUserData } from "../redux/userSlice.js";
import DeliveryBoyTracking from "./DeliveryBoyTracking.jsx";
import { ClipLoader } from "react-spinners";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  FaBox,
  FaCheckCircle,
  FaClipboardList,
  FaHistory,
  FaIdCard,
  FaLifeRing,
  FaMapMarkedAlt,
  FaMotorcycle,
  FaRupeeSign,
  FaShieldAlt,
  FaStar,
} from "react-icons/fa";

function DeliveryBoy() {
  const { userData, socket } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  // "available" | "active" | "history" | "earnings" | "docs"
  const [activeTab, setActiveTab] = useState("available");
  const [currentOrder, setCurrentOrder] = useState(null);
  const [availableAssignments, setAvailableAssignments] = useState([]);
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({
    dailyEarnings: 0,
    dailyCount: 0,
    monthlyEarnings: 0,
    monthlyCount: 0,
    totalCompleted: 0,
    rating: { average: 0, count: 0 },
    monthlyChart: [],
  });
  const [deliveryBoyLocation, setDeliveryBoyLocation] = useState(null);

  // OTP states
  const [showPickupOtpBox, setShowPickupOtpBox] = useState(false);
  const [pickupOtp, setPickupOtp] = useState("");
  const [showOtpBox, setShowOtpBox] = useState(false);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  // Vehicle & document verification form
  const [vehicleType, setVehicleType] = useState(userData?.deliveryProfile?.vehicleType || "bike");
  const [vehicleNumber, setVehicleNumber] = useState(userData?.deliveryProfile?.vehicleNumber || "");
  const [licenseNumber, setLicenseNumber] = useState(userData?.deliveryProfile?.licenseNumber || "");
  const [idProofNumber, setIdProofNumber] = useState(userData?.deliveryProfile?.idProofNumber || "");
  const [savingDocs, setSavingDocs] = useState(false);
  const [docsMsg, setDocsMsg] = useState({ type: "", text: "" });

  useEffect(() => {
    if (!socket || userData?.role !== "deliveryBoy" || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setDeliveryBoyLocation({ lat: latitude, lon: longitude });
        socket.emit("updateLocation", { latitude, longitude, userId: userData._id });
      },
      (error) => console.log(error?.message),
      { enableHighAccuracy: true }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [socket, userData]);

  const getAssignments = async () => {
    try {
      const result = await axios.get(`${serverUrl}/api/order/get-assignments`, { withCredentials: true });
      setAvailableAssignments(result.data || []);
    } catch (error) {
      console.log(error);
    }
  };

  const getCurrentOrder = async () => {
    try {
      const result = await axios.get(`${serverUrl}/api/order/get-current-order`, { withCredentials: true });
      setCurrentOrder(result.data);
      if (result.data) setActiveTab("active");
    } catch (error) {
      console.log(error);
    }
  };

  const getHistoryAndStats = async () => {
    try {
      const [histRes, statsRes] = await Promise.all([
        axios.get(`${serverUrl}/api/order/delivery-history`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/order/delivery-stats`, { withCredentials: true }),
      ]);
      setHistory(histRes.data || []);
      if (statsRes.data) setStats(statsRes.data);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    getAssignments();
    getCurrentOrder();
    getHistoryAndStats();
  }, [userData?._id]);

  useEffect(() => {
    if (!socket) return;
    const handleNewAssignment = (data) => {
      setAvailableAssignments((prev) => {
        if (prev.some((a) => a.assignmentId === data.assignmentId)) return prev;
        return [...prev, data];
      });
    };
    socket.on("newAssignment", handleNewAssignment);
    return () => socket.off("newAssignment", handleNewAssignment);
  }, [socket]);

  const handleToggleOnline = async () => {
    try {
      const res = await axios.patch(
        `${serverUrl}/api/user/toggle-online`,
        { isOnline: !userData?.isOnline },
        { withCredentials: true }
      );
      if (res.data?.user) dispatch(setUserData(res.data.user));
    } catch (error) {
      alert(error?.response?.data?.message || "Failed to update availability.");
    }
  };

  const acceptOrder = async (assignmentId) => {
    try {
      await axios.get(`${serverUrl}/api/order/accept-order/${assignmentId}`, { withCredentials: true });
      setAvailableAssignments((prev) => prev.filter((a) => a.assignmentId !== assignmentId));
      await getCurrentOrder();
      setActiveTab("active");
    } catch (error) {
      alert(error?.response?.data?.message || "Failed to accept order.");
    }
  };

  const rejectOrderRequest = async (assignmentId) => {
    try {
      await axios.post(`${serverUrl}/api/order/reject-assignment/${assignmentId}`, {}, { withCredentials: true });
      setAvailableAssignments((prev) => prev.filter((a) => a.assignmentId !== assignmentId));
    } catch (error) {
      alert(error?.response?.data?.message || "Failed to decline request.");
    }
  };

  const requestPickupOtp = async () => {
    if (!currentOrder) return;
    setLoading(true);
    setMessage({ type: "", text: "" });
    try {
      const res = await axios.post(
        `${serverUrl}/api/order/send-pickup-otp`,
        { orderId: currentOrder._id, shopOrderId: currentOrder.shopOrder._id },
        { withCredentials: true }
      );
      setShowPickupOtpBox(true);
      setMessage({
        type: "info",
        text: res.data?.otp ? `${res.data.message} (DEV OTP: ${res.data.otp})` : res.data?.message || "Pickup OTP sent.",
      });
    } catch (error) {
      setMessage({ type: "error", text: error?.response?.data?.message || "Failed to request pickup OTP." });
    } finally {
      setLoading(false);
    }
  };

  const verifyPickup = async () => {
    if (!pickupOtp.trim()) {
      setMessage({ type: "error", text: "Enter the 6-digit pickup OTP from the kitchen." });
      return;
    }
    setLoading(true);
    setMessage({ type: "", text: "" });
    try {
      const res = await axios.post(
        `${serverUrl}/api/order/verify-pickup-otp`,
        { orderId: currentOrder._id, shopOrderId: currentOrder.shopOrder._id, otp: pickupOtp.trim() },
        { withCredentials: true }
      );
      setCurrentOrder((prev) =>
        prev
          ? { ...prev, shopOrder: { ...prev.shopOrder, status: "out of delivery", pickupVerifiedAt: new Date().toISOString() } }
          : prev
      );
      setShowPickupOtpBox(false);
      setPickupOtp("");
      setMessage({ type: "success", text: res.data?.message || "Pickup verified!" });
    } catch (error) {
      setMessage({ type: "error", text: error?.response?.data?.message || "Invalid pickup OTP." });
    } finally {
      setLoading(false);
    }
  };

  const sendOtp = async () => {
    setLoading(true);
    setMessage({ type: "", text: "" });
    try {
      const result = await axios.post(
        `${serverUrl}/api/order/send-delivery-otp`,
        { orderId: currentOrder._id, shopOrderId: currentOrder.shopOrder._id },
        { withCredentials: true }
      );
      setShowOtpBox(true);
      setMessage({
        type: "info",
        text: result.data?.otp ? `${result.data.message} (DEV OTP: ${result.data.otp})` : result.data.message || "OTP sent to customer.",
      });
    } catch (error) {
      setMessage({ type: "error", text: error?.response?.data?.message || "Failed to send OTP." });
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (!otp.trim()) {
      setMessage({ type: "error", text: "Please enter the delivery OTP." });
      return;
    }
    setLoading(true);
    setMessage({ type: "", text: "" });
    try {
      const result = await axios.post(
        `${serverUrl}/api/order/verify-delivery-otp`,
        { orderId: currentOrder._id, shopOrderId: currentOrder.shopOrder._id, otp: otp.trim() },
        { withCredentials: true }
      );
      setMessage({ type: "success", text: result.data.message || "Order delivered!" });
      setOtp("");
      setShowOtpBox(false);
      setCurrentOrder(null);
      setActiveTab("earnings");
      await Promise.all([getAssignments(), getHistoryAndStats()]);
    } catch (error) {
      setMessage({ type: "error", text: error?.response?.data?.message || "Invalid or expired OTP." });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDocs = async (e) => {
    e.preventDefault();
    setSavingDocs(true);
    setDocsMsg({ type: "", text: "" });
    try {
      const res = await axios.put(
        `${serverUrl}/api/user/delivery-profile`,
        { vehicleType, vehicleNumber, licenseNumber, idProofNumber },
        { withCredentials: true }
      );
      dispatch(setUserData(res.data));
      setDocsMsg({ type: "success", text: "Documents submitted for Admin verification." });
    } catch (error) {
      setDocsMsg({ type: "error", text: error?.response?.data?.message || "Failed to save documents." });
    } finally {
      setSavingDocs(false);
    }
  };

  const openGoogleMaps = (lat, lon, fallbackText = "") => {
    const dest = lat != null && lon != null ? `${lat},${lon}` : encodeURIComponent(fallbackText);
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${dest}`, "_blank", "noopener,noreferrer");
  };

  const isPickedUp =
    currentOrder?.shopOrder?.status === "out of delivery" ||
    Boolean(currentOrder?.shopOrder?.pickupVerifiedAt || currentOrder?.shopOrder?.pickedUpAt);
  const dp = userData?.deliveryProfile || {};

  return (
    <div className="w-full min-h-screen flex flex-col gap-5 items-center bg-[#FAFAFA] pb-24 px-4 sm:px-6">
      <Nav />
      <div className="w-full max-w-3xl flex flex-col gap-5 mt-4">
        {/* Partner Status Banner + Online/Offline Toggle */}
        <div className="bg-slate-900 text-white rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-[10px] font-black uppercase tracking-wider bg-orange-500 px-2 py-0.5 rounded-md">
                Delivery Partner Panel
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  dp.adminApproved
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                    : "bg-amber-500/20 text-amber-300 border border-amber-400/30"
                }`}
              >
                <FaShieldAlt size={9} /> {dp.adminApproved ? "Admin Approved" : "Approval Pending"}
              </span>
              {stats.rating?.count > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-black bg-white/10 px-2 py-0.5 rounded-full">
                  <FaStar size={9} className="text-amber-400" /> {Number(stats.rating.average).toFixed(1)}
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold">{userData?.fullName}</h1>
            <p className="text-[11px] text-slate-400 font-mono mt-0.5">
              {deliveryBoyLocation
                ? `GPS: ${deliveryBoyLocation.lat.toFixed(4)}, ${deliveryBoyLocation.lon.toFixed(4)}`
                : "Acquiring live GPS..."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleOnline}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer border ${
                userData?.isOnline
                  ? "bg-emerald-500 hover:bg-emerald-600 text-white border-emerald-400"
                  : "bg-slate-700 hover:bg-slate-600 text-slate-200 border-slate-500"
              }`}
            >
              {userData?.isOnline ? "● Online" : "○ Offline"}
            </button>
            <button
              type="button"
              onClick={() => navigate("/support")}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Support & Complaints"
            >
              <FaLifeRing size={15} />
            </button>
          </div>
        </div>

        {/* AVAILABLE REQUESTS */}
        {activeTab === "available" && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-xs w-full border border-gray-200 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-extrabold text-gray-900">
                Nearby Requests ({availableAssignments.length})
              </h2>
              <button type="button" onClick={getAssignments} className="text-xs font-bold text-orange-600 hover:underline cursor-pointer">
                Refresh
              </button>
            </div>

            {currentOrder ? (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs font-semibold text-amber-800 flex items-center justify-between gap-3">
                <span>Finish your active delivery before accepting a new request.</span>
                <button type="button" onClick={() => setActiveTab("active")} className="bg-amber-600 text-white px-3 py-1.5 rounded-lg font-bold shrink-0 cursor-pointer">
                  Open Active
                </button>
              </div>
            ) : availableAssignments.length > 0 ? (
              <div className="space-y-3">
                {availableAssignments.map((a) => (
                  <div className="border border-gray-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 hover:border-orange-300 transition" key={a.assignmentId}>
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-extrabold text-gray-900">
                        {a.shopName} {a.orderNumber ? `• ${a.orderNumber}` : ""}
                      </p>
                      {a.shopAddress && (
                        <p className="text-xs text-gray-500">
                          <span className="font-semibold text-gray-700">Pickup:</span> {a.shopAddress}
                        </p>
                      )}
                      <p className="text-xs text-gray-500">
                        <span className="font-semibold text-gray-700">Drop:</span> {a.deliveryAddress?.text}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {a.items?.length || 0} items • Order ₹{a.subtotal}
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => rejectOrderRequest(a.assignmentId)}
                        className="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase cursor-pointer"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer"
                        onClick={() => acceptOrder(a.assignmentId)}
                      >
                        Accept
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-400 text-xs text-center py-8">
                {userData?.isOnline ? "No nearby delivery requests right now." : "Go Online to start receiving delivery requests."}
              </p>
            )}
          </div>
        )}

        {/* ACTIVE DELIVERY */}
        {activeTab === "active" && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-xs w-full border border-gray-200 space-y-4">
            <h2 className="text-base sm:text-lg font-extrabold text-gray-900">Active Delivery</h2>

            {!currentOrder ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-xs text-gray-400">No active delivery assigned right now.</p>
                <button type="button" onClick={() => setActiveTab("available")} className="bg-orange-500 text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer">
                  Browse Requests
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 text-[10px] font-bold uppercase tracking-wide">
                  <div className="flex items-center justify-center gap-1 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <FaCheckCircle /> 1. Accepted
                  </div>
                  <div className={`flex items-center justify-center gap-1 py-2 rounded-xl border ${isPickedUp ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-orange-50 text-orange-700 border-orange-200"}`}>
                    <FaBox /> 2. Pickup OTP
                  </div>
                  <div className={`flex items-center justify-center gap-1 py-2 rounded-xl border ${showOtpBox ? "bg-orange-50 text-orange-700 border-orange-200" : "bg-gray-50 text-gray-400 border-gray-200"}`}>
                    <FaMotorcycle /> 3. Delivery OTP
                  </div>
                </div>

                {/* Pickup + Customer Cards with Google Maps Navigation */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="border border-gray-200 bg-gray-50 rounded-2xl p-3.5 space-y-2">
                    <p className="text-[10px] font-extrabold uppercase text-orange-600">Pickup Location</p>
                    <p className="font-bold text-sm text-gray-900">{currentOrder.shopOrder?.shop?.name}</p>
                    <p className="text-xs text-gray-600">{currentOrder.shopOrder?.shop?.address || "Kitchen Address"}</p>
                    <button
                      type="button"
                      onClick={() => openGoogleMaps(currentOrder.pickupLocation?.lat, currentOrder.pickupLocation?.lon, currentOrder.shopOrder?.shop?.address || currentOrder.shopOrder?.shop?.name)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      <FaMapMarkedAlt /> Navigate to Pickup
                    </button>
                  </div>
                  <div className="border border-gray-200 bg-gray-50 rounded-2xl p-3.5 space-y-2">
                    <p className="text-[10px] font-extrabold uppercase text-emerald-600">Customer Drop-Off</p>
                    <p className="font-bold text-sm text-gray-900">{currentOrder.user?.fullName}</p>
                    <p className="text-xs text-gray-600">{currentOrder.deliveryAddress?.text}</p>
                    <button
                      type="button"
                      onClick={() => openGoogleMaps(currentOrder.customerLocation?.lat, currentOrder.customerLocation?.lon, currentOrder.deliveryAddress?.text)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      <FaMapMarkedAlt /> Navigate to Customer
                    </button>
                  </div>
                </div>

                <DeliveryBoyTracking
                  data={{
                    deliveryBoyLocation: deliveryBoyLocation || {
                      lat: userData?.location?.coordinates?.[1],
                      lon: userData?.location?.coordinates?.[0],
                    },
                    customerLocation: {
                      lat: currentOrder.deliveryAddress?.latitude,
                      lon: currentOrder.deliveryAddress?.longitude,
                    },
                  }}
                />

                {!isPickedUp ? (
                  !showPickupOtpBox ? (
                    <button
                      type="button"
                      className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-xl shadow-xs transition cursor-pointer flex justify-center"
                      onClick={requestPickupOtp}
                      disabled={loading}
                    >
                      {loading ? <ClipLoader size={18} color="white" /> : "Verify Pickup (Request Kitchen OTP)"}
                    </button>
                  ) : (
                    <div className="p-4 border border-orange-200 rounded-2xl bg-orange-50/40 space-y-3">
                      <p className="text-xs font-semibold text-gray-700">
                        Enter 6-digit Pickup OTP shown to <span className="text-orange-600 font-bold">{currentOrder.shopOrder?.shop?.name}</span>
                      </p>
                      <input
                        type="text"
                        className="w-full border border-gray-200 bg-white px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:border-orange-500"
                        placeholder="Enter pickup OTP"
                        onChange={(e) => setPickupOtp(e.target.value)}
                        value={pickupOtp}
                      />
                      <button
                        type="button"
                        disabled={loading}
                        className="w-full bg-orange-500 hover:bg-orange-600 text-white py-2.5 rounded-xl text-sm font-bold cursor-pointer flex justify-center"
                        onClick={verifyPickup}
                      >
                        {loading ? <ClipLoader size={18} color="white" /> : "Confirm Pickup & Start Delivery"}
                      </button>
                    </div>
                  )
                ) : !showOtpBox ? (
                  <button
                    type="button"
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl shadow-xs transition cursor-pointer flex justify-center"
                    onClick={sendOtp}
                    disabled={loading}
                  >
                    {loading ? <ClipLoader size={18} color="white" /> : "Arrived — Send Delivery OTP"}
                  </button>
                ) : (
                  <div className="p-4 border border-emerald-200 rounded-2xl bg-emerald-50/40 space-y-3">
                    <p className="text-xs font-semibold text-gray-700">
                      Enter 6-digit OTP shared by <span className="text-emerald-700 font-bold">{currentOrder.user?.fullName}</span>
                    </p>
                    <input
                      type="text"
                      className="w-full border border-gray-200 bg-white px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:border-emerald-500"
                      placeholder="Enter delivery OTP"
                      onChange={(e) => setOtp(e.target.value)}
                      value={otp}
                    />
                    <button
                      type="button"
                      disabled={loading}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-sm font-bold cursor-pointer flex justify-center"
                      onClick={verifyOtp}
                    >
                      {loading ? <ClipLoader size={18} color="white" /> : "Complete Delivery"}
                    </button>
                  </div>
                )}

                {message.text && (
                  <p className={`text-xs font-bold text-center px-3 py-2 rounded-xl ${message.type === "error" ? "bg-red-50 text-red-600" : message.type === "success" ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700"}`}>
                    {message.text}
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {/* DELIVERY HISTORY */}
        {activeTab === "history" && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-xs border border-gray-200 space-y-4">
            <h2 className="text-base sm:text-lg font-extrabold text-gray-900">Delivery History ({history.length})</h2>
            {history.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-6">No deliveries completed yet.</p>
            ) : (
              <div className="space-y-3">
                {history.map((h) => (
                  <div key={h._id} className="border border-gray-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 truncate">{h.shopName} • {h.orderNumber}</p>
                      <p className="text-xs text-gray-500 truncate">{h.address}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">{new Date(h.completedAt || h.createdAt).toLocaleString()}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-black text-emerald-600">₹{h.payout}</p>
                      <span className="text-[9px] font-black uppercase bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                        {h.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* EARNINGS DASHBOARD (DAILY + MONTHLY) */}
        {activeTab === "earnings" && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs text-center">
                <p className="text-[10px] font-bold uppercase text-gray-400">Today</p>
                <p className="text-xl font-black text-emerald-600 mt-1">₹{stats.dailyEarnings}</p>
                <p className="text-[10px] text-gray-400">{stats.dailyCount} deliveries</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs text-center">
                <p className="text-[10px] font-bold uppercase text-gray-400">This Month</p>
                <p className="text-xl font-black text-orange-600 mt-1">₹{stats.monthlyEarnings}</p>
                <p className="text-[10px] text-gray-400">{stats.monthlyCount} deliveries</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs text-center">
                <p className="text-[10px] font-bold uppercase text-gray-400">Rating</p>
                <p className="text-xl font-black text-gray-900 mt-1 inline-flex items-center gap-1">
                  {stats.rating?.count > 0 ? Number(stats.rating.average).toFixed(1) : "New"}
                  {stats.rating?.count > 0 && <FaStar size={14} className="text-amber-400" />}
                </p>
                <p className="text-[10px] text-gray-400">{stats.totalCompleted} total</p>
              </div>
            </div>

            <div className="bg-white rounded-3xl shadow-xs p-5 sm:p-6 border border-gray-200 space-y-3">
              <h2 className="text-base font-extrabold text-gray-900">Monthly Earnings (Last 6 Months)</h2>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.monthlyChart || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(val) => [`₹${val}`, "Earnings"]} />
                    <Bar dataKey="earnings" fill="#10B981" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* PROFILE & DOCUMENT VERIFICATION */}
        {activeTab === "docs" && (
          <form onSubmit={handleSaveDocs} className="bg-white rounded-3xl p-5 sm:p-6 shadow-xs border border-gray-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-gray-900">Vehicle &amp; Document Verification</h2>
              <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border ${
                dp.documentStatus === "verified"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : dp.documentStatus === "rejected"
                  ? "bg-red-50 text-red-600 border-red-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}>
                {dp.documentStatus || "pending"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Vehicle Type</label>
                <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm outline-none">
                  <option value="bike">Motorcycle / Bike</option>
                  <option value="scooter">Scooter</option>
                  <option value="ev">Electric Vehicle</option>
                  <option value="bicycle">Bicycle</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Vehicle Number</label>
                <input type="text" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} placeholder="GJ-05-AB-1234" className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm uppercase font-mono outline-none focus:border-orange-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Driving License Number</label>
                <input type="text" value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} placeholder="DL number" className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm uppercase font-mono outline-none focus:border-orange-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">ID Proof Number (Aadhaar / PAN)</label>
                <input type="text" value={idProofNumber} onChange={(e) => setIdProofNumber(e.target.value)} placeholder="ID proof number" className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm uppercase font-mono outline-none focus:border-orange-500" />
              </div>
            </div>

            {docsMsg.text && (
              <p className={`text-xs font-bold ${docsMsg.type === "error" ? "text-red-600" : "text-emerald-600"}`}>
                {docsMsg.text}
              </p>
            )}

            <button type="submit" disabled={savingDocs} className="bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider px-6 py-3 rounded-xl cursor-pointer">
              {savingDocs ? "Submitting..." : "Submit for Admin Verification"}
            </button>
          </form>
        )}
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-gray-200 z-40 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        <div className="max-w-2xl mx-auto grid grid-cols-5">
          {[
            { id: "available", label: "Requests", icon: FaClipboardList, badge: availableAssignments.length },
            { id: "active", label: "Active", icon: FaMotorcycle, badge: currentOrder ? 1 : 0 },
            { id: "history", label: "History", icon: FaHistory, badge: 0 },
            { id: "earnings", label: "Earnings", icon: FaRupeeSign, badge: 0 },
            { id: "docs", label: "Docs", icon: FaIdCard, badge: 0 },
          ].map((nav) => {
            const Icon = nav.icon;
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`relative flex flex-col items-center justify-center py-2.5 gap-1 text-[10px] font-bold transition cursor-pointer ${
                  active ? "text-orange-600" : "text-gray-400 hover:text-gray-600"
                }`}
              >
                <Icon size={15} />
                <span>{nav.label}</span>
                {nav.badge > 0 && (
                  <span className="absolute top-1.5 right-[22%] bg-orange-500 text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center">
                    {nav.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default DeliveryBoy;
