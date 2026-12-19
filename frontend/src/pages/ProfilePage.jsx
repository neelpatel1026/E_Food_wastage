import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { IoIosArrowRoundBack } from "react-icons/io";
import { FaMapMarkerAlt, FaPlus, FaTrashAlt, FaUserCircle } from "react-icons/fa";
import { serverUrl } from "../App";
import { setCurrentAddress, setCurrentCity, setUserData } from "../redux/userSlice";

function ProfilePage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { userData } = useSelector((state) => state.user);

  const [fullName, setFullName] = useState(userData?.fullName || "");
  const [mobile, setMobile] = useState(userData?.mobile || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: "", text: "" });

  const [addrLabel, setAddrLabel] = useState("Home");
  const [addressLine, setAddressLine] = useState("");
  const [landmark, setLandmark] = useState("");
  const [city, setCity] = useState(userData?.savedAddresses?.[0]?.city || "");
  const [pincode, setPincode] = useState("");
  const [addingAddr, setAddingAddr] = useState(false);
  const [addrMsg, setAddrMsg] = useState({ type: "", text: "" });

  const backPath =
    userData?.role === "owner"
      ? "/owner"
      : userData?.role === "deliveryBoy"
      ? "/delivery"
      : userData?.role === "superAdmin"
      ? "/admin"
      : "/";

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg({ type: "", text: "" });
    try {
      const res = await axios.put(
        `${serverUrl}/api/user/profile`,
        { fullName: fullName.trim(), mobile: mobile.trim() },
        { withCredentials: true }
      );
      dispatch(setUserData(res.data));
      setProfileMsg({ type: "success", text: "Profile updated successfully." });
    } catch (error) {
      setProfileMsg({
        type: "error",
        text: error?.response?.data?.message || "Failed to update profile.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    if (!addressLine.trim()) {
      setAddrMsg({ type: "error", text: "Please enter a delivery address." });
      return;
    }
    setAddingAddr(true);
    setAddrMsg({ type: "", text: "" });
    try {
      const res = await axios.post(
        `${serverUrl}/api/user/addresses`,
        {
          label: addrLabel,
          addressLine: addressLine.trim(),
          landmark: landmark.trim(),
          city: city.trim(),
          pincode: pincode.trim(),
          isDefault: true,
        },
        { withCredentials: true }
      );
      dispatch(setUserData(res.data));
      if (city.trim()) dispatch(setCurrentCity(city.trim()));
      dispatch(setCurrentAddress(addressLine.trim()));
      setAddressLine("");
      setLandmark("");
      setPincode("");
      setAddrMsg({ type: "success", text: "Delivery address saved." });
    } catch (error) {
      setAddrMsg({
        type: "error",
        text: error?.response?.data?.message || "Failed to save address.",
      });
    } finally {
      setAddingAddr(false);
    }
  };

  const handleDeleteAddress = async (addressId) => {
    try {
      const res = await axios.delete(`${serverUrl}/api/user/addresses/${addressId}`, {
        withCredentials: true,
      });
      dispatch(setUserData(res.data));
    } catch (error) {
      alert(error?.response?.data?.message || "Failed to remove address.");
    }
  };

  const handleUseAddress = (addr) => {
    if (addr.city) dispatch(setCurrentCity(addr.city));
    dispatch(setCurrentAddress(addr.addressLine));
    setAddrMsg({ type: "success", text: `Selected "${addr.label}" as active delivery location.` });
  };

  const addresses = userData?.savedAddresses || [];

  return (
    <div className="min-h-screen w-full bg-[#FAFAFA] px-4 sm:px-6 py-6 sm:py-10 flex flex-col items-center">
      <div className="w-full max-w-3xl space-y-6">
        <button
          type="button"
          onClick={() => navigate(backPath)}
          className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-gray-200 shadow-xs text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
        >
          <IoIosArrowRoundBack size={22} className="text-orange-500" />
          Back to Panel
        </button>

        {/* Profile Details */}
        <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-orange-50 border border-orange-100 rounded-2xl text-orange-500">
              <FaUserCircle size={26} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">My Profile</h1>
              <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">
                Role: {userData?.role}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">Mobile Number</label>
                <input
                  type="text"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">Email Address</label>
              <input
                type="email"
                readOnly
                value={userData?.email || ""}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-500 font-mono outline-none"
              />
            </div>

            {profileMsg.text && (
              <p
                className={`text-xs font-bold px-3 py-2 rounded-xl border ${
                  profileMsg.type === "error"
                    ? "bg-red-50 text-red-600 border-red-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}
              >
                {profileMsg.text}
              </p>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider px-6 py-3 rounded-xl cursor-pointer"
            >
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </form>
        </div>

        {/* Saved Delivery Addresses */}
        <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex items-center gap-2.5">
            <FaMapMarkerAlt className="text-orange-500" size={18} />
            <h2 className="text-lg font-extrabold text-gray-900">Saved Delivery Addresses</h2>
          </div>

          {addresses.length > 0 && (
            <div className="space-y-2.5">
              {addresses.map((addr) => (
                <div
                  key={addr._id}
                  className="border border-gray-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase bg-slate-900 text-white px-2 py-0.5 rounded">
                        {addr.label}
                      </span>
                      {addr.isDefault && (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-gray-800">{addr.addressLine}</p>
                    <p className="text-xs text-gray-400">
                      {[addr.landmark, addr.city, addr.pincode].filter(Boolean).join(", ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleUseAddress(addr)}
                      className="text-xs font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 border border-orange-200 px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      Use Now
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr._id)}
                      className="p-2 text-red-500 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                      aria-label="Delete address"
                    >
                      <FaTrashAlt size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddAddress} className="space-y-3 border-t border-gray-100 pt-4">
            <p className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
              <FaPlus size={10} /> Add New Address
            </p>
            <div className="flex gap-2">
              {["Home", "Work", "Other"].map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setAddrLabel(lbl)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    addrLabel === lbl
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-gray-600 border-gray-200"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              placeholder="House / Flat / Street / Area *"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-orange-500"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="Landmark"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-orange-500"
              />
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City (e.g. Surat)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-orange-500"
              />
              <input
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Pincode"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-orange-500"
              />
            </div>

            {addrMsg.text && (
              <p
                className={`text-xs font-bold px-3 py-2 rounded-xl border ${
                  addrMsg.type === "error"
                    ? "bg-red-50 text-red-600 border-red-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}
              >
                {addrMsg.text}
              </p>
            )}

            <button
              type="submit"
              disabled={addingAddr}
              className="bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded-xl cursor-pointer"
            >
              {addingAddr ? "Saving..." : "Save Address"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default ProfilePage;
