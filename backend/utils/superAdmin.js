const DEFAULT_SUPER_ADMIN_EMAIL = "neelpatel8422@gmail.com";

export const getSuperAdminEmail = () => {
  return (process.env.SUPER_ADMIN_EMAIL || DEFAULT_SUPER_ADMIN_EMAIL)
    .trim()
    .toLowerCase();
};

export const isSuperAdminEmail = (email) => {
  if (!email || typeof email !== "string") return false;
  return email.trim().toLowerCase() === getSuperAdminEmail();
};

export const escapeRegex = (value = "") => {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

export const sanitizeUser = (user) => {
  if (!user) return null;
  const obj = typeof user.toObject === "function" ? user.toObject() : { ...user };
  delete obj.password;
  delete obj.resetOtp;
  delete obj.otpExpires;
  if (isSuperAdminEmail(obj.email)) {
    obj.role = "superAdmin";
    obj.status = "active";
  } else if (!obj.status) {
    obj.status = "active";
  }
  return obj;
};
