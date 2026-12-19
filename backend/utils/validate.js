import mongoose from "mongoose";

export const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

export const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());

export const isValidIndianMobile = (mobile) =>
  /^[6-9]\d{9}$/.test(String(mobile || "").replace(/\D/g, "").slice(-10));

/**
 * Indian FSSAI registration or licence numbers are strictly 14 digits.
 */
export const isValidFssaiNumber = (fssai) =>
  /^\d{14}$/.test(String(fssai || "").replace(/\s+/g, ""));
