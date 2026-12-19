import crypto from "crypto";
import User from "../models/user.model.js";
import bcrypt from "bcryptjs";
import genToken from "../utils/token.js";
import { sendOtpMail } from "../utils/mail.js";
import { logActivity } from "../utils/activityLogger.js";
import { isSuperAdminEmail, sanitizeUser } from "../utils/superAdmin.js";
import jwt from "jsonwebtoken";

const ALLOWED_SIGNUP_ROLES = ["user", "owner", "deliveryBoy"];

const getCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
};

const setAuthCookie = (res, token) => {
  res.cookie("token", token, getCookieOptions());
};

const clearAuthCookie = (res) => {
  const { maxAge: _maxAge, ...clearOpts } = getCookieOptions();
  res.clearCookie("token", clearOpts);
};

export const signUp = async (req, res) => {
  try {
    const fullName = req.body.fullName?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password || "";
    const mobile = req.body.mobile?.trim() || "";
    const requestedRole = req.body.role;

    if (!fullName || !email || !password || !mobile) {
      return res.status(400).json({ message: "All fields are required." });
    }

    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({ message: "User already exists." });
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters." });
    }
    if (mobile.length < 10) {
      return res
        .status(400)
        .json({ message: "Mobile number must be at least 10 digits." });
    }

    const assignedRole = isSuperAdminEmail(email)
      ? "superAdmin"
      : ALLOWED_SIGNUP_ROLES.includes(requestedRole)
      ? requestedRole
      : "user";

    const hashedPassword = await bcrypt.hash(password, 10);
    user = await User.create({
      fullName,
      email,
      role: assignedRole,
      status: "active",
      mobile,
      password: hashedPassword,
    });

    const token = await genToken(user._id);
    setAuthCookie(res, token);

    logActivity(
      { ...req, userId: user._id },
      {
        activityType: "Authentication",
        action: "User Registered",
        userId: user._id,
        targetEntity: "User",
        entityId: user._id,
        description: `Successfully registered ${assignedRole} account for ${fullName} (${email})`,
        status: "success",
      }
    );

    return res.status(201).json(sanitizeUser(user));
  } catch (error) {
    return res.status(500).json({ message: `Sign up error: ${error.message}` });
  }
};

export const signIn = async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password || "";

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "User does not exist." });
    }

    if (!user.password) {
      return res.status(400).json({
        message: "This account uses Google Sign-In. Please continue with Google.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      logActivity(
        { ...req, userId: user._id },
        {
          activityType: "Authentication",
          action: "Failed Login Attempt",
          userId: user._id,
          targetEntity: "User",
          entityId: user._id,
          description: `Incorrect password attempt for ${user.email}`,
          status: "failed",
        }
      );
      return res.status(400).json({ message: "Incorrect password." });
    }

    if (user.status === "suspended" && !isSuperAdminEmail(user.email)) {
      return res.status(403).json({
        message: "Your account has been suspended. Please contact support.",
      });
    }

    if (isSuperAdminEmail(user.email) && (user.role !== "superAdmin" || user.status !== "active")) {
      user.role = "superAdmin";
      user.status = "active";
    }
    user.lastLoginAt = new Date();
    await user.save();

    const token = await genToken(user._id);
    setAuthCookie(res, token);

    logActivity(
      { ...req, userId: user._id },
      {
        activityType: "Authentication",
        action: isSuperAdminEmail(user.email) ? "Admin Logged In" : "User Logged In",
        userId: user._id,
        targetEntity: "User",
        entityId: user._id,
        description: `${user.fullName} (${user.email}) logged in successfully`,
        status: "success",
      }
    );

    return res.status(200).json(sanitizeUser(user));
  } catch (error) {
    return res.status(500).json({ message: `Sign in error: ${error.message}` });
  }
};

export const signOut = async (req, res) => {
  try {
    const token = req.cookies.token;
    let userId = null;
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        userId = decoded?.userId;
      } catch {
        // ignore invalid/expired token during signout
      }
    }

    clearAuthCookie(res);

    if (userId) {
      logActivity(
        { ...req, userId },
        {
          activityType: "Authentication",
          action: "User Logged Out",
          userId,
          targetEntity: "User",
          entityId: userId,
          description: "User logged out successfully",
          status: "success",
        }
      );
    }

    return res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    return res.status(500).json({ message: `Sign out error: ${error.message}` });
  }
};

export const sendOtp = async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ message: "Email is required." });
    }
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "User does not exist." });
    }
    const otp = crypto.randomInt(100000, 1000000).toString();
    user.resetOtp = otp;
    user.otpExpires = new Date(Date.now() + 5 * 60 * 1000);
    user.isOtpVerified = false;
    await user.save();

    try {
      await sendOtpMail(email, otp);
    } catch (mailError) {
      console.warn("[sendOtp] Nodemailer failed to send email:", mailError.message || mailError);
      if (process.env.NODE_ENV !== "production") {
        console.log(`[sendOtp] DEV OTP for ${email}: ${otp}`);
        return res.status(200).json({
          success: true,
          message: "OTP generated (email fallback in development).",
          otp,
        });
      }
      return res.status(400).json({
        success: false,
        message: "Unable to deliver OTP via email. Please check mail configuration.",
      });
    }

    return res.status(200).json({ message: "OTP sent successfully" });
  } catch (error) {
    console.error("[sendOtp] Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to send OTP",
    });
  }
};

export const verifyOtp = async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const otp = String(req.body.otp || "").trim();
    const user = await User.findOne({ email });
    if (!user || !user.resetOtp || user.resetOtp !== otp || !user.otpExpires || user.otpExpires < Date.now()) {
      return res.status(400).json({ message: "Invalid or expired OTP." });
    }
    user.isOtpVerified = true;
    user.resetOtp = undefined;
    user.otpExpires = undefined;
    await user.save();

    logActivity(
      { ...req, userId: user._id },
      {
        activityType: "Authentication",
        action: "OTP Verified",
        userId: user._id,
        targetEntity: "User",
        entityId: user._id,
        description: `OTP verification successful for ${email}`,
        status: "success",
      }
    );

    return res.status(200).json({ message: "OTP verified successfully" });
  } catch (error) {
    return res.status(500).json({ message: `Verify OTP error: ${error.message}` });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const newPassword = req.body.newPassword || "";
    if (newPassword.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }
    const user = await User.findOne({ email });
    if (!user || !user.isOtpVerified) {
      return res.status(400).json({ message: "OTP verification required." });
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    user.isOtpVerified = false;
    await user.save();

    logActivity(
      { ...req, userId: user._id },
      {
        activityType: "Authentication",
        action: "Password Changed",
        userId: user._id,
        targetEntity: "User",
        entityId: user._id,
        description: `Password reset successfully for ${email}`,
        status: "success",
      }
    );

    return res.status(200).json({ message: "Password reset successfully" });
  } catch (error) {
    return res.status(500).json({ message: `Reset password error: ${error.message}` });
  }
};

export const googleAuth = async (req, res) => {
  try {
    const fullName = req.body.fullName?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const mobile = req.body.mobile?.trim();
    const requestedRole = req.body.role;

    if (!email) {
      return res.status(400).json({ message: "Email is required for Google Sign-In." });
    }

    const isAdminAccount = isSuperAdminEmail(email);
    let user = await User.findOne({ email });

    if (!user) {
      if (isAdminAccount) {
        user = await User.create({
          fullName: fullName || "Super Admin",
          email,
          mobile: mobile || "0000000000",
          role: "superAdmin",
          status: "active",
          isEmailVerified: true,
          lastLoginAt: new Date(),
        });
      } else {
        if (!fullName || !mobile || !requestedRole) {
          return res
            .status(400)
            .json({ message: "User does not exist. Please sign up first." });
        }
        const assignedRole = ALLOWED_SIGNUP_ROLES.includes(requestedRole)
          ? requestedRole
          : "user";
        user = await User.create({
          fullName,
          email,
          mobile,
          role: assignedRole,
          status: "active",
          isEmailVerified: true,
          lastLoginAt: new Date(),
        });
      }
    } else {
      if (user.status === "suspended" && !isAdminAccount) {
        return res.status(403).json({
          message: "Your account has been suspended. Please contact support.",
        });
      }
      if (isAdminAccount && (user.role !== "superAdmin" || user.status !== "active")) {
        user.role = "superAdmin";
        user.status = "active";
      }
      user.isEmailVerified = true;
      user.lastLoginAt = new Date();
      await user.save();
    }

    const token = await genToken(user._id);
    setAuthCookie(res, token);

    logActivity(
      { ...req, userId: user._id },
      {
        activityType: "Authentication",
        action: isAdminAccount ? "Admin Google Login" : "Google Login",
        userId: user._id,
        targetEntity: "User",
        entityId: user._id,
        description: `Google Sign-In successful for ${user.fullName} (${user.email})`,
        status: "success",
      }
    );

    return res.status(200).json(sanitizeUser(user));
  } catch (error) {
    return res.status(500).json({ message: `Google Auth error: ${error.message}` });
  }
};
