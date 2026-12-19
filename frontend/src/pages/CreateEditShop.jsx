import React, { useState } from "react";
import { IoIosArrowRoundBack } from "react-icons/io";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { FaShieldAlt, FaUtensils } from "react-icons/fa";
import axios from "axios";
import { serverUrl } from "../App";
import { setMyShopData } from "../redux/ownerSlice";
import { ClipLoader } from "react-spinners";

function CreateEditShop() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { myShopData } = useSelector((state) => state.owner);
  const { currentCity, currentState, currentAddress } = useSelector((state) => state.user);

  const [name, setName] = useState(myShopData?.name || "");
  const [description, setDescription] = useState(myShopData?.description || "");
  const [phone, setPhone] = useState(myShopData?.phone || "");
  const [fssaiNumber, setFssaiNumber] = useState(myShopData?.fssaiNumber || "");
  const [openTime, setOpenTime] = useState(myShopData?.openingHours?.open || "09:00");
  const [closeTime, setCloseTime] = useState(myShopData?.openingHours?.close || "22:00");
  const [address, setAddress] = useState(myShopData?.address || currentAddress || "");
  const [city, setCity] = useState(myShopData?.city || currentCity || "");
  const [state, setState] = useState(myShopData?.state || currentState || "");
  const [frontendImage, setFrontendImage] = useState(myShopData?.image || null);
  const [backendImage, setBackendImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const handleImage = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setBackendImage(file);
    setFrontendImage(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!name.trim() || !city.trim() || !state.trim() || !address.trim()) {
      setErr("Business name, city, state, and address are required.");
      return;
    }
    if (!myShopData && !backendImage) {
      setErr("Please upload a shop image.");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("name", name.trim());
      formData.append("description", description.trim());
      formData.append("phone", phone.trim());
      formData.append("fssaiNumber", fssaiNumber.trim());
      formData.append("openTime", openTime);
      formData.append("closeTime", closeTime);
      formData.append("city", city.trim());
      formData.append("state", state.trim());
      formData.append("address", address.trim());
      if (backendImage) formData.append("image", backendImage);

      const result = await axios.post(`${serverUrl}/api/shop/create-edit`, formData, {
        withCredentials: true,
      });
      dispatch(setMyShopData(result.data));
      navigate("/owner");
    } catch (error) {
      setErr(error?.response?.data?.message || "Failed to save shop details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center px-4 sm:px-6 py-6 sm:py-10 bg-[#FAFAFA]">
      <div className="w-full max-w-xl space-y-5">
        <button
          type="button"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white shadow-xs border border-gray-200 hover:bg-gray-50 transition cursor-pointer"
          onClick={() => navigate("/owner")}
        >
          <IoIosArrowRoundBack size={24} className="text-orange-500" />
          <span className="text-xs font-bold text-gray-700 pr-1">Back to Owner Panel</span>
        </button>

        <div className="w-full bg-white shadow-xs rounded-3xl p-6 sm:p-8 border border-gray-200">
          <div className="flex flex-col items-center mb-6 text-center">
            <div className="bg-orange-50 p-4 rounded-full mb-3 border border-orange-100">
              <FaUtensils className="text-orange-500 w-9 h-9" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
              {myShopData ? "Edit Restaurant Profile" : "Register Restaurant / Bakery"}
            </h1>
            <p className="text-gray-500 text-xs sm:text-sm mt-1">
              Manage business details, FSSAI license, and daily operating hours
            </p>
            {myShopData && (
              <span
                className={`mt-2 inline-flex items-center gap-1 text-[10px] font-black uppercase px-3 py-1 rounded-full border ${
                  myShopData.status === "approved"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                <FaShieldAlt size={9} /> Business Verification: {myShopData.status || "pending"}
              </span>
            )}
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Business Name *</label>
              <input
                type="text"
                placeholder="e.g. Sunrise Artisan Bakery"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 text-sm text-gray-800"
                onChange={(e) => setName(e.target.value)}
                value={name}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Short Bio / Specialty</label>
              <input
                type="text"
                placeholder="Fresh breads, sandwiches, pastries & surplus boxes"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                onChange={(e) => setDescription(e.target.value)}
                value={description}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Storefront Image *</label>
              <input
                type="file"
                accept="image/*"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-600"
                onChange={handleImage}
              />
              {frontendImage && (
                <div className="mt-3 overflow-hidden rounded-xl border border-gray-200">
                  <img src={frontendImage} alt="Shop preview" className="w-full h-48 object-cover" />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">FSSAI License No.</label>
                <input
                  type="text"
                  placeholder="14-digit FSSAI number"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-emerald-500 text-sm font-mono text-gray-800"
                  onChange={(e) => setFssaiNumber(e.target.value)}
                  value={fssaiNumber}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Business Phone</label>
                <input
                  type="text"
                  placeholder="Contact number"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                  onChange={(e) => setPhone(e.target.value)}
                  value={phone}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Opening Time</label>
                <input
                  type="time"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                  onChange={(e) => setOpenTime(e.target.value)}
                  value={openTime}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Closing Time</label>
                <input
                  type="time"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                  onChange={(e) => setCloseTime(e.target.value)}
                  value={closeTime}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">City *</label>
                <input
                  type="text"
                  placeholder="City"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                  onChange={(e) => setCity(e.target.value)}
                  value={city}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">State *</label>
                <input
                  type="text"
                  placeholder="State"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                  onChange={(e) => setState(e.target.value)}
                  value={state}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Address *</label>
              <input
                type="text"
                placeholder="Enter Shop Address"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:border-orange-500 text-sm text-gray-800"
                onChange={(e) => setAddress(e.target.value)}
                value={address}
              />
            </div>

            {err && <p className="text-red-600 text-xs font-bold bg-red-50 border border-red-200 px-3 py-2 rounded-xl">{err}</p>}

            <button
              type="submit"
              className="w-full bg-orange-500 hover:bg-orange-600 text-white py-3 rounded-xl font-bold uppercase tracking-wider text-sm shadow-xs transition flex items-center justify-center cursor-pointer"
              disabled={loading}
            >
              {loading ? <ClipLoader size={18} color="white" /> : "Save Restaurant Profile"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default CreateEditShop;
