import React, { useEffect, useRef, useState } from "react";
import { FaLocationDot, FaPlus } from "react-icons/fa6";
import { IoIosSearch } from "react-icons/io";
import { FiBell, FiShoppingCart } from "react-icons/fi";
import { RxCross2 } from "react-icons/rx";
import { TbReceipt2 } from "react-icons/tb";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { serverUrl } from "../App.jsx";
import { setCurrentCity, setSearchItems, setUserData, clearCart } from "../redux/userSlice.js";
import { useNavigate } from "react-router-dom";
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "../context/LanguageContext.jsx";

const POPULAR_CITIES = ["Ahmedabad", "Gandhinagar"];

function Nav() {
  const { userData, currentCity, cartItems, searchItems, socket } = useSelector((state) => state.user);
  const { myShopData } = useSelector((state) => state.owner);

  const [showInfo, setShowInfo] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveToast, setLiveToast] = useState(null);
  const [showCityPicker, setShowCityPicker] = useState(false);
  const [cityInput, setCityInput] = useState("");
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [query, setQuery] = useState("");
  const [scrolled, setScrolled] = useState(false);

  const searchRef = useRef(null);
  const menuRef = useRef(null);
  const notifRef = useRef(null);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { lang, setLang, t, languages } = useLanguage();

  useEffect(() => {
    if (!userData?._id) return;
    axios
      .get(`${serverUrl}/api/notification`, { withCredentials: true })
      .then((res) => {
        setNotifications(res.data?.notifications || []);
        setUnreadCount(res.data?.unreadCount || 0);
      })
      .catch(() => {});
  }, [userData?._id]);

  useEffect(() => {
    if (!socket) return;
    const handleNotif = (notif) => {
      setNotifications((prev) => [notif, ...prev].slice(0, 30));
      setUnreadCount((c) => c + 1);
      setLiveToast(notif);
      setTimeout(() => setLiveToast((cur) => (cur?._id === notif?._id ? null : cur)), 5500);
      if (typeof window !== "undefined" && "Notification" in window && window.Notification.permission === "granted") {
        try {
          new window.Notification(notif.title, { body: notif.message });
        } catch {
          // ignore browser notification errors
        }
      }
    };
    socket.on("notification", handleNotif);
    return () => socket.off("notification", handleNotif);
  }, [socket]);

  const handleMarkAllRead = async () => {
    try {
      await axios.patch(`${serverUrl}/api/notification/read-all`, {}, { withCredentials: true });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSuggestions(false);
        setShowCityPicker(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowInfo(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifs(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectCity = (cityName) => {
    const cleaned = cityName.trim();
    if (!cleaned) return;
    dispatch(setCurrentCity(cleaned));
    setCityInput("");
    setShowCityPicker(false);
  };

  const handleLogOut = async () => {
    try {
      await axios.get(`${serverUrl}/api/auth/signout`, { withCredentials: true });
      dispatch(clearCart());
      dispatch(setUserData(null));
      navigate("/signin");
    } catch (error) {
      console.log(error);
    }
  };

  // Debounced search (food items + restaurants)
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || !currentCity) {
      dispatch(setSearchItems(null));
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const result = await axios.get(
          `${serverUrl}/api/item/search-items?query=${encodeURIComponent(trimmed)}&city=${encodeURIComponent(currentCity)}`,
          { withCredentials: true }
        );
        dispatch(setSearchItems(result.data));
        setShowSuggestions(true);
      } catch (error) {
        console.log(error);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, currentCity, dispatch]);

  const handleSelectItem = (item) => {
    setShowSuggestions(false);
    setShowMobileSearch(false);
    setQuery("");
    if (item?.shop?._id) {
      navigate(`/shop/${item.shop._id}`);
    }
  };

  const totalCartCount = cartItems.reduce((sum, i) => sum + (i.quantity || 1), 0);

  return (
    <header
      className={`w-full fixed top-0 left-0 right-0 z-[999] bg-white border-b border-gray-200 transition-all duration-300 ${
        scrolled ? "h-16 shadow-md" : "h-20 shadow-xs"
      }`}
    >
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-6">
        {/* Logo */}
        <button
          type="button"
          className="text-2xl sm:text-3xl font-extrabold tracking-tight text-orange-500 hover:scale-105 transition shrink-0 cursor-pointer"
          onClick={() => navigate("/")}
        >
          Rebite
        </button>

        {/* Desktop & Tablet Search + City Picker */}
        {userData?.role === "user" && (
          <div ref={searchRef} className="relative hidden md:flex flex-1 max-w-xl">
            <div className="flex w-full h-11 bg-gray-50 border border-gray-200 rounded-full items-center gap-3 px-4 text-gray-700 transition focus-within:bg-white focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100">
              <button
                type="button"
                onClick={() => setShowCityPicker((prev) => !prev)}
                className="flex items-center gap-1.5 border-r border-gray-200 pr-3 shrink-0 hover:text-orange-600 transition cursor-pointer"
                title="Change city"
              >
                <FaLocationDot className="text-orange-500" size={14} />
                <span className="font-semibold text-xs max-w-[110px] truncate">
                  {currentCity || "Select City"}
                </span>
              </button>
              <IoIosSearch className="text-gray-400 shrink-0" size={18} />
              <input
                type="text"
                placeholder={t("searchPlaceholder")}
                className="w-full outline-none bg-transparent text-sm text-gray-800 placeholder-gray-400"
                value={query}
                onFocus={() => query.trim() && setShowSuggestions(true)}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => { setQuery(""); dispatch(setSearchItems(null)); }}
                  className="text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  <RxCross2 size={16} />
                </button>
              )}
            </div>

            {/* City Selector Popover */}
            <AnimatePresence>
              {showCityPicker && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="absolute top-13 left-0 w-72 bg-white rounded-2xl shadow-2xl border border-gray-100 p-4 space-y-3 z-50"
                >
                  <p className="text-xs font-extrabold text-gray-900">Select City</p>
                  <form
                    onSubmit={(e) => { e.preventDefault(); handleSelectCity(cityInput); }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={cityInput}
                      onChange={(e) => setCityInput(e.target.value)}
                      placeholder="Enter city name..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-gray-200 text-xs outline-none focus:border-orange-500"
                    />
                    <button
                      type="submit"
                      className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      Set
                    </button>
                  </form>
                  <div className="flex flex-wrap gap-1.5">
                    {POPULAR_CITIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => handleSelectCity(c)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                          currentCity?.toLowerCase() === c.toLowerCase()
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-orange-50 hover:border-orange-200"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {showSuggestions && query.trim() && searchItems && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="absolute top-13 left-0 right-0 bg-white text-gray-800 shadow-2xl rounded-2xl p-2 flex flex-col gap-1 max-h-72 overflow-y-auto border border-gray-100"
                >
                  {searchItems.length === 0 ? (
                    <div className="text-gray-400 text-xs p-3 text-center">No matching food or restaurants found in {currentCity}.</div>
                  ) : (
                    searchItems.map((item) => (
                      <button
                        type="button"
                        key={item._id}
                        className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-orange-50 cursor-pointer transition text-left"
                        onClick={() => handleSelectItem(item)}
                      >
                        <img src={item.image} alt={item.name} className="w-10 h-10 object-cover rounded-lg shrink-0" />
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="font-semibold text-sm text-gray-800 truncate">{item.name}</span>
                          <span className="text-xs text-gray-400 truncate">
                            {item.shop?.name || item.category}
                          </span>
                        </div>
                        <span className="text-xs font-extrabold text-orange-500 shrink-0">
                          ₹{item.finalPrice ?? item.price}
                        </span>
                      </button>
                    ))
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
          {/* Mobile Search Toggle */}
          {userData?.role === "user" && (
            <button
              type="button"
              onClick={() => setShowMobileSearch((prev) => !prev)}
              className="md:hidden p-2 rounded-full bg-gray-50 hover:bg-gray-100 text-gray-700 cursor-pointer"
              aria-label="Toggle search"
            >
              {showMobileSearch ? <RxCross2 size={20} /> : <IoIosSearch size={20} />}
            </button>
          )}

          {/* Notifications Bell */}
          {userData && (
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setShowNotifs((prev) => !prev)}
                className="relative cursor-pointer hover:scale-105 transition p-2 bg-gray-50 hover:bg-gray-100 rounded-full text-gray-700"
                aria-label="Notifications"
              >
                <FiBell size={19} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] font-black rounded-full min-w-[17px] h-[17px] px-1 flex items-center justify-center border border-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              <AnimatePresence>
                {showNotifs && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="absolute top-12 right-0 w-72 sm:w-80 bg-white text-gray-800 shadow-2xl rounded-2xl border border-gray-100 overflow-hidden z-50"
                  >
                    <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                      <span className="text-xs font-extrabold text-gray-900">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-[10px] font-bold text-orange-600 hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-gray-50">
                      {notifications.length === 0 ? (
                        <p className="text-xs text-gray-400 text-center py-6">No notifications yet.</p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n._id}
                            type="button"
                            onClick={() => {
                              setShowNotifs(false);
                              if (!n.isRead) {
                                axios.patch(`${serverUrl}/api/notification/${n._id}/read`, {}, { withCredentials: true }).catch(() => {});
                                setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
                                setUnreadCount((c) => Math.max(0, c - 1));
                              }
                              if (n.link) navigate(n.link);
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-orange-50/60 transition cursor-pointer ${
                              !n.isRead ? "bg-orange-50/30" : "bg-white"
                            }`}
                          >
                            <p className="text-xs font-bold text-gray-900">{n.title}</p>
                            <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">{n.message}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Customer Cart */}
          {userData?.role === "user" && (
            <button
              type="button"
              className="relative cursor-pointer hover:scale-105 transition p-2 bg-gray-50 hover:bg-gray-100 rounded-full text-gray-700"
              onClick={() => navigate("/cart")}
              aria-label="Open cart"
            >
              <FiShoppingCart size={20} />
              {totalCartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-orange-500 text-white text-[10px] font-extrabold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center border border-white">
                  {totalCartCount}
                </span>
              )}
            </button>
          )}

          {/* Language Switcher (EN / HI / GU) */}
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            aria-label="Language"
            className="bg-gray-50 border border-gray-200 rounded-xl px-2 py-1.5 text-[11px] font-bold text-gray-700 outline-none cursor-pointer"
          >
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>

          {/* Customer Orders button on desktop/tablet */}
          {userData?.role === "user" && (
            <div className="hidden lg:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigate("/impact")}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition cursor-pointer"
              >
                {t("impact")}
              </button>
              <button
                type="button"
                onClick={() => navigate("/rewards")}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-orange-50 hover:bg-orange-100 text-orange-700 transition cursor-pointer"
              >
                {t("rewards")}
              </button>
            </div>
          )}
          {userData?.role === "user" && (
            <button
              type="button"
              onClick={() => navigate("/my-orders")}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition cursor-pointer"
            >
              <TbReceipt2 size={16} />
              <span>{t("orders")}</span>
            </button>
          )}

          {/* Owner Actions */}
          {userData?.role === "owner" && myShopData && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white shadow-xs transition cursor-pointer"
                onClick={() => navigate("/add-item")}
              >
                <FaPlus size={13} />
                <span className="hidden sm:inline">Add Food</span>
              </button>
              <button
                type="button"
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition cursor-pointer"
                onClick={() => navigate("/my-orders")}
              >
                <TbReceipt2 size={16} />
                <span className="hidden sm:inline">Orders</span>
              </button>
            </div>
          )}

          {/* Profile Avatar & Dropdown */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center hover:scale-105 transition-transform bg-orange-500 text-white font-extrabold shadow-sm cursor-pointer text-sm"
              onClick={() => setShowInfo((prev) => !prev)}
            >
              {userData?.fullName?.slice(0, 1).toUpperCase() || "U"}
            </button>

            <AnimatePresence>
              {showInfo && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="absolute top-12 right-0 w-56 bg-white text-gray-800 shadow-2xl rounded-2xl p-4 flex flex-col gap-2.5 border border-gray-100"
                >
                  <div>
                    <div className="font-bold text-gray-900 text-sm truncate">{userData?.fullName}</div>
                    <div className="text-[11px] text-gray-400 truncate">{userData?.email}</div>
                    <div className="text-[10px] font-bold text-orange-500 uppercase mt-1">{userData?.role}</div>
                  </div>
                  <hr className="border-gray-100" />
                  <button
                    type="button"
                    className="text-left text-gray-700 text-sm font-medium cursor-pointer hover:text-orange-500 transition"
                    onClick={() => { setShowInfo(false); navigate("/profile"); }}
                  >
                    {t("myProfile")}
                  </button>
                  <button
                    type="button"
                    className="text-left text-emerald-700 text-sm font-medium cursor-pointer hover:text-emerald-800 transition"
                    onClick={() => { setShowInfo(false); navigate("/impact"); }}
                  >
                    {t("impact")} Dashboard
                  </button>
                  <button
                    type="button"
                    className="text-left text-orange-600 text-sm font-medium cursor-pointer hover:text-orange-700 transition"
                    onClick={() => { setShowInfo(false); navigate("/rewards"); }}
                  >
                    {t("rewards")} &amp; Wallet
                  </button>
                  {userData?.role === "user" && (
                    <button
                      type="button"
                      className="text-left text-gray-700 text-sm font-medium cursor-pointer hover:text-orange-500 transition"
                      onClick={() => { setShowInfo(false); navigate("/my-orders"); }}
                    >
                      {t("orders")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="text-left text-gray-700 text-sm font-medium cursor-pointer hover:text-orange-500 transition"
                    onClick={() => { setShowInfo(false); navigate("/support"); }}
                  >
                    {t("helpSupport")}
                  </button>
                  {userData?.role === "superAdmin" && (
                    <button
                      type="button"
                      className="text-left text-gray-700 text-sm font-semibold cursor-pointer hover:text-orange-500 transition"
                      onClick={() => { setShowInfo(false); navigate("/admin"); }}
                    >
                      {t("adminConsole")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="text-left text-red-500 text-sm font-semibold cursor-pointer hover:text-red-600 transition"
                    onClick={handleLogOut}
                  >
                    {t("logout")}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Mobile Search Drawer */}
      <AnimatePresence>
        {showMobileSearch && userData?.role === "user" && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="md:hidden bg-white border-b border-gray-200 shadow-lg px-4 py-3 space-y-2"
          >
            <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
              <FaLocationDot className="text-orange-500 shrink-0" size={14} />
              <span className="text-xs font-semibold text-gray-600 truncate max-w-[90px] border-r border-gray-200 pr-2">
                {currentCity || "City"}
              </span>
              <IoIosSearch className="text-gray-400 shrink-0" size={18} />
              <input
                type="text"
                autoFocus
                placeholder="Search food..."
                className="w-full outline-none bg-transparent text-sm text-gray-800"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            {query.trim() && searchItems && (
              <div className="max-h-60 overflow-y-auto space-y-1">
                {searchItems.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-2">No food found.</p>
                ) : (
                  searchItems.map((item) => (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => handleSelectItem(item)}
                      className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-orange-50 text-left"
                    >
                      <img src={item.image} alt={item.name} className="w-10 h-10 object-cover rounded-lg" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-800 truncate">{item.name}</p>
                        <p className="text-xs text-gray-400 truncate">{item.shop?.name || item.category}</p>
                      </div>
                      <span className="text-xs font-extrabold text-orange-500">₹{item.finalPrice ?? item.price}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Real-time Notification Toast */}
      <AnimatePresence>
        {liveToast && (
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            className="fixed top-20 right-4 z-[1000] max-w-xs w-full bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 p-4 flex items-start gap-3"
          >
            <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center shrink-0">
              <FiBell size={14} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold">{liveToast.title}</p>
              <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{liveToast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Dismiss notification"
            >
              <RxCross2 size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export default Nav;
