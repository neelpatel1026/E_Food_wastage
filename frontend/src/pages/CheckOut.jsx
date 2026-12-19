import React, { useEffect, useState } from "react";
import { IoIosArrowRoundBack } from "react-icons/io";
import { IoSearchOutline, IoLocationSharp } from "react-icons/io5";
import { TbCurrentLocation } from "react-icons/tb";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import { useDispatch, useSelector } from "react-redux";
import "leaflet/dist/leaflet.css";
import { setAddress, setLocation } from "../redux/mapSlice.js";
import { MdDeliveryDining } from "react-icons/md";
import { FaCreditCard } from "react-icons/fa";
import { FaMobileScreenButton } from "react-icons/fa6";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { serverUrl } from "../App.jsx";
import { addMyOrder, clearCart } from "../redux/userSlice.js";
import { formatPrice } from "../utils/formatPrice";
import { ClipLoader } from "react-spinners";

function RecenterMap({ location }) {
  const map = useMap();
  useEffect(() => {
    if (location?.lat != null && location?.lon != null) {
      map.setView([location.lat, location.lon], 16, { animate: true });
    }
  }, [location?.lat, location?.lon, map]);
  return null;
}

function CheckOut() {
  const { location, address } = useSelector((state) => state.map);
  const { cartItems, totalAmount, userData } = useSelector((state) => state.user);
  const [addressInput, setAddressInput] = useState(address || "");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [placing, setPlacing] = useState(false);
  const [err, setErr] = useState("");
  const [feeConfig, setFeeConfig] = useState({ deliveryFee: 40, freeDeliveryThreshold: 500 });
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null); // { code, discount, message }
  const [couponMsg, setCouponMsg] = useState({ type: "", text: "" });
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [useWallet, setUseWallet] = useState(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();
  const apiKey = import.meta.env.VITE_GEOAPIKEY;

  useEffect(() => {
    axios
      .get(`${serverUrl}/api/order/payment-config`, { withCredentials: true })
      .then((res) => {
        if (res.data) {
          setFeeConfig({
            deliveryFee: res.data.deliveryFee ?? 40,
            freeDeliveryThreshold: res.data.freeDeliveryThreshold ?? 500,
          });
        }
      })
      .catch(() => {});
    axios
      .get(`${serverUrl}/api/coupon/available`, { withCredentials: true })
      .then((res) => setAvailableCoupons(res.data || []))
      .catch(() => {});
    axios
      .get(`${serverUrl}/api/features/rewards`, { withCredentials: true })
      .then((res) => setWalletBalance(Number(res.data?.walletBalance || 0)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (address) setAddressInput(address);
  }, [address]);

  const deliveryFee = totalAmount > feeConfig.freeDeliveryThreshold ? 0 : feeConfig.deliveryFee;
  const couponDiscount = appliedCoupon?.discount || 0;
  const preWalletTotal = Math.max(0, totalAmount + deliveryFee - couponDiscount);
  const walletDeduction = useWallet ? Number(Math.min(walletBalance, preWalletTotal).toFixed(2)) : 0;
  const amountWithDeliveryFee = Number(Math.max(0, preWalletTotal - walletDeduction).toFixed(2));

  const handleApplyCoupon = async (overrideCode) => {
    const code = String(overrideCode ?? couponInput).trim().toUpperCase();
    if (!code) return;
    setCouponMsg({ type: "", text: "" });
    try {
      const res = await axios.post(
        `${serverUrl}/api/coupon/apply`,
        { code, subtotal: totalAmount },
        { withCredentials: true }
      );
      setCouponInput(res.data.code);
      setAppliedCoupon(res.data);
      setCouponMsg({ type: "success", text: res.data.message });
    } catch (error) {
      setAppliedCoupon(null);
      setCouponMsg({
        type: "error",
        text: error?.response?.data?.message || "Invalid coupon code.",
      });
    }
  };

  const getAddressByLatLng = async (lat, lng) => {
    try {
      const result = await axios.get(
        `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lng}&format=json&apiKey=${apiKey}`
      );
      dispatch(setAddress(result?.data?.results?.[0]?.address_line2 || result?.data?.results?.[0]?.formatted || "Selected Location"));
    } catch (error) {
      console.log(error);
    }
  };

  const onDragEnd = (e) => {
    const { lat, lng } = e.target.getLatLng();
    dispatch(setLocation({ lat, lon: lng }));
    getAddressByLatLng(lat, lng);
  };

  const getCurrentLocation = () => {
    const lat = userData?.location?.coordinates?.[1];
    const lon = userData?.location?.coordinates?.[0];
    if (lat && lon) {
      dispatch(setLocation({ lat, lon }));
      getAddressByLatLng(lat, lon);
      return;
    }
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        dispatch(setLocation({ lat: pos.coords.latitude, lon: pos.coords.longitude }));
        getAddressByLatLng(pos.coords.latitude, pos.coords.longitude);
      });
    }
  };

  const getLatLngByAddress = async () => {
    if (!addressInput.trim()) return;
    try {
      const result = await axios.get(
        `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(addressInput)}&apiKey=${apiKey}`
      );
      const feature = result?.data?.features?.[0];
      if (!feature) {
        setErr("Address not found. Please try a more specific location.");
        return;
      }
      const { lat, lon } = feature.properties;
      setErr("");
      dispatch(setLocation({ lat, lon }));
    } catch {
      setErr("Unable to search address right now.");
    }
  };

  const openRazorpayWindow = (orderId, razorOrder) => {
    if (!window.Razorpay) {
      navigate(`/payment/${orderId}`);
      return;
    }
    const options = {
      key: import.meta.env.VITE_RAZORPAY_KEY_ID,
      amount: razorOrder.amount,
      currency: "INR",
      name: "Rebite",
      description: "Food Rescue Order",
      order_id: razorOrder.id,
      handler: async function (response) {
        try {
          const result = await axios.post(
            `${serverUrl}/api/order/verify-payment`,
            { razorpay_payment_id: response.razorpay_payment_id, orderId },
            { withCredentials: true }
          );
          dispatch(addMyOrder(result.data));
          dispatch(clearCart());
          navigate("/order-placed");
        } catch (error) {
          setErr(error?.response?.data?.message || "Payment verification failed.");
        }
      },
    };
    const rzp = new window.Razorpay(options);
    rzp.open();
  };

  const handlePlaceOrder = async () => {
    setErr("");
    if (!cartItems.length) {
      setErr("Your cart is empty.");
      return;
    }
    if (!addressInput.trim()) {
      setErr("Please enter a valid delivery address.");
      return;
    }
    if (location?.lat == null || location?.lon == null) {
      setErr("Please select your location on the map (or tap the GPS button).");
      return;
    }

    setPlacing(true);
    try {
      const result = await axios.post(
        `${serverUrl}/api/order/place-order`,
        {
          paymentMethod,
          fulfillmentType: "delivery",
          useWallet,
          couponCode: appliedCoupon?.code || "",
          deliveryAddress: {
            text: addressInput.trim(),
            latitude: location.lat,
            longitude: location.lon,
          },
          cartItems,
        },
        { withCredentials: true }
      );

      if (paymentMethod === "cod") {
        dispatch(addMyOrder(result.data));
        dispatch(clearCart());
        navigate("/order-placed");
      } else {
        const { orderId, razorOrder } = result.data;
        dispatch(clearCart());
        if (razorOrder) {
          openRazorpayWindow(orderId, razorOrder);
        } else {
          navigate(`/payment/${orderId}`);
        }
      }
    } catch (error) {
      setErr(error?.response?.data?.message || "Could not place order. Please try again.");
    } finally {
      setPlacing(false);
    }
  };

  const hasExpiredItems = cartItems?.some(
    (item) => item.isExpired || (item.expiresAt && new Date(item.expiresAt).getTime() <= Date.now())
  );

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center px-4 sm:px-6 py-6 sm:py-10">
      <div className="w-full max-w-2xl space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="p-2 bg-white hover:bg-gray-50 border border-gray-200 rounded-full cursor-pointer transition shadow-xs"
            onClick={() => navigate("/cart")}
            aria-label="Back to cart"
          >
            <IoIosArrowRoundBack size={26} className="text-orange-500" />
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Checkout</h1>
        </div>

        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs p-5 sm:p-8 space-y-7">
          {/* Location */}
          <section className="space-y-4">
            <h2 className="text-base sm:text-lg font-bold flex items-center gap-2 text-gray-800">
              <IoLocationSharp className="text-orange-500" /> Delivery Location
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                className="flex-1 min-w-0 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 text-gray-800"
                placeholder="Enter your delivery address..."
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
              />
              <button
                type="button"
                className="bg-orange-500 hover:bg-orange-600 text-white px-3.5 py-2.5 rounded-xl flex items-center justify-center cursor-pointer transition shrink-0"
                onClick={getLatLngByAddress}
                aria-label="Search address"
              >
                <IoSearchOutline size={18} />
              </button>
              <button
                type="button"
                className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2.5 rounded-xl flex items-center justify-center cursor-pointer transition shrink-0"
                onClick={getCurrentLocation}
                aria-label="Use current location"
              >
                <TbCurrentLocation size={18} />
              </button>
            </div>
            <div className="rounded-2xl border border-gray-200 overflow-hidden h-56 sm:h-64 bg-gray-50 flex items-center justify-center">
              {location?.lat != null && location?.lon != null ? (
                <MapContainer className="w-full h-full" center={[location.lat, location.lon]} zoom={16}>
                  <TileLayer
                    attribution="&copy; OpenStreetMap contributors"
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <RecenterMap location={location} />
                  <Marker position={[location.lat, location.lon]} draggable eventHandlers={{ dragend: onDragEnd }} />
                </MapContainer>
              ) : (
                <button
                  type="button"
                  onClick={getCurrentLocation}
                  className="text-xs font-bold text-orange-600 hover:underline cursor-pointer"
                >
                  Tap to detect your map location
                </button>
              )}
            </div>
          </section>

          {/* Delivery-Only Model Banner */}
          <div className="bg-orange-50/70 border border-orange-200 rounded-2xl px-4 py-3 text-xs text-orange-900 flex items-center justify-between gap-2">
            <div>
              <p className="font-extrabold">Hyperlocal Delivery Only • Ahmedabad &amp; Gandhinagar</p>
              <p className="text-[11px] text-orange-800/80">Every order is collected and delivered by a verified ReBite delivery partner.</p>
            </div>
          </div>

          {/* Payment Method */}
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-gray-800">Payment Method</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition cursor-pointer ${
                  paymentMethod === "cod" ? "border-orange-500 bg-orange-50/50" : "border-gray-200 hover:border-gray-300"
                }`}
                onClick={() => setPaymentMethod("cod")}
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-500 border border-orange-100 shrink-0">
                  <MdDeliveryDining className="text-xl" />
                </span>
                <div>
                  <p className="font-bold text-sm text-gray-800">Cash on Delivery</p>
                  <p className="text-xs text-gray-500">Pay when food arrives</p>
                </div>
              </button>
              <button
                type="button"
                className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition cursor-pointer ${
                  paymentMethod === "online" ? "border-orange-500 bg-orange-50/50" : "border-gray-200 hover:border-gray-300"
                }`}
                onClick={() => setPaymentMethod("online")}
              >
                <div className="flex -space-x-2 shrink-0">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-100 z-10">
                    <FaMobileScreenButton className="text-base" />
                  </span>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                    <FaCreditCard className="text-base" />
                  </span>
                </div>
                <div>
                  <p className="font-bold text-sm text-gray-800">UPI / Online</p>
                  <p className="text-xs text-gray-500">Fast & verified payment</p>
                </div>
              </button>
            </div>
          </section>

          {/* Coupon Codes */}
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-gray-800">Apply Coupon Code</h2>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Enter code (e.g. REBITE20)"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                className="flex-1 min-w-0 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-mono uppercase focus:outline-none focus:border-orange-500"
              />
              {appliedCoupon ? (
                <button
                  type="button"
                  onClick={() => { setAppliedCoupon(null); setCouponInput(""); setCouponMsg({ type: "", text: "" }); }}
                  className="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer shrink-0"
                >
                  Remove
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleApplyCoupon()}
                  className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer shrink-0"
                >
                  Apply
                </button>
              )}
            </div>
            {availableCoupons.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {availableCoupons.map((c) => (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => handleApplyCoupon(c.code)}
                    className="text-left bg-orange-50 hover:bg-orange-100 border border-dashed border-orange-300 rounded-xl px-3 py-1.5 cursor-pointer transition"
                  >
                    <p className="text-[11px] font-mono font-black text-orange-700">{c.code}</p>
                    <p className="text-[10px] text-gray-600">{c.description}</p>
                  </button>
                ))}
              </div>
            )}
            {couponMsg.text && (
              <p className={`text-xs font-bold ${couponMsg.type === "error" ? "text-red-600" : "text-emerald-600"}`}>
                {couponMsg.text}
              </p>
            )}
          </section>

          {/* Summary */}
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-gray-800">Order Summary</h2>
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 sm:p-5 space-y-3">
              {cartItems.map((item) => (
                <div key={item._id} className="flex justify-between text-sm text-gray-700 font-medium gap-2">
                  <span className="truncate">
                    {item.name} <span className="text-xs text-gray-400">× {item.quantity}</span>
                  </span>
                  <span className="shrink-0">₹{formatPrice((item.finalPrice ?? item.price) * item.quantity)}</span>
                </div>
              ))}
              <hr className="border-gray-200" />
              <div className="flex justify-between font-semibold text-sm text-gray-800">
                <span>Subtotal</span>
                <span>₹{formatPrice(totalAmount)}</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600">
                <span>Delivery Fee</span>
                <span className={`font-semibold ${deliveryFee === 0 ? "text-emerald-600" : "text-gray-800"}`}>
                  {deliveryFee === 0 ? "Free" : `₹${formatPrice(deliveryFee)}`}
                </span>
              </div>
              {walletBalance > 0 && (
                <label className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 cursor-pointer">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={useWallet}
                      onChange={(e) => setUseWallet(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    Use Wallet Cashback (Available: ₹{formatPrice(walletBalance)})
                  </span>
                  {walletDeduction > 0 && <span>-₹{formatPrice(walletDeduction)}</span>}
                </label>
              )}
              {couponDiscount > 0 && (
                <div className="flex justify-between text-sm text-emerald-700 font-bold">
                  <span>Coupon ({appliedCoupon?.code})</span>
                  <span>-₹{formatPrice(couponDiscount)}</span>
                </div>
              )}
              <hr className="border-gray-200" />
              <div className="flex justify-between text-lg sm:text-xl font-black text-orange-500">
                <span>Total Amount</span>
                <span>₹{formatPrice(amountWithDeliveryFee)}</span>
              </div>
            </div>
          </section>

          {hasExpiredItems && (
            <div className="bg-red-50 text-red-600 text-xs font-bold p-3.5 rounded-xl border border-red-200">
              One or more items in your cart have expired. Please return to cart and remove them.
            </div>
          )}

          {err && (
            <div className="bg-red-50 text-red-600 text-xs font-bold p-3.5 rounded-xl border border-red-200">
              {err}
            </div>
          )}

          <button
            type="button"
            disabled={hasExpiredItems || placing}
            className={`w-full py-3.5 rounded-xl font-bold uppercase tracking-wider text-sm shadow-xs transition flex items-center justify-center ${
              hasExpiredItems || placing
                ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                : "bg-orange-500 hover:bg-orange-600 text-white cursor-pointer"
            }`}
            onClick={handlePlaceOrder}
          >
            {placing ? (
              <ClipLoader size={18} color="white" />
            ) : paymentMethod === "cod" ? (
              "Confirm & Place Order"
            ) : (
              "Proceed to Pay"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default CheckOut;
