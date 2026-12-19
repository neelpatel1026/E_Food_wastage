import React, { useState } from "react";
import { FaRegEye, FaRegEyeSlash } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import {
  MdPersonOutline,
  MdEmail,
  MdLockOutline,
  MdPhone,
  MdErrorOutline,
  MdShoppingBag,
  MdStorefront,
  MdDeliveryDining,
} from "react-icons/md";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { serverUrl } from "../App.jsx";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "../firebase.js";
import { ClipLoader } from "react-spinners";
import { useDispatch } from "react-redux";
import { setUserData } from "../redux/userSlice.js";
import AuthLayout from "../components/AuthLayout.jsx";

const ROLE_OPTIONS = [
  { id: "user", label: "Customer", desc: "Order deals", icon: <MdShoppingBag size={18} /> },
  { id: "owner", label: "Partner", desc: "List food", icon: <MdStorefront size={18} /> },
  { id: "deliveryBoy", label: "Rider", desc: "Deliver", icon: <MdDeliveryDining size={18} /> },
];

function SignUp() {
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState("user");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mobile, setMobile] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const handleSignUp = async (e) => {
    e.preventDefault();
    setErr("");
    if (mobile.trim().length < 10) {
      setErr("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (password.length < 6) {
      setErr("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const result = await axios.post(
        `${serverUrl}/api/auth/signup`,
        { fullName: fullName.trim(), email: email.trim(), password, mobile: mobile.trim(), role },
        { withCredentials: true }
      );
      dispatch(setUserData(result.data));
      navigate(result.data.role === "superAdmin" ? "/admin" : "/");
    } catch (error) {
      setErr(error?.response?.data?.message || "Unable to create account. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    if (!mobile.trim() || mobile.trim().length < 10) {
      setErr("Enter your 10-digit mobile number first to continue with Google.");
      return;
    }
    setErr("");
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const { data } = await axios.post(
        `${serverUrl}/api/auth/google-auth`,
        {
          fullName: result.user.displayName,
          email: result.user.email,
          role,
          mobile: mobile.trim(),
        },
        { withCredentials: true }
      );
      dispatch(setUserData(data));
      navigate(data.role === "superAdmin" ? "/admin" : "/");
    } catch (error) {
      setErr(error?.response?.data?.message || "Google sign-up failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join thousands rescuing fresh meals from local restaurants."
      footer={
        <>
          Already have an account?{" "}
          <button
            type="button"
            onClick={() => navigate("/signin")}
            className="text-orange-600 font-bold hover:underline cursor-pointer"
          >
            Sign in
          </button>
        </>
      }
    >
      <form onSubmit={handleSignUp} className="space-y-3.5">
        {/* Role Selector Cards */}
        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1.5">I want to join as</label>
          <div className="grid grid-cols-3 gap-2">
            {ROLE_OPTIONS.map((opt) => {
              const active = role === opt.id;
              return (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => setRole(opt.id)}
                  className={`flex flex-col items-center justify-center rounded-xl border py-2.5 px-1 transition cursor-pointer ${
                    active
                      ? "border-orange-500 bg-orange-50 text-orange-600 ring-2 ring-orange-500/15"
                      : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {opt.icon}
                  <span className="text-xs font-bold mt-1">{opt.label}</span>
                  <span className={`text-[10px] ${active ? "text-orange-500" : "text-gray-400"}`}>
                    {opt.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Full Name */}
        <div>
          <label htmlFor="signup-name" className="block text-xs font-bold text-gray-700 mb-1">
            Full Name
          </label>
          <div className="relative">
            <MdPersonOutline className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none" />
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder="Neel Patel"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="w-full h-10.5 pl-10 pr-4 text-sm rounded-xl border border-gray-300 bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition"
            />
          </div>
        </div>

        {/* Email */}
        <div>
          <label htmlFor="signup-email" className="block text-xs font-bold text-gray-700 mb-1">
            Email Address
          </label>
          <div className="relative">
            <MdEmail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none" />
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full h-10.5 pl-10 pr-4 text-sm rounded-xl border border-gray-300 bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition"
            />
          </div>
        </div>

        {/* Mobile */}
        <div>
          <label htmlFor="signup-mobile" className="block text-xs font-bold text-gray-700 mb-1">
            Mobile Number
          </label>
          <div className="relative flex items-center">
            <MdPhone className="absolute left-3.5 text-gray-400 text-lg pointer-events-none" />
            <input
              id="signup-mobile"
              type="tel"
              autoComplete="tel"
              placeholder="10-digit mobile number"
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 12))}
              required
              className="w-full h-10.5 pl-10 pr-4 text-sm rounded-xl border border-gray-300 bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition"
            />
          </div>
        </div>

        {/* Password */}
        <div>
          <label htmlFor="signup-password" className="block text-xs font-bold text-gray-700 mb-1">
            Password
          </label>
          <div className="relative">
            <MdLockOutline className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none" />
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full h-10.5 pl-10 pr-10 text-sm rounded-xl border border-gray-300 bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <FaRegEyeSlash size={16} /> : <FaRegEye size={16} />}
            </button>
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
          className="w-full h-11 rounded-xl bg-orange-500 hover:bg-orange-600 active:scale-[0.99] text-white font-bold text-sm shadow-sm shadow-orange-500/25 transition flex items-center justify-center cursor-pointer disabled:opacity-60"
        >
          {loading ? <ClipLoader size={18} color="white" /> : "Create Account"}
        </button>
      </form>

      {/* Divider */}
      <div className="relative my-4 flex items-center">
        <div className="flex-1 border-t border-gray-200" />
        <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400">or</span>
        <div className="flex-1 border-t border-gray-200" />
      </div>

      <button
        type="button"
        onClick={handleGoogleAuth}
        disabled={loading}
        className="w-full h-10.5 flex items-center justify-center gap-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 active:scale-[0.99] transition text-sm font-semibold text-gray-800 cursor-pointer disabled:opacity-60"
      >
        <FcGoogle size={20} />
        <span>Sign up with Google</span>
      </button>

      <p className="mt-4 text-center text-[11px] text-gray-400 leading-relaxed">
        By creating an account, you agree to Rebite&apos;s Terms of Service and Privacy Policy.
      </p>
    </AuthLayout>
  );
}

export default SignUp;
