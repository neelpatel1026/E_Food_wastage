import React from "react";
import authHero from "../assets/auth-hero.jpg";
import { FaLeaf, FaBolt, FaShieldAlt } from "react-icons/fa";

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left Editorial Brand Showcase (Desktop/Laptop) */}
      <aside className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-slate-950 flex-col justify-between p-10 xl:p-14 text-white">
        <img
          src={authHero}
          alt="Fresh surplus bakery, pizza, and grain bowls"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/45 to-slate-950/70" />

        {/* Brand Wordmark */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/30">
            <FaLeaf className="text-white text-lg" />
          </div>
          <div>
            <p className="text-xl font-black tracking-tight leading-none">Rebite</p>
            <p className="text-[11px] font-semibold text-orange-300 tracking-wide mt-0.5">
              Smart Food Rescue
            </p>
          </div>
        </div>

        {/* Hero Copy */}
        <div className="relative z-10 max-w-lg space-y-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-bold uppercase tracking-wider text-orange-300">
              <FaBolt size={10} /> Fresh meals • Short expiry deals
            </span>
            <h2 className="text-4xl xl:text-5xl font-black leading-[1.1] tracking-tight">
              Great food shouldn&apos;t end up in the bin.
            </h2>
            <p className="text-sm xl:text-base text-slate-200 leading-relaxed">
              Order fresh surplus dishes from trusted local kitchens before expiry — save up to 70% while cutting everyday food waste.
            </p>
          </div>

          {/* Proof Chips */}
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5">
              <p className="text-lg font-black text-orange-400">Up to 70%</p>
              <p className="text-[11px] font-medium text-slate-200 mt-0.5">Daily savings</p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5">
              <p className="text-lg font-black text-emerald-400">Live Timer</p>
              <p className="text-[11px] font-medium text-slate-200 mt-0.5">Expiry tracking</p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5">
              <p className="text-lg font-black text-white">Verified</p>
              <p className="text-[11px] font-medium text-slate-200 mt-0.5">Local kitchens</p>
            </div>
          </div>
        </div>

        {/* Bottom Trust Line */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-300 border-t border-white/15 pt-5">
          <span className="flex items-center gap-2 font-medium">
            <FaShieldAlt className="text-emerald-400" /> Secure checkout &amp; verified deliveries
          </span>
          <span className="text-slate-400">© {new Date().getFullYear()} Rebite</span>
        </div>
      </aside>

      {/* Right Auth Form Surface */}
      <main className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center items-center px-5 py-8 sm:px-10 bg-white relative">
        {/* Mobile/Tablet compact top hero strip */}
        <div className="w-full max-w-[420px]">
          {/* Mobile Brand Header */}
          <div className="flex items-center gap-2.5 mb-7 lg:hidden">
            <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center shadow-sm">
              <FaLeaf className="text-white text-base" />
            </div>
            <div>
              <p className="text-lg font-black text-gray-900 leading-none">Rebite</p>
              <p className="text-[10px] font-bold text-orange-500 uppercase tracking-wider mt-0.5">
                Smart Food Rescue
              </p>
            </div>
          </div>

          {/* Heading */}
          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">{title}</h1>
            {subtitle && <p className="text-sm text-gray-500 mt-1.5 leading-relaxed">{subtitle}</p>}
          </div>

          {children}

          {footer && <div className="mt-6 text-center text-sm text-gray-500">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

export default AuthLayout;
