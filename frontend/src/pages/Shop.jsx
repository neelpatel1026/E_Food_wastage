import axios from "axios";
import React, { useEffect, useMemo, useState } from "react";
import { serverUrl } from "../App.jsx";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  FaArrowLeft,
  FaClock,
  FaHeart,
  FaLeaf,
  FaMapMarkerAlt,
  FaRegHeart,
  FaSearch,
  FaStar,
  FaUtensils,
} from "react-icons/fa";
import FoodCard from "../components/FoodCard.jsx";
import FloatingCartBar from "../components/FloatingCartBar.jsx";
import { ClipLoader } from "react-spinners";
import { setUserData } from "../redux/userSlice.js";

function Shop() {
  const { shopId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { shopInMyCity, userData } = useSelector((state) => state.user);

  const [shopInfo, setShopInfo] = useState(
    () => (shopInMyCity || []).find((s) => String(s._id) === String(shopId)) || null
  );
  const [items, setItems] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [menuSearch, setMenuSearch] = useState("");
  const [dietFilter, setDietFilter] = useState("all");
  const [sortBy, setSortBy] = useState("urgent");

  const [ratingVal, setRatingVal] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMsg, setReviewMsg] = useState({ type: "", text: "" });

  const isFavorite = (userData?.favoriteShops || []).some(
    (id) => String(id) === String(shopId)
  );

  useEffect(() => {
    const loadShopAndMenu = async () => {
      try {
        const [itemsRes, shopRes, reviewsRes] = await Promise.all([
          axios.get(`${serverUrl}/api/item/get-by-shop/${shopId}`, { withCredentials: true }),
          axios.get(`${serverUrl}/api/shop/get-by-id/${shopId}`, { withCredentials: true }).catch(() => null),
          axios.get(`${serverUrl}/api/review/shop/${shopId}`, { withCredentials: true }).catch(() => null),
        ]);
        setItems(itemsRes.data || []);
        if (shopRes?.data) setShopInfo(shopRes.data);
        if (reviewsRes?.data) setReviews(reviewsRes.data);
      } catch (error) {
        console.log(error);
      } finally {
        setLoading(false);
      }
    };
    loadShopAndMenu();
  }, [shopId]);

  const handleToggleFavorite = async () => {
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

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setSubmittingReview(true);
    setReviewMsg({ type: "", text: "" });
    try {
      const res = await axios.post(
        `${serverUrl}/api/review`,
        { shopId, rating: ratingVal, comment },
        { withCredentials: true }
      );
      const savedReview = res.data.review;
      setReviews((prev) => {
        const others = prev.filter((r) => String(r._id) !== String(savedReview._id));
        return [savedReview, ...others];
      });
      if (res.data.shopRating) {
        setShopInfo((prev) => (prev ? { ...prev, rating: res.data.shopRating } : prev));
      }
      setComment("");
      setReviewMsg({ type: "success", text: "Thank you! Your review has been posted." });
    } catch (error) {
      setReviewMsg({
        type: "error",
        text: error?.response?.data?.message || "Failed to post review.",
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    const list = items.filter((item) => {
      if (dietFilter !== "all" && item.foodType !== dietFilter) return false;
      if (q && !(item.name || "").toLowerCase().includes(q) && !(item.category || "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (a.isExpired !== b.isExpired) return a.isExpired ? 1 : -1;
      if (sortBy === "discount") return (b.discount || 0) - (a.discount || 0);
      if (sortBy === "price_asc") return (a.finalPrice ?? a.price) - (b.finalPrice ?? b.price);
      const expA = a.expiresAt ? new Date(a.expiresAt).getTime() : Number.MAX_SAFE_INTEGER;
      const expB = b.expiresAt ? new Date(b.expiresAt).getTime() : Number.MAX_SAFE_INTEGER;
      return expA - expB;
    });
  }, [items, menuSearch, dietFilter, sortBy]);

  return (
    <div className="min-h-screen bg-[#FAFAFA] px-4 sm:px-6 py-6 pb-28">
      <div className="max-w-7xl mx-auto space-y-6">
        <button
          type="button"
          className="inline-flex items-center gap-2 bg-white shadow-xs border border-gray-200 px-4 py-2 rounded-full hover:shadow-sm transition cursor-pointer"
          onClick={() => navigate("/")}
        >
          <FaArrowLeft className="text-orange-500 text-xs" />
          <span className="text-sm font-semibold text-gray-700">Back</span>
        </button>

        {/* Zomato-style Restaurant Banner */}
        {shopInfo ? (
          <div className="relative overflow-hidden rounded-3xl bg-white border border-gray-200 shadow-xs">
            <div className="h-48 sm:h-60 w-full relative overflow-hidden bg-slate-900">
              <img src={shopInfo.image} alt={shopInfo.name} className="w-full h-full object-cover opacity-90" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <button
                type="button"
                onClick={handleToggleFavorite}
                className="absolute top-4 right-4 bg-white/95 hover:bg-white p-3 rounded-full shadow-lg cursor-pointer transition"
                aria-label="Toggle favorite restaurant"
              >
                {isFavorite ? (
                  <FaHeart className="text-red-500" size={16} />
                ) : (
                  <FaRegHeart className="text-gray-600" size={16} />
                )}
              </button>
              <div className="absolute bottom-5 left-5 right-5 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h1 className="text-2xl sm:text-4xl font-black tracking-tight">{shopInfo.name}</h1>
                  <p className="text-xs sm:text-sm text-gray-200 flex items-center gap-1.5 mt-1">
                    <FaMapMarkerAlt className="text-orange-400 shrink-0" />
                    <span>{shopInfo.address}, {shopInfo.city}{shopInfo.state ? `, ${shopInfo.state}` : ""}</span>
                  </p>
                  <p className="text-[11px] sm:text-xs text-gray-300 flex items-center gap-2 mt-1">
                    <span className="inline-flex items-center gap-1">
                      <FaClock className="text-orange-400" size={11} />
                      Pickup/Delivery ~{shopInfo.prepTimeMinutes || 20} min
                    </span>
                    {shopInfo.openingHours?.open && (
                      <span>• Open {shopInfo.openingHours.open}–{shopInfo.openingHours.close}</span>
                    )}
                  </p>
                </div>
                {shopInfo.rating?.count > 0 && (
                  <div className="bg-emerald-600 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-sm font-black shadow-md w-fit">
                    <FaStar size={13} />
                    <span>{Number(shopInfo.rating.average).toFixed(1)}</span>
                    <span className="text-[10px] font-semibold text-emerald-100">
                      ({shopInfo.rating.count})
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 text-2xl sm:text-3xl font-extrabold text-gray-900">
            <FaUtensils className="text-orange-500" />
            <span>Restaurant Menu</span>
          </div>
        )}

        {/* In-menu Search & Filters */}
        <div className="bg-white border border-gray-200 rounded-2xl p-3.5 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="relative flex-1">
            <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
            <input
              type="text"
              placeholder="Search dishes in this menu..."
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-9 pr-4 py-2 text-xs sm:text-sm focus:outline-none focus:border-orange-500"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDietFilter((p) => (p === "veg" ? "all" : "veg"))}
              className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
                dietFilter === "veg"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-white text-gray-700 border-gray-200"
              }`}
            >
              <FaLeaf size={10} /> Veg
            </button>
            <button
              type="button"
              onClick={() => setDietFilter((p) => (p === "non veg" ? "all" : "non veg"))}
              className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                dietFilter === "non veg"
                  ? "bg-red-600 text-white border-red-600"
                  : "bg-white text-gray-700 border-gray-200"
              }`}
            >
              Non-Veg
            </button>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 outline-none cursor-pointer"
            >
              <option value="urgent">Expiring Soonest</option>
              <option value="discount">Biggest Discount</option>
              <option value="price_asc">Price Low → High</option>
            </select>
          </div>
        </div>

        {/* Menu Grid */}
        {loading ? (
          <div className="flex justify-center py-20">
            <ClipLoader size={38} color="#F97316" />
          </div>
        ) : filteredItems.length > 0 ? (
          <div className="grid gap-5 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 justify-items-center">
            {filteredItems.map((item) => (
              <FoodCard key={item._id} data={item} hideShop />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-gray-500 bg-white border border-gray-200 rounded-2xl">
            <FaUtensils size={36} className="mb-3 opacity-40" />
            <p className="text-base font-bold text-gray-700">No Matching Items</p>
            <p className="text-xs text-gray-400 mt-1">Try clearing your filters or check back later.</p>
          </div>
        )}

        {/* Rate & Review Restaurant */}
        <section className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-gray-900">
              Rate &amp; Review {shopInfo?.name || "this Restaurant"}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Share your experience about food freshness, packaging, and pickup/delivery speed.
            </p>
          </div>

          <form onSubmit={handleSubmitReview} className="space-y-3 bg-gray-50 border border-gray-200 rounded-2xl p-4">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingVal(star)}
                  className={`text-2xl cursor-pointer transition ${
                    star <= ratingVal ? "text-amber-400 scale-105" : "text-gray-300"
                  }`}
                >
                  ★
                </button>
              ))}
              <span className="ml-2 text-xs font-bold text-gray-600">{ratingVal} / 5</span>
            </div>
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Write a short review (optional)..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-orange-500 resize-none"
            />
            {reviewMsg.text && (
              <p className={`text-xs font-bold ${reviewMsg.type === "error" ? "text-red-600" : "text-emerald-600"}`}>
                {reviewMsg.text}
              </p>
            )}
            <button
              type="submit"
              disabled={submittingReview}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded-xl cursor-pointer"
            >
              {submittingReview ? "Posting..." : "Post Review"}
            </button>
          </form>

          <div className="space-y-3">
            {reviews.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-4">No reviews yet. Be the first to review!</p>
            ) : (
              reviews.map((rev) => (
                <div key={rev._id} className="border-b border-gray-100 pb-3 last:border-b-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-gray-900">{rev.user?.fullName || "Customer"}</span>
                    <span className="bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                      {rev.rating} <FaStar size={8} />
                    </span>
                  </div>
                  {rev.comment && <p className="text-xs text-gray-600">{rev.comment}</p>}
                  <p className="text-[10px] text-gray-400">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <FloatingCartBar />
    </div>
  );
}

export default Shop;
