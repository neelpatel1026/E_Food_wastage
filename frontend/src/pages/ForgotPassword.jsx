import axios from "axios";
import React, { useState } from "react";
import { IoIosArrowRoundBack } from "react-icons/io";
import { MdEmail, MdLockOutline, MdPin, MdErrorOutline, MdCheckCircle } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import { serverUrl } from "../App.jsx";
import { ClipLoader } from "react-spinners";
import AuthLayout from "../components/AuthLayout.jsx";

const STEPS = [
  { id: 1, label: "Email" },
  { id: 2, label: "Verify OTP" },
  { id: 3, label: "Reset" },
];

function ForgotPassword() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setErr("");
    setInfo("");
    setLoading(true);
    try {
      const result = await axios.post(
        `${serverUrl}/api/auth/send-otp`,
        { email: email.trim() },
        { withCredentials: true }
      );
      setInfo(result.data?.message || "A verification code has been sent to your email.");
      setStep(2);
    } catch (error) {
      setErr(error?.response?.data?.message || "Unable to send OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setErr("");
    setInfo("");
    setLoading(true);
    try {
      await axios.post(
        `${serverUrl}/api/auth/verify-otp`,
        { email: email.trim(), otp: otp.trim() },
        { withCredentials: true }
      );
      setStep(3);
    } catch (error) {
      setErr(error?.response?.data?.message || "Invalid or expired OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setErr("");
    if (newPassword.length < 6) {
      setErr("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErr("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await axios.post(
        `${serverUrl}/api/auth/reset-password`,
        { email: email.trim(), newPassword },
        { withCredentials: true }
      );
      navigate("/signin");
    } catch (error) {
      setErr(error?.response?.data?.message || "Failed to reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We'll send a one-time code to your registered email address."
      footer={
        <button
          type="button"
          onClick={() => navigate("/signin")}
          className="inline-flex items-center gap-1 text-gray-600 hover:text-orange-600 font-bold cursor-pointer"
        >
          <IoIosArrowRoundBack size={20} /> Back to Sign In
        </button>
      }
    >
      {/* 3-Step Progress */}
      <div className="flex items-center justify-between mb-6">
        {STEPS.map((s, idx) => (
          <React.Fragment key={s.id}>
            <div className="flex items-center gap-1.5">
              <span
                className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center transition ${
                  step > s.id
                    ? "bg-emerald-500 text-white"
                    : step === s.id
                    ? "bg-orange-500 text-white"
                    : "bg-gray-100 text-gray-400"
                }`}
              >
                {step > s.id ? <MdCheckCircle size={14} /> : s.id}
              </span>
              <span className={`text-xs font-bold ${step === s.id ? "text-gray-900" : "text-gray-400"}`}>
                {s.label}
              </span>
            </div>
            {idx < STEPS.length - 1 && (
              <div className={`flex-1 h-px mx-2 ${step > s.id ? "bg-emerald-400" : "bg-gray-200"}`} />
            )}
          </React.Fragment>
        ))}
      </div>

      {info && (
        <div className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-700 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
          {info}
        </div>
      )}

      {step === 1 && (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <div>
            <label htmlFor="fp-email" className="block text-xs font-bold text-gray-700 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <MdEmail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none" />
              <input
                id="fp-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full h-11 pl-10 pr-4 text-sm rounded-xl border border-gray-300 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
              />
            </div>
          </div>

          {err && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
              <MdErrorOutline className="text-base shrink-0 mt-0.5" />
              <span>{err}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-bold text-sm shadow-sm transition flex justify-center items-center cursor-pointer"
          >
            {loading ? <ClipLoader size={18} color="white" /> : "Send Verification Code"}
          </button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div>
            <label htmlFor="fp-otp" className="block text-xs font-bold text-gray-700 mb-1.5">
              Verification Code
            </label>
            <div className="relative">
              <MdPin className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none" />
              <input
                id="fp-otp"
                type="text"
                inputMode="numeric"
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                required
                className="w-full h-11 pl-10 pr-4 text-sm font-mono tracking-widest rounded-xl border border-gray-300 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
              />
            </div>
          </div>

          {err && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
              <MdErrorOutline className="text-base shrink-0 mt-0.5" />
              <span>{err}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-bold text-sm shadow-sm transition flex justify-center items-center cursor-pointer"
          >
            {loading ? <ClipLoader size={18} color="white" /> : "Verify Code"}
          </button>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label htmlFor="fp-new" className="block text-xs font-bold text-gray-700 mb-1.5">
              New Password
            </label>
            <div className="relative">
              <MdLockOutline className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none" />
              <input
                id="fp-new"
                type="password"
                placeholder="At least 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                className="w-full h-11 pl-10 pr-4 text-sm rounded-xl border border-gray-300 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
              />
            </div>
          </div>

          <div>
            <label htmlFor="fp-confirm" className="block text-xs font-bold text-gray-700 mb-1.5">
              Confirm Password
            </label>
            <div className="relative">
              <MdLockOutline className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none" />
              <input
                id="fp-confirm"
                type="password"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="w-full h-11 pl-10 pr-4 text-sm rounded-xl border border-gray-300 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15"
              />
            </div>
          </div>

          {err && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
              <MdErrorOutline className="text-base shrink-0 mt-0.5" />
              <span>{err}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-bold text-sm shadow-sm transition flex justify-center items-center cursor-pointer"
          >
            {loading ? <ClipLoader size={18} color="white" /> : "Update Password"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}

export default ForgotPassword;
