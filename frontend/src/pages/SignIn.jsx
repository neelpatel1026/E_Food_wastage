import React, { useState } from "react";
import { FaRegEye, FaRegEyeSlash } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import { MdEmail, MdLockOutline, MdErrorOutline } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { serverUrl } from "../App.jsx";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "../firebase.js";
import { ClipLoader } from "react-spinners";
import { useDispatch } from "react-redux";
import { setUserData } from "../redux/userSlice.js";
import AuthLayout from "../components/AuthLayout.jsx";

function SignIn() {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const handleSignIn = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErr("Please enter your email address and password.");
      return;
    }
    setLoading(true);
    setErr("");
    try {
      const result = await axios.post(
        `${serverUrl}/api/auth/signin`,
        { email: email.trim(), password },
        { withCredentials: true }
      );
      dispatch(setUserData(result.data));
      navigate(result.data.role === "superAdmin" ? "/admin" : "/");
    } catch (error) {
      setErr(error?.response?.data?.message || "Unable to sign in. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setErr("");
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const { data } = await axios.post(
        `${serverUrl}/api/auth/google-auth`,
        { fullName: result.user.displayName, email: result.user.email },
        { withCredentials: true }
      );
      dispatch(setUserData(data));
      navigate(data.role === "superAdmin" ? "/admin" : "/");
    } catch (error) {
      setErr(error?.response?.data?.message || "Google sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to grab fresh surplus deals or manage your account."
      footer={
        <>
          New to Rebite?{" "}
          <button
            type="button"
            onClick={() => navigate("/signup")}
            className="text-orange-600 font-bold hover:underline cursor-pointer"
          >
            Create an account
          </button>
        </>
      }
    >
      {/* Google First for Fast Conversion */}
      <button
        type="button"
        onClick={handleGoogleAuth}
        disabled={loading}
        className="w-full h-11 flex items-center justify-center gap-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 active:scale-[0.99] transition text-sm font-semibold text-gray-800 cursor-pointer disabled:opacity-60 shadow-2xs"
      >
        <FcGoogle size={20} />
        <span>Continue with Google</span>
      </button>

      {/* Divider */}
      <div className="relative my-5 flex items-center">
        <div className="flex-1 border-t border-gray-200" />
        <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
          or sign in with email
        </span>
        <div className="flex-1 border-t border-gray-200" />
      </div>

      {/* Form */}
      <form onSubmit={handleSignIn} className="space-y-4">
        <div>
          <label htmlFor="signin-email" className="block text-xs font-bold text-gray-700 mb-1.5">
            Email Address
          </label>
          <div className="relative">
            <MdEmail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none" />
            <input
              id="signin-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full h-11 pl-10 pr-4 text-sm rounded-xl border border-gray-300 bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="signin-password" className="block text-xs font-bold text-gray-700">
              Password
            </label>
            <button
              type="button"
              onClick={() => navigate("/forgot-password")}
              className="text-xs font-semibold text-orange-600 hover:underline cursor-pointer"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <MdLockOutline className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none" />
            <input
              id="signin-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full h-11 pl-10 pr-10 text-sm rounded-xl border border-gray-300 bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15 transition"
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
          {loading ? <ClipLoader size={18} color="white" /> : "Sign In"}
        </button>
      </form>
    </AuthLayout>
  );
}

export default SignIn;
