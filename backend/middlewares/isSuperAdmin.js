import User from "../models/user.model.js";
import { isSuperAdminEmail } from "../utils/superAdmin.js";

const isSuperAdmin = async (req, res, next) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ message: "Authentication required." });
    }

    const user = await User.findById(req.userId).select("-password -resetOtp -otpExpires");
    if (!user) {
      return res.status(401).json({ message: "User account not found." });
    }

    if (user.status === "suspended" && !isSuperAdminEmail(user.email)) {
      return res.status(403).json({ message: "Account is suspended." });
    }

    if (!isSuperAdminEmail(user.email)) {
      return res.status(403).json({ message: "Access denied. Super Admin required." });
    }

    if (user.role !== "superAdmin") {
      user.role = "superAdmin";
      await user.save();
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("[isSuperAdmin] Error:", error.message);
    return res.status(500).json({ message: "Authorization check failed." });
  }
};

export default isSuperAdmin;
