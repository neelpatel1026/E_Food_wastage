import crypto from "crypto";
import mongoose from "mongoose";

const savedAddressSchema = new mongoose.Schema(
  {
    label: { type: String, enum: ["Home", "Work", "Other"], default: "Home" },
    addressLine: { type: String, required: true, trim: true },
    landmark: { type: String, default: "", trim: true },
    city: { type: String, default: "", trim: true },
    pincode: { type: String, default: "", trim: true },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: [0, 0] }, // [longitude, latitude]
    },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
    },
    mobile: {
      type: String,
      required: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ["user", "owner", "deliveryBoy", "superAdmin"],
      required: true,
      default: "user",
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
      index: true,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    resetOtp: {
      type: String,
    },
    isOtpVerified: {
      type: Boolean,
      default: false,
    },
    otpExpires: {
      type: Date,
    },
    socketId: {
      type: String,
      default: null,
    },
    fcmTokens: {
      type: [String],
      default: [],
    },
    isOnline: {
      type: Boolean,
      default: false,
      index: true,
    },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: [0, 0] }, // [longitude, latitude]
    },
    savedAddresses: {
      type: [savedAddressSchema],
      default: [],
    },
    favoriteShops: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Shop",
      },
    ],
    deliveryProfile: {
      vehicleType: {
        type: String,
        enum: ["bike", "scooter", "bicycle", "ev"],
        default: "bike",
      },
      vehicleNumber: { type: String, default: "", trim: true },
      licenseNumber: { type: String, default: "", trim: true },
      idProofNumber: { type: String, default: "", trim: true },
      documentStatus: {
        type: String,
        enum: ["pending", "verified", "rejected"],
        default: "pending",
      },
      adminApproved: {
        type: Boolean,
        default: false,
      },
      verifiedAt: {
        type: Date,
        default: null,
      },
    },
    deliveryRating: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      count: { type: Number, default: 0, min: 0 },
    },
    referralCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },
    referredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    loyaltyPoints: {
      type: Number,
      default: 0,
      min: 0,
    },
    pointsHistory: {
      type: [
        {
          delta: { type: Number, required: true },
          reason: { type: String, default: "" },
          orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    walletBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    walletTransactions: {
      type: [
        {
          type: { type: String, enum: ["credit", "debit"], required: true },
          amount: { type: Number, required: true, min: 0 },
          source: { type: String, default: "cashback" },
          note: { type: String, default: "" },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.resetOtp;
        delete ret.otpExpires;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.pre("validate", function ensureReferralCode() {
  if (!this.referralCode) {
    const codePart = crypto.randomBytes(3).toString("hex").toUpperCase();
    this.referralCode = `REB-${codePart}`;
  }
});

userSchema.index({ location: "2dsphere" });
userSchema.index({ role: 1, isOnline: 1, status: 1 });
userSchema.index({ createdAt: -1 });

const User = mongoose.model("User", userSchema);
export default User;