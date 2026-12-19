import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { isSuperAdminEmail } from "../utils/superAdmin.js";

const isAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.token;
    if (!token) {
      return res.status(401).json({ message: "Access denied. No token provided." });
    }
    const decodeToken = jwt.verify(token, process.env.JWT_SECRET);
    if (!decodeToken?.userId) {
      return res.status(401).json({ message: "Access denied. Invalid token." });
    }

    const user = await User.findById(decodeToken.userId).select("email role status");
    if (!user) {
      return res.status(401).json({ message: "Access denied. User account not found." });
    }

    if (user.status === "suspended" && !isSuperAdminEmail(user.email)) {
      return res.status(403).json({ message: "Your account has been suspended. Please contact support." });
    }

    req.userId = decodeToken.userId;
    req.userRole = isSuperAdminEmail(user.email) ? "superAdmin" : user.role;
    req.userEmail = user.email;
    next();
  } catch (error) {
    console.error(`[isAuth] Error verifying token: ${error.message}`);
    return res.status(401).json({ message: "Access denied. Invalid token." });
  }
};

export default isAuth;
