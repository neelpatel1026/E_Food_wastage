import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaComments, FaPaperPlane, FaRobot, FaTimes } from "react-icons/fa";
import { useLanguage } from "../context/LanguageContext.jsx";

const QUICK_PROMPTS = [
  "Track my order",
  "How does safety cutoff work?",
  "Coupons & Wallet",
  "Bulk order / NGO donation",
  "Refund or food issue",
];

const getBotReply = (text) => {
  const q = text.toLowerCase();
  if (q.includes("track") || q.includes("order")) {
    return "Open 'Orders' in the top bar to live-track every order with OTP pickup & delivery verification. Tap any order to see its live status timeline.";
  }
  if (q.includes("safety") || q.includes("cutoff") || q.includes("expir")) {
    return "Every ReBite listing requires a 4-point food-safety checklist, storage instructions, and an automatic cutoff before its use-by deadline. Expired food can never be sold.";
  }
  if (q.includes("coupon") || q.includes("wallet") || q.includes("point") || q.includes("refer") || q.includes("cashback")) {
    return "Visit Rewards & Wallet (/rewards) to copy your referral code (₹50 cashback each!), redeem 100 loyalty points for ₹25 wallet cash, and apply wallet balance directly at checkout.";
  }
  if (q.includes("bulk") || q.includes("ngo") || q.includes("donat") || q.includes("event")) {
    return "For 10+ meal events, submit a Bulk Food Order request inside /rewards. Restaurant owners can also donate eligible surplus food directly to verified NGOs from the Owner Panel.";
  }
  if (q.includes("refund") || q.includes("issue") || q.includes("complaint") || q.includes("bad") || q.includes("support")) {
    return "We take food safety seriously. Please open Help & Complaints (/support) to submit a ticket — food-safety complaints trigger immediate admin review and business suspension if needed.";
  }
  if (q.includes("pickup") || q.includes("deliver") || q.includes("city") || q.includes("ahmedabad") || q.includes("gandhinagar")) {
    return "ReBite operates as a hyperlocal delivery-only marketplace in Ahmedabad & Gandhinagar. Every surplus order is collected and delivered by our registered delivery partners with OTP verification.";
  }
  if (q.includes("language") || q.includes("gujarati") || q.includes("hindi")) {
    return "You can switch ReBite anytime between English (EN), Hindi (हिंदी), and Gujarati (ગુજરાતી) using the language selector in the top navigation bar!";
  }
  return "I can help with order tracking, safety cutoffs, coupons, wallet/loyalty points, referrals, scheduled pickup, NGO donations, or bulk orders. For urgent issues, please open /support.";
};

function SupportChatbot() {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState(() => [
    { from: "bot", text: t("chatbotGreeting") },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    setMessages([{ from: "bot", text: t("chatbotGreeting") }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  const sendMessage = (raw) => {
    const text = String(raw ?? input).trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev,
      { from: "user", text },
      { from: "bot", text: getBotReply(text) },
    ]);
    setInput("");
  };

  return (
    <div className="fixed bottom-5 right-5 z-[998] flex flex-col items-end gap-2">
      {open && (
        <div className="w-[330px] sm:w-[360px] max-h-[470px] bg-white border border-gray-200 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
          <div className="bg-slate-900 text-white px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center">
                <FaRobot size={15} />
              </div>
              <div>
                <p className="text-xs font-extrabold leading-tight">ReBite Assistant</p>
                <p className="text-[10px] text-emerald-400 font-semibold">Online • Instant Help</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              aria-label="Close chatbot"
            >
              <FaTimes size={14} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-gray-50 max-h-72">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[82%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed font-medium ${
                    m.from === "user"
                      ? "bg-orange-500 text-white rounded-br-sm"
                      : "bg-white text-gray-800 border border-gray-200 rounded-bl-sm"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <div className="px-3 pt-2 pb-1 bg-white border-t border-gray-100 flex gap-1.5 overflow-x-auto scrollbar-hide">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendMessage(chip)}
                className="text-[10px] font-bold bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 px-2.5 py-1 rounded-full whitespace-nowrap cursor-pointer shrink-0"
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-2.5 bg-white flex items-center gap-2 border-t border-gray-100"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t("chatbotPlaceholder")}
              className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 outline-none focus:border-orange-500"
            />
            <button
              type="submit"
              className="p-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white cursor-pointer"
              aria-label="Send message"
            >
              <FaPaperPlane size={12} />
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate("/support");
            }}
            className="text-[10px] font-bold text-center text-gray-500 hover:text-orange-600 bg-gray-50 py-1.5 border-t border-gray-100 cursor-pointer"
          >
            Need a human? Open Support &amp; Complaints →
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="w-13 h-13 rounded-full bg-orange-500 hover:bg-orange-600 text-white shadow-xl flex items-center justify-center transition hover:scale-105 cursor-pointer"
        aria-label="Open ReBite support chatbot"
      >
        {open ? <FaTimes size={18} /> : <FaComments size={20} />}
      </button>
    </div>
  );
}

export default SupportChatbot;
