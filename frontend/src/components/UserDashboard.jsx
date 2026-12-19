import React, { useMemo, useRef, useState, useEffect } from "react";
import Nav from "./Nav.jsx";
import { categories } from "../category.js";
import CategoryCard from "./CategoryCard.jsx";
import { FaCircleChevronLeft, FaCircleChevronRight } from "react-icons/fa6";
import { FaBolt, FaHeart, FaLeaf, FaMapMarkerAlt, FaArrowRight, FaRegHeart, FaStar } from "react-icons/fa";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { serverUrl } from "../App.jsx";
import { setUserData } from "../redux/userSlice.js";
import FoodCard from "./FoodCard.jsx";
import FloatingCartBar from "./FloatingCartBar.jsx";
import { useNavigate } from "react-router-dom";
import { calculateDistanceKm } from "../utils/foodSafety.js";
import { useLanguage } from "../context/LanguageContext.jsx";

function UserDashboard() {
  const { userData, currentCity, shopInMyCity, itemsInMyCity, searchItems } = useSelector((state) => state.user);
  const { location } = useSelector((state) => state.map);

  const cateScrollRef = useRef(null);
  const dealsSectionRef = useRef(null);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { t } = useLanguage();
  const [nearbyItems, setNearbyItems] = useState([]);
  const [nearbyRadius, setNearbyRadius] = useState(5);

  useEffect(() => {
    if (location?.lat == null || location?.lon == null) return;
    axios
      .get(
        `${serverUrl}/api/features/nearby-items?lat=${location.lat}&lon=${location.lon}&radiusKm=${nearbyRadius}`,
        { withCredentials: true }
      )
      .then((res) => setNearbyItems(res.data || []))
      .catch(() => setNearbyItems([]));
  }, [location?.lat, location?.lon, nearbyRadius]);

  const [showLeftCateButton, setShowLeftCateButton] = useState(false);
  const [showRightCateButton, setShowRightCateButton] = useState(false);

  const [activeCategory, setActiveCategory] = useState("All");
  const [dietFilter, setDietFilter] = useState("all"); // all | veg | non veg
  const [priceFilter, setPriceFilter] = useState("all"); // all | 50 | 100 | 200
  const [distanceFilter, setDistanceFilter] = useState("all"); // all | 2 | 5 | 10
  const [favOnly, setFavOnly] = useState(false);
  const [endingSoonOnly, setEndingSoonOnly] = useState(false);
  const [highDiscountOnly, setHighDiscountOnly] = useState(false);
  const [sortBy, setSortBy] = useState("urgent"); // urgent | discount | price_asc | rating | distance
  const [now] = useState(() => Date.now());

  const favoriteIds = useMemo(
    () => new Set((userData?.favoriteShops || []).map((id) => String(id))),
    [userData?.favoriteShops]
  );

  const handleToggleFavorite = async (e, shopId) => {
    e.stopPropagation();
    try {
      const res = await axios.post(
        `${serverUrl}/api/user/favorites/${shopId}`,
        {},
        { withCredentials: true }
      );
      if (res.data?.user) dispatch(setUserData(res.data.user));
    } catch (error) {
      console.log(error);
    }
  };

  const shopDistanceMap = useMemo(() => {
    const map = {};
    (shopInMyCity || []).forEach((s) => {
      if (s.location?.coordinates?.length === 2) {
        map[String(s._id)] = calculateDistanceKm(
          location?.lat,
          location?.lon,
          s.location.coordinates[1],
          s.location.coordinates[0]
        );
      }
    });
    return map;
  }, [shopInMyCity, location?.lat, location?.lon]);

  const allItems = useMemo(() => itemsInMyCity || [], [itemsInMyCity]);

  // Urgent Flash Deals (expiring within 2 hours, not expired, in stock)
  const flashDeals = useMemo(() => {
    const twoHoursMs = 2 * 60 * 60 * 1000;
    return allItems
      .filter((item) => {
        if (item.isExpired || item.isPastCutoff || item.stock <= 0 || !item.expiresAt) return false;
        const remaining = new Date(item.expiresAt).getTime() - now;
        return remaining > 0 && remaining <= twoHoursMs;
      })
      .sort((a, b) => new Date(a.expiresAt) - new Date(b.expiresAt));
  }, [allItems, now]);

  const activeDealsCount = useMemo(
    () => allItems.filter((i) => !i.isExpired && !i.isPastCutoff && i.stock > 0).length,
    [allItems]
  );

  // Compute shop badges (deal count & highest discount)
  const shopMetaMap = useMemo(() => {
    const map = {};
    allItems.forEach((item) => {
      if (item.isExpired || item.stock <= 0) return;
      const id = typeof item.shop === "object" ? item.shop?._id : item.shop;
      if (!id) return;
      if (!map[id]) map[id] = { deals: 0, maxDiscount: 0 };
      map[id].deals += 1;
      map[id].maxDiscount = Math.max(map[id].maxDiscount, item.discount || 0);
    });
    return map;
  }, [allItems]);

  // Filtered & sorted main food grid
  const filteredItems = useMemo(() => {
    const twoHoursMs = 2 * 60 * 60 * 1000;
    const list = allItems.filter((item) => {
      if (activeCategory !== "All" && item.category !== activeCategory) return false;
      if (dietFilter !== "all" && item.foodType !== dietFilter) return false;
      const effectivePrice = Number(item.finalPrice ?? item.price);
      if (priceFilter !== "all" && effectivePrice > Number(priceFilter)) return false;
      const shopId = String(typeof item.shop === "object" ? item.shop?._id : item.shop || "");
      const dist = shopDistanceMap[shopId];
      if (distanceFilter !== "all" && dist != null && dist > Number(distanceFilter)) return false;
      if (endingSoonOnly) {
        if (!item.expiresAt || item.isExpired) return false;
        const rem = new Date(item.expiresAt).getTime() - now;
        if (rem <= 0 || rem > twoHoursMs) return false;
      }
      if (highDiscountOnly && (item.discount || 0) < 20) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (a.isExpired !== b.isExpired) return a.isExpired ? 1 : -1;
      if (sortBy === "discount") return (b.discount || 0) - (a.discount || 0);
      if (sortBy === "price_asc") return (a.finalPrice ?? a.price) - (b.finalPrice ?? b.price);
      if (sortBy === "rating") return (b.rating?.average || 0) - (a.rating?.average || 0);
      if (sortBy === "distance") {
        const dA = shopDistanceMap[String(typeof a.shop === "object" ? a.shop?._id : a.shop)] ?? 999;
        const dB = shopDistanceMap[String(typeof b.shop === "object" ? b.shop?._id : b.shop)] ?? 999;
        return dA - dB;
      }
      const expA = a.expiresAt ? new Date(a.expiresAt).getTime() : Number.MAX_SAFE_INTEGER;
      const expB = b.expiresAt ? new Date(b.expiresAt).getTime() : Number.MAX_SAFE_INTEGER;
      return expA - expB;
    });
  }, [allItems, activeCategory, dietFilter, priceFilter, distanceFilter, endingSoonOnly, highDiscountOnly, sortBy, now, shopDistanceMap]);

  const displayedShops = useMemo(() => {
    const list = shopInMyCity || [];
    if (!favOnly) return list;
    return list.filter((s) => favoriteIds.has(String(s._id)));
  }, [shopInMyCity, favOnly, favoriteIds]);

  const hasActiveFilters =
    activeCategory !== "All" ||
    dietFilter !== "all" ||
    priceFilter !== "all" ||
    distanceFilter !== "all" ||
    endingSoonOnly ||
    highDiscountOnly ||
    sortBy !== "urgent";

  const clearFilters = () => {
    setActiveCategory("All");
    setDietFilter("all");
    setPriceFilter("all");
    setDistanceFilter("all");
    setEndingSoonOnly(false);
    setHighDiscountOnly(false);
    setSortBy("urgent");
  };

  useEffect(() => {
    const cateEl = cateScrollRef.current;
    const updateCateArrows = () => {
      if (!cateEl) return;
      setShowLeftCateButton(cateEl.scrollLeft > 4);
      setShowRightCateButton(cateEl.scrollLeft + cateEl.clientWidth < cateEl.scrollWidth - 4);
    };
    updateCateArrows();
    cateEl?.addEventListener("scroll", updateCateArrows, { passive: true });
    window.addEventListener("resize", updateCateArrows);
    return () => {
      cateEl?.removeEventListener("scroll", updateCateArrows);
      window.removeEventListener("resize", updateCateArrows);
    };
  }, []);

  return (
    <div className="w-full flex flex-col gap-8 sm:gap-10 items-center bg-[#FAFAFA] pb-28">
      <Nav />

      {/* ================= HERO RESCUE BANNER ================= */}
      <section className="w-full max-w-7xl px-4 sm:px-6 mt-2">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-orange-950 text-white p-6 sm:p-10 shadow-lg">
          <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-orange-500/20 blur-3xl" />
          <div className="absolute -left-12 -bottom-12 w-48 h-48 rounded-full bg-emerald-500/15 blur-3xl" />

          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-xl">
              <span className="inline-flex items-center gap-1.5 bg-orange-500/20 border border-orange-400/30 text-orange-300 text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full">
                <FaBolt size={10} /> {t("heroBadge")}
              </span>
              <h1 className="text-2xl sm:text-4xl font-black leading-tight tracking-tight">
                {t("heroTitle")}{" "}
                <span className="text-orange-400">{t("heroHighlight")}</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {t("heroDesc")}
              </p>
              <div className="pt-1 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEndingSoonOnly(true);
                    dealsSectionRef.current?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer"
                >
                  <FaBolt size={12} /> {t("grabEndingSoon")}
                </button>
                <button
                  type="button"
                  onClick={() => dealsSectionRef.current?.scrollIntoView({ behavior: "smooth" })}
                  className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl transition cursor-pointer"
                >
                  {t("browseAllDeals")}
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/impact")}
                  className="bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition cursor-pointer"
                >
                  {t("impact")} Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/rewards")}
                  className="bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition cursor-pointer"
                >
                  {t("rewards")} &amp; Bulk
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
              <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-2xl p-3.5 text-center">
                <p className="text-xl sm:text-2xl font-black text-orange-400">{activeDealsCount}</p>
                <p className="text-[10px] font-bold text-slate-300 uppercase mt-0.5">Live Deals</p>
              </div>
              <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-2xl p-3.5 text-center">
                <p className="text-xl sm:text-2xl font-black text-red-400">{flashDeals.length}</p>
                <p className="text-[10px] font-bold text-slate-300 uppercase mt-0.5">Ending Soon</p>
              </div>
              <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-2xl p-3.5 text-center">
                <p className="text-xl sm:text-2xl font-black text-emerald-400">{shopInMyCity?.length || 0}</p>
                <p className="text-[10px] font-bold text-slate-300 uppercase mt-0.5">Kitchens</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section className="w-full max-w-7xl px-4 sm:px-6">
        <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-7 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-gray-900">How ReBite Works</h2>
              <p className="text-xs text-gray-500">
                Safe surplus food before its expiry/use-by deadline — never expired food.
              </p>
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full w-fit">
              Auto-cutoff enforced
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                step: "01",
                title: "Kitchens List Fresh Surplus",
                desc: "Bakeries & restaurants post unsold meals (e.g. ₹100 sandwiches → ₹40) with storage rules & mandatory safety checks.",
              },
              {
                step: "02",
                title: "Order Before Safety Cutoff",
                desc: "Pick your city, browse deals ending soon, and pay online or COD before our automatic listing cutoff closes.",
              },
              {
                step: "03",
                title: "Delivered Fresh & Tracked",
                desc: "Our delivery partner collects your sealed order and brings it to your door with OTP verification.",
              },
            ].map((item) => (
              <div key={item.step} className="bg-gray-50 border border-gray-200/80 rounded-2xl p-4 space-y-1.5">
                <span className="text-xs font-black text-orange-500 font-mono">STEP {item.step}</span>
                <h3 className="text-sm font-extrabold text-gray-900">{item.title}</h3>
                <p className="text-xs text-gray-500 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= SEARCH RESULTS ================= */}
      {searchItems && searchItems.length > 0 && (
        <section className="w-full max-w-7xl px-4 sm:px-6">
          <div className="bg-white rounded-3xl shadow-xs border border-gray-200 p-5 sm:p-7 space-y-5">
            <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900">
              Search Results ({searchItems.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 justify-items-center">
              {searchItems.map((item) => (
                <FoodCard data={item} key={item._id} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ================= NEARBY FOOD DISCOVERY ================= */}
      {nearbyItems.length > 0 && (
        <section className="w-full max-w-7xl px-4 sm:px-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <FaMapMarkerAlt size={14} />
              </span>
              <div>
                <h2 className="text-lg sm:text-2xl font-black text-gray-900 leading-tight">
                  {t("nearbyTitle")}
                </h2>
                <p className="text-[11px] sm:text-xs text-gray-500 font-medium">
                  Safe surplus meals within {nearbyRadius} km of your current GPS location
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {[2, 5, 10, 25].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setNearbyRadius(r)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition ${
                    nearbyRadius === r
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-gray-600 border-gray-200 hover:bg-emerald-50"
                  }`}
                >
                  {r} km
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-3 scrollbar-hide">
            {nearbyItems.slice(0, 8).map((item) => (
              <div key={item._id} className="w-[265px] sm:w-[280px] shrink-0">
                <FoodCard data={item} distanceKm={item.distanceKm} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ================= FLASH DEALS / ENDING SOON ================= */}
      {flashDeals.length > 0 && (
        <section className="w-full max-w-7xl px-4 sm:px-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-red-100 text-red-600 flex items-center justify-center">
                <FaBolt size={14} />
              </span>
              <div>
                <h2 className="text-lg sm:text-2xl font-black text-gray-900 leading-tight">
                  Flash Deals — Ending Soon
                </h2>
                <p className="text-[11px] sm:text-xs text-gray-500 font-medium">
                  Expiring within 2 hours • extra automatic discounts applied
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-4 overflow-x-auto pb-3 scrollbar-hide">
            {flashDeals.map((item) => (
              <div key={item._id} className="w-[265px] sm:w-[280px] shrink-0">
                <FoodCard data={item} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ================= CATEGORY STRIP ================= */}
      <section className="w-full max-w-7xl flex flex-col gap-4 px-4 sm:px-6">
        <h2 className="text-lg sm:text-2xl font-black text-gray-900">What are you craving?</h2>
        <div className="relative">
          {showLeftCateButton && (
            <button
              type="button"
              className="hidden sm:flex absolute left-1 top-1/2 -translate-y-1/2 bg-orange-500 text-white p-2.5 rounded-full shadow-lg hover:bg-orange-600 z-10 cursor-pointer"
              onClick={() => cateScrollRef.current?.scrollBy({ left: -280, behavior: "smooth" })}
              aria-label="Scroll left"
            >
              <FaCircleChevronLeft />
            </button>
          )}

          <div className="flex overflow-x-auto gap-3 sm:gap-4 pb-2 scrollbar-hide" ref={cateScrollRef}>
            {categories.map((cate) => (
              <CategoryCard
                name={cate.category}
                image={cate.image}
                key={cate.category}
                active={activeCategory === cate.category}
                onClick={() => setActiveCategory(cate.category)}
              />
            ))}
          </div>

          {showRightCateButton && (
            <button
              type="button"
              className="hidden sm:flex absolute right-1 top-1/2 -translate-y-1/2 bg-orange-500 text-white p-2.5 rounded-full shadow-lg hover:bg-orange-600 z-10 cursor-pointer"
              onClick={() => cateScrollRef.current?.scrollBy({ left: 280, behavior: "smooth" })}
              aria-label="Scroll right"
            >
              <FaCircleChevronRight />
            </button>
          )}
        </div>
      </section>

      {/* ================= PARTNER RESTAURANTS (Zomato Cards) ================= */}
      <section className="w-full max-w-7xl flex flex-col gap-4 px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg sm:text-2xl font-black text-gray-900">
            Partner Kitchens &amp; Bakeries {currentCity ? `in ${currentCity}` : "Near You"}
          </h2>
          <button
            type="button"
            onClick={() => setFavOnly((p) => !p)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
              favOnly
                ? "bg-red-500 text-white border-red-500"
                : "bg-white text-gray-700 border-gray-200 hover:bg-red-50"
            }`}
          >
            <FaHeart size={11} /> Favourites ({favoriteIds.size})
          </button>
        </div>

        {displayedShops.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
            {favOnly
              ? "No favourite kitchens yet. Tap the heart icon on any restaurant to save it!"
              : currentCity
              ? `No partner kitchens found in ${currentCity} yet.`
              : "Enable location access or select a city to discover partner kitchens."}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {displayedShops.map((shop) => {
              const meta = shopMetaMap[shop._id] || { deals: 0, maxDiscount: 0 };
              const dist = shopDistanceMap[String(shop._id)];
              const isFav = favoriteIds.has(String(shop._id));
              return (
                <div
                  key={shop._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/shop/${shop._id}`)}
                  onKeyDown={(e) => e.key === "Enter" && navigate(`/shop/${shop._id}`)}
                  className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs hover:shadow-lg hover:-translate-y-0.5 transition-all text-left group cursor-pointer flex flex-col"
                >
                  <div className="relative h-40 overflow-hidden bg-gray-100">
                    <img
                      src={shop.image}
                      alt={shop.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    {meta.maxDiscount > 0 && (
                      <span className="absolute top-3 left-3 bg-orange-500 text-white text-[10px] font-black uppercase px-2.5 py-1 rounded-lg shadow">
                        Up to {meta.maxDiscount}% OFF
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => handleToggleFavorite(e, shop._id)}
                      className="absolute top-3 right-3 bg-white/90 hover:bg-white p-2 rounded-full shadow cursor-pointer transition"
                      aria-label="Toggle favorite"
                    >
                      {isFav ? (
                        <FaHeart className="text-red-500" size={13} />
                      ) : (
                        <FaRegHeart className="text-gray-600" size={13} />
                      )}
                    </button>
                    <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between gap-2">
                      <span className="text-white text-[11px] font-bold bg-black/45 backdrop-blur-xs px-2.5 py-0.5 rounded-full">
                        {meta.deals} active {meta.deals === 1 ? "deal" : "deals"}
                      </span>
                      {shop.rating?.count > 0 && (
                        <span className="bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                          {Number(shop.rating.average).toFixed(1)} <FaStar size={8} />
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-gray-900 text-base truncate">{shop.name}</h3>
                      <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5 truncate">
                        <FaMapMarkerAlt className="text-orange-500 shrink-0" size={11} />
                        <span className="truncate">
                          {dist != null ? `${dist} km • ` : ""}{shop.address}, {shop.city}
                        </span>
                      </p>
                    </div>
                    <span className="w-8 h-8 rounded-full bg-orange-50 text-orange-600 flex items-center justify-center group-hover:bg-orange-500 group-hover:text-white transition shrink-0">
                      <FaArrowRight size={12} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ================= ALL DEALS + SMART FILTER BAR ================= */}
      <section ref={dealsSectionRef} className="w-full max-w-7xl flex flex-col gap-5 px-4 sm:px-6 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-2xl font-black text-gray-900">
              {activeCategory === "All" ? "All Rescue Deals" : `${activeCategory} Deals`}
            </h2>
            <p className="text-xs text-gray-500 font-medium">
              Showing {filteredItems.length} {filteredItems.length === 1 ? "item" : "items"}
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-bold text-orange-600 hover:underline cursor-pointer self-start sm:self-auto"
            >
              Clear all filters
            </button>
          )}
        </div>

        {/* Zomato-style Filter Chips & Sort */}
        <div className="flex flex-wrap items-center gap-2 bg-white border border-gray-200 rounded-2xl p-3 shadow-xs">
          <button
            type="button"
            onClick={() => setDietFilter((p) => (p === "veg" ? "all" : "veg"))}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
              dietFilter === "veg"
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-gray-700 border-gray-200 hover:bg-emerald-50"
            }`}
          >
            <FaLeaf size={11} /> Veg Only
          </button>

          <button
            type="button"
            onClick={() => setDietFilter((p) => (p === "non veg" ? "all" : "non veg"))}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              dietFilter === "non veg"
                ? "bg-red-600 text-white border-red-600"
                : "bg-white text-gray-700 border-gray-200 hover:bg-red-50"
            }`}
          >
            Non-Veg
          </button>

          <button
            type="button"
            onClick={() => setEndingSoonOnly((p) => !p)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
              endingSoonOnly
                ? "bg-orange-500 text-white border-orange-500"
                : "bg-white text-gray-700 border-gray-200 hover:bg-orange-50"
            }`}
          >
            <FaBolt size={11} /> Ending &lt; 2h
          </button>

          <button
            type="button"
            onClick={() => setHighDiscountOnly((p) => !p)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              highDiscountOnly
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
            }`}
          >
            20%+ OFF
          </button>

          <select
            value={priceFilter}
            onChange={(e) => setPriceFilter(e.target.value)}
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 outline-none cursor-pointer"
          >
            <option value="all">Price: Any</option>
            <option value="50">Under ₹50</option>
            <option value="100">Under ₹100</option>
            <option value="200">Under ₹200</option>
          </select>

          <select
            value={distanceFilter}
            onChange={(e) => setDistanceFilter(e.target.value)}
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 outline-none cursor-pointer"
          >
            <option value="all">Distance: Any</option>
            <option value="2">Within 2 km</option>
            <option value="5">Within 5 km</option>
            <option value="10">Within 10 km</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="sm:ml-auto bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-bold text-gray-700 outline-none cursor-pointer"
          >
            <option value="urgent">Sort: Ending Soonest</option>
            <option value="discount">Sort: Biggest Discount</option>
            <option value="price_asc">Sort: Price Low → High</option>
            <option value="distance">Sort: Nearest First</option>
            <option value="rating">Sort: Highest Rated</option>
          </select>
        </div>

        {filteredItems.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center space-y-3">
            <p className="text-sm font-bold text-gray-700">No deals match your selected filters.</p>
            <button
              type="button"
              onClick={clearFilters}
              className="bg-orange-500 text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6 justify-items-center">
            {filteredItems.map((item) => {
              const sid = String(typeof item.shop === "object" ? item.shop?._id : item.shop || "");
              return <FoodCard key={item._id} data={item} distanceKm={shopDistanceMap[sid]} />;
            })}
          </div>
        )}
      </section>

      <FloatingCartBar />
    </div>
  );
}

export default UserDashboard;