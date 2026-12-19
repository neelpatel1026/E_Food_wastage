import React, { useEffect, useState } from "react";
import { IoIosArrowRoundBack } from "react-icons/io";
import { useDispatch } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { FaShieldAlt } from "react-icons/fa";
import axios from "axios";
import { serverUrl } from "../App";
import { setMyShopData } from "../redux/ownerSlice";
import { ClipLoader } from "react-spinners";
import {
  ALLERGEN_OPTIONS,
  SAFETY_CHECKLIST_ITEMS,
  STORAGE_OPTIONS,
} from "../utils/foodSafety";

const CATEGORIES = [
  "Bakery", "Meals", "Snacks", "Main Course", "Desserts", "Pizza", "Burgers",
  "Sandwiches", "South Indian", "North Indian", "Chinese", "Fast Food", "Others",
];

function EditItem() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { itemId } = useParams();

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [discount, setDiscount] = useState("0");
  const [frontendImage, setFrontendImage] = useState("");
  const [backendImage, setBackendImage] = useState(null);
  const [category, setCategory] = useState("");
  const [foodType, setFoodType] = useState("veg");
  const [expiryHours, setExpiryHours] = useState("");
  const [cutoffMinutes, setCutoffMinutes] = useState("30");
  const [stock, setStock] = useState("");
  const [storageType, setStorageType] = useState("ambient");
  const [storageInstructions, setStorageInstructions] = useState("");
  const [allergens, setAllergens] = useState([]);
  const [isAvailable, setIsAvailable] = useState(true);
  const [safetyStatus, setSafetyStatus] = useState("verified");
  const [safetyChecks, setSafetyChecks] = useState({
    preparedFresh: false,
    properlyStored: false,
    sealedPackaging: false,
    withinUseBy: false,
  });

  useEffect(() => {
    const fetchItem = async () => {
      try {
        const result = await axios.get(`${serverUrl}/api/item/get-by-id/${itemId}`, {
          withCredentials: true,
        });
        const item = result.data;
        setName(item.name || "");
        setDescription(item.description || "");
        setPrice(item.price ?? "");
        const disc = item.discount || 0;
        setDiscount(String(disc));
        if (item.price > 0) {
          setSellingPrice(String(Math.round(item.price * (1 - disc / 100))));
        }
        setCategory(item.category || "");
        setFoodType(item.foodType || "veg");
        setFrontendImage(item.image || "");
        setStock(item.stock ?? "");
        setStorageType(item.storageType || "ambient");
        setStorageInstructions(item.storageInstructions || "");
        setAllergens(Array.isArray(item.allergens) ? item.allergens : []);
        setCutoffMinutes(String(item.cutoffMinutesBeforeExpiry ?? 30));
        setIsAvailable(item.isAvailable !== false);
        setSafetyStatus(item.safetyStatus || "verified");
        setSafetyChecks({
          preparedFresh: Boolean(item.safetyChecks?.preparedFresh),
          properlyStored: Boolean(item.safetyChecks?.properlyStored),
          sealedPackaging: Boolean(item.safetyChecks?.sealedPackaging),
          withinUseBy: Boolean(item.safetyChecks?.withinUseBy),
        });

        if (item.expiresAt) {
          const remaining = (new Date(item.expiresAt) - new Date()) / 3600000;
          if (remaining > 0) setExpiryHours(String(Math.ceil(remaining * 2) / 2));
        }
      } catch (error) {
        setErr(error?.response?.data?.message || "Failed to load food item.");
      }
    };
    fetchItem();
  }, [itemId]);

  const handleImage = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setBackendImage(file);
    setFrontendImage(URL.createObjectURL(file));
  };

  const handlePriceChange = (val) => {
    setPrice(val);
    const numPrice = Number(val);
    if (numPrice > 0 && sellingPrice !== "") {
      const clamped = Math.min(numPrice, Math.max(0, Number(sellingPrice)));
      setDiscount(String(Math.round(((numPrice - clamped) / numPrice) * 100)));
    }
  };

  const handleDiscountChange = (val) => {
    setDiscount(val);
    const numPrice = Number(price);
    const numDisc = Math.min(100, Math.max(0, Number(val) || 0));
    if (numPrice > 0) {
      setSellingPrice(String(Math.round(numPrice * (1 - numDisc / 100))));
    }
  };

  const handleSellingPriceChange = (val) => {
    setSellingPrice(val);
    const numPrice = Number(price);
    const numSell = Number(val);
    if (numPrice > 0 && val !== "" && !Number.isNaN(numSell)) {
      const clamped = Math.min(numPrice, Math.max(0, numSell));
      setDiscount(String(Math.round(((numPrice - clamped) / numPrice) * 100)));
    }
  };

  const toggleAllergen = (alg) => {
    setAllergens((prev) =>
      prev.includes(alg) ? prev.filter((a) => a !== alg) : [...prev, alg]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("name", name.trim());
      formData.append("description", description.trim());
      formData.append("category", category);
      formData.append("foodType", foodType);
      formData.append("price", price);
      if (sellingPrice !== "") formData.append("sellingPrice", sellingPrice);
      formData.append("discount", discount);
      if (expiryHours !== "") formData.append("expiryHours", expiryHours);
      formData.append("cutoffMinutesBeforeExpiry", cutoffMinutes || 30);
      formData.append("stock", stock);
      formData.append("storageType", storageType);
      formData.append("storageInstructions", storageInstructions.trim());
      formData.append("allergens", JSON.stringify(allergens));
      formData.append("isAvailable", String(isAvailable));
      formData.append("preparedFresh", String(safetyChecks.preparedFresh));
      formData.append("properlyStored", String(safetyChecks.properlyStored));
      formData.append("sealedPackaging", String(safetyChecks.sealedPackaging));
      formData.append("withinUseBy", String(safetyChecks.withinUseBy));
      if (backendImage) formData.append("image", backendImage);

      const result = await axios.post(`${serverUrl}/api/item/edit-item/${itemId}`, formData, {
        withCredentials: true,
      });
      dispatch(setMyShopData(result.data));
      navigate("/");
    } catch (error) {
      setErr(error?.response?.data?.message || "Failed to save changes.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center px-4 sm:px-6 py-6 sm:py-10 bg-[#FAFAFA]">
      <div className="w-full max-w-2xl space-y-5">
        <button
          type="button"
          className="inline-flex items-center gap-1.5 cursor-pointer hover:bg-gray-50 transition px-3 py-1.5 bg-white rounded-full border border-gray-200 shadow-xs"
          onClick={() => navigate("/")}
        >
          <IoIosArrowRoundBack size={24} className="text-orange-500" />
          <span className="text-xs font-bold text-gray-700 pr-1">Back</span>
        </button>

        <div className="w-full bg-white border border-gray-200 shadow-xs rounded-3xl p-6 sm:p-9">
          <div className="text-center mb-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Edit Food Item</h2>
            {safetyStatus === "flagged" && (
              <p className="mt-2 inline-block text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-3 py-1 rounded-full">
                Flagged by Admin — Hidden from customers until re-verified
              </p>
            )}
            {safetyStatus === "auto_delisted" && (
              <p className="mt-2 inline-block text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
                Auto-delisted past safety cutoff — Update expiry only if batch is freshly verified
              </p>
            )}
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label className="text-sm text-gray-700 font-semibold mb-1.5 block">Food Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
              />
            </div>

            <div>
              <label className="text-sm text-gray-700 font-semibold mb-1.5 block">Short Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Fresh surplus batch details"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
              />
            </div>

            <div>
              <label className="text-sm text-gray-700 font-semibold mb-1.5 block">Food Image</label>
              <label className="flex items-center justify-center w-full px-4 py-5 border-2 border-dashed border-gray-200 rounded-2xl cursor-pointer hover:border-orange-500 bg-gray-50/50 transition">
                <span className="text-xs font-bold uppercase tracking-wider text-orange-500">
                  Tap to change image
                </span>
                <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
              </label>
              {frontendImage && (
                <img src={frontendImage} alt="food" className="w-full h-44 object-cover rounded-xl mt-3 border border-gray-200" />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-orange-50/60 border border-orange-100 rounded-2xl p-4">
              <div>
                <label className="text-xs text-gray-700 font-semibold mb-1 block">Original Price (₹)</label>
                <input
                  type="number"
                  min="1"
                  value={price}
                  onChange={(e) => handlePriceChange(e.target.value)}
                  onWheel={(e) => e.target.blur()}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                />
              </div>
              <div>
                <label className="text-xs text-gray-700 font-semibold mb-1 block">ReBite Price (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={sellingPrice}
                  onChange={(e) => handleSellingPriceChange(e.target.value)}
                  onWheel={(e) => e.target.blur()}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white focus:outline-none focus:border-emerald-500 text-sm font-bold text-emerald-700"
                />
              </div>
              <div>
                <label className="text-xs text-gray-700 font-semibold mb-1 block">Discount (%)</label>
                <input
                  type="number"
                  value={discount}
                  min="0"
                  max="100"
                  onChange={(e) => handleDiscountChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-sm text-gray-700 font-semibold mb-1.5 block">Use-By Deadline (Hrs)</label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={expiryHours}
                  onChange={(e) => setExpiryHours(e.target.value)}
                  onWheel={(e) => e.target.blur()}
                  placeholder="Optional"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                />
              </div>
              <div>
                <label className="text-sm text-gray-700 font-semibold mb-1.5 block">Auto-Cutoff (Min)</label>
                <input
                  type="number"
                  min="0"
                  max="360"
                  value={cutoffMinutes}
                  onChange={(e) => setCutoffMinutes(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                />
              </div>
              <div>
                <label className="text-sm text-gray-700 font-semibold mb-1.5 block">Stock Quantity</label>
                <input
                  type="number"
                  value={stock}
                  min="0"
                  onChange={(e) => setStock(e.target.value)}
                  onWheel={(e) => e.target.blur()}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-gray-700 font-semibold mb-1.5 block">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-orange-500 text-sm text-gray-700 cursor-pointer"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm text-gray-700 font-semibold mb-1.5 block">Food Type</label>
                <select
                  value={foodType}
                  onChange={(e) => setFoodType(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-orange-500 text-sm text-gray-700 cursor-pointer"
                >
                  <option value="veg">Veg</option>
                  <option value="non veg">Non Veg</option>
                </select>
              </div>
            </div>

            {/* Storage & Allergens */}
            <div className="border border-gray-200 rounded-2xl p-4 space-y-4 bg-gray-50/50">
              <div>
                <label className="block mb-2 text-sm font-bold text-gray-800">Storage Requirement</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STORAGE_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => setStorageType(opt.value)}
                      className={`px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                        storageType === opt.value
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.label}</p>
                      <p className={`text-[10px] ${storageType === opt.value ? "text-slate-300" : "text-gray-400"}`}>
                        {opt.hint}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block mb-1 text-xs font-semibold text-gray-700">Storage / Handling Instructions</label>
                <input
                  type="text"
                  value={storageInstructions}
                  onChange={(e) => setStorageInstructions(e.target.value)}
                  placeholder="e.g. Keep chilled below 5°C"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-orange-500 text-xs text-gray-800"
                />
              </div>

              <div>
                <label className="block mb-2 text-xs font-semibold text-gray-700">Allergens</label>
                <div className="flex flex-wrap gap-2">
                  {ALLERGEN_OPTIONS.map((alg) => {
                    const selected = allergens.includes(alg);
                    return (
                      <button
                        type="button"
                        key={alg}
                        onClick={() => toggleAllergen(alg)}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                          selected
                            ? "bg-orange-500 text-white border-orange-500"
                            : "bg-white text-gray-600 border-gray-200 hover:bg-gray-100"
                        }`}
                      >
                        {alg}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="border border-emerald-200 bg-emerald-50/50 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-800">
                  <FaShieldAlt className="shrink-0" />
                  <p className="text-xs font-extrabold uppercase tracking-wider">Food-Safety Checklist</p>
                </div>
                {safetyStatus !== "flagged" && (
                  <label className="flex items-center gap-1.5 text-xs font-bold text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAvailable}
                      onChange={(e) => setIsAvailable(e.target.checked)}
                      className="w-4 h-4 accent-orange-500"
                    />
                    Listed Active
                  </label>
                )}
              </div>
              {SAFETY_CHECKLIST_ITEMS.map((check) => (
                <label
                  key={check.key}
                  className="flex items-start gap-2.5 text-xs text-gray-700 font-medium cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={safetyChecks[check.key]}
                    onChange={(e) =>
                      setSafetyChecks((prev) => ({ ...prev, [check.key]: e.target.checked }))
                    }
                    className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0"
                  />
                  <span>{check.label}</span>
                </label>
              ))}
            </div>

            {err && <p className="text-red-600 text-xs font-bold bg-red-50 border border-red-200 px-3 py-2 rounded-xl">{err}</p>}

            <button
              type="submit"
              className="w-full bg-orange-500 text-white py-3.5 rounded-xl font-bold uppercase tracking-wider text-sm shadow-xs hover:bg-orange-600 transition flex justify-center cursor-pointer"
              disabled={loading}
            >
              {loading ? <ClipLoader size={18} color="white" /> : "Save Changes"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default EditItem;
