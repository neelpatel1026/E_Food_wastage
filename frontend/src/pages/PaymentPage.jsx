import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { serverUrl } from "../App.jsx";
import { IoIosArrowRoundBack } from "react-icons/io";
import { FaQrcode, FaMobileAlt, FaMoneyBillWave } from "react-icons/fa";
import { ClipLoader } from "react-spinners";
import { formatPrice } from "../utils/formatPrice";

function PaymentPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState(null);
  const [paymentConfig, setPaymentConfig] = useState({
    isRazorpayAvailable: false,
    upiId: "rebite@upi",
    upiQrCode: "",
  });

  const [selectedMethod, setSelectedMethod] = useState("upi_qr");
  const [utrNumber, setUtrNumber] = useState("");
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchOrderAndConfig = async () => {
      try {
        const [orderRes, configRes] = await Promise.all([
          axios.get(`${serverUrl}/api/order/get-order-by-id/${orderId}`, { withCredentials: true }),
          axios.get(`${serverUrl}/api/order/payment-config`, { withCredentials: true }),
        ]);
        setOrder(orderRes.data);
        setPaymentConfig(configRes.data);
      } catch (err) {
        setError(err?.response?.data?.message || "Failed to load order details.");
      } finally {
        setLoading(false);
      }
    };
    fetchOrderAndConfig();
  }, [orderId]);

  const handleCopyUPI = () => {
    navigator.clipboard?.writeText(paymentConfig.upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Screenshot must be under 5MB.");
      return;
    }
    setError("");
    setScreenshotFile(file);
    setScreenshotPreview(URL.createObjectURL(file));
  };

  const handleSubmitManualPayment = async (e) => {
    e.preventDefault();
    setError("");

    if (!/^\d{12}$/.test(utrNumber)) {
      setError("Please enter a valid 12-digit UPI UTR reference number.");
      return;
    }
    if (!screenshotFile) {
      setError("Please upload your payment confirmation screenshot.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("image", screenshotFile);
      const uploadRes = await axios.post(`${serverUrl}/api/order/upload-screenshot`, formData, {
        withCredentials: true,
      });

      await axios.post(
        `${serverUrl}/api/order/submit-manual-payment/${orderId}`,
        { paymentUTR: utrNumber, paymentScreenshot: uploadRes.data.screenshotUrl },
        { withCredentials: true }
      );
      navigate("/order-placed");
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to submit payment verification.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchToCod = async () => {
    setError("");
    setSubmitting(true);
    try {
      await axios.post(`${serverUrl}/api/order/switch-to-cod/${orderId}`, {}, { withCredentials: true });
      navigate("/order-placed");
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to switch order to Cash on Delivery.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA]">
        <ClipLoader size={40} color="#F97316" />
      </div>
    );
  }

  const amount = order?.totalAmount || 0;
  const qrImageUrl =
    paymentConfig.upiQrCode ||
    `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=upi%3A%2F%2Fpay%3Fpa%3D${encodeURIComponent(
      paymentConfig.upiId
    )}%26pn%3DRebite%26am%3D${amount}%26cu%3DINR`;

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center px-4 sm:px-6 py-6 sm:py-10">
      <div className="w-full max-w-4xl space-y-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="cursor-pointer p-2 bg-white rounded-full border border-gray-200 shadow-xs hover:scale-105 transition"
            onClick={() => navigate("/my-orders")}
            aria-label="Back to orders"
          >
            <IoIosArrowRoundBack size={26} className="text-orange-500" />
          </button>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900">Complete Payment</h1>
        </div>

        <div className="bg-white border border-gray-200 shadow-xs rounded-3xl p-5 sm:p-8 flex flex-col md:flex-row gap-6 md:gap-8">
          {/* Method Selection */}
          <div className="flex-1 space-y-4">
            <p className="text-xs text-gray-500 font-medium">
              Order #{String(orderId).slice(-6).toUpperCase()} — Choose how you&apos;d like to pay:
            </p>
            <div className="grid grid-cols-1 gap-3">
              {[
                { id: "upi_qr", name: "Scan UPI QR Code", icon: <FaQrcode />, desc: "GPay, PhonePe, Paytm, BHIM" },
                { id: "upi_id", name: "Pay via UPI ID", icon: <FaMobileAlt />, desc: "Copy platform UPI ID & pay" },
                { id: "cod", name: "Switch to Cash on Delivery", icon: <FaMoneyBillWave />, desc: "Pay in cash at your doorstep" },
              ].map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setSelectedMethod(m.id)}
                  className={`flex items-start gap-4 p-4 border rounded-2xl text-left cursor-pointer transition ${
                    selectedMethod === m.id
                      ? "border-orange-500 bg-orange-50/40 shadow-xs"
                      : "border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <div
                    className={`p-3 rounded-xl border shrink-0 ${
                      selectedMethod === m.id
                        ? "bg-orange-50 border-orange-200 text-orange-500"
                        : "bg-gray-50 border-gray-200 text-gray-500"
                    }`}
                  >
                    {m.icon}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-800">{m.name}</h3>
                    <p className="text-xs text-gray-400 mt-0.5">{m.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Payment Details */}
          <div className="flex-1 border-t md:border-t-0 md:border-l border-gray-200 pt-6 md:pt-0 md:pl-8 space-y-5">
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 flex justify-between items-center">
              <span className="text-sm font-bold text-gray-700">Amount Payable</span>
              <span className="text-2xl font-black text-orange-500">₹{formatPrice(amount)}</span>
            </div>

            {selectedMethod === "cod" ? (
              <div className="text-center p-5 space-y-4">
                <h3 className="font-bold text-gray-900 text-base">Pay Cash on Delivery</h3>
                <p className="text-xs text-gray-500">
                  Convert this order to Cash on Delivery and pay when your food arrives.
                </p>
                {error && <p className="text-red-500 text-xs font-bold">{error}</p>}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSwitchToCod}
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white py-3.5 rounded-xl font-bold uppercase tracking-wider text-sm transition cursor-pointer flex justify-center"
                >
                  {submitting ? <ClipLoader size={18} color="white" /> : "Confirm Cash on Delivery"}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitManualPayment} className="space-y-5">
                {selectedMethod === "upi_qr" && (
                  <div className="flex flex-col items-center p-4 border border-gray-200 rounded-2xl bg-white space-y-2">
                    <img src={qrImageUrl} alt="UPI QR Code" className="w-44 h-44 object-contain" />
                    <p className="text-[10px] text-gray-400 font-bold uppercase">Scan & pay exact amount</p>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-gray-700">Platform UPI ID</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      value={paymentConfig.upiId}
                      className="flex-1 min-w-0 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-mono text-gray-700 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCopyUPI}
                      className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer shrink-0"
                    >
                      {copied ? "Copied!" : "Copy"}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-gray-700">12-Digit UTR / Transaction ID</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter 12-digit transaction ID"
                    value={utrNumber}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (/^\d*$/.test(val) && val.length <= 12) setUtrNumber(val);
                    }}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-gray-700">Payment Screenshot</label>
                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-2xl px-4 py-5 cursor-pointer hover:border-orange-500 bg-gray-50/50 transition">
                    <span className="text-[11px] font-bold text-orange-500 uppercase tracking-wide">
                      {screenshotFile ? "Change Screenshot" : "Tap to Upload Screenshot"}
                    </span>
                    <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                  </label>
                  {screenshotPreview && (
                    <img
                      src={screenshotPreview}
                      alt="Screenshot Preview"
                      className="w-full h-32 object-contain rounded-xl mt-2 border border-gray-200 bg-gray-50"
                    />
                  )}
                </div>

                {error && <p className="text-red-500 text-center text-xs font-bold">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white py-3.5 rounded-xl font-bold uppercase tracking-wider text-sm transition flex justify-center items-center cursor-pointer"
                >
                  {submitting ? <ClipLoader size={18} color="white" /> : "Submit Payment Proof"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default PaymentPage;
