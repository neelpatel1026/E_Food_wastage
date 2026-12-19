import mongoose from "mongoose";

const shopSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },
    image: {
      type: String,
      required: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    email: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    cuisineTypes: {
      type: [String],
      default: [],
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    pincode: {
      type: String,
      default: "",
      trim: true,
    },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: [0, 0] }, // [longitude, latitude]
    },
    openingHours: {
      open: { type: String, default: "09:00" },
      close: { type: String, default: "22:00" },
    },
    isOpen: {
      type: Boolean,
      default: true,
    },
    prepTimeMinutes: {
      type: Number,
      default: 20,
      min: 1,
    },
    minOrderAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    deliveryRadiusKm: {
      type: Number,
      default: 10,
      min: 1,
    },
    rating: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      count: { type: Number, default: 0, min: 0 },
    },
    items: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Item",
      },
    ],
    fssaiNumber: {
      type: String,
      default: "",
      trim: true,
    },
    fssaiVerified: {
      type: Boolean,
      default: false,
    },
    parentShop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      default: null,
      index: true,
    },
    branchLabel: {
      type: String,
      default: "Main Branch",
      trim: true,
      maxlength: 80,
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    featuredUntil: {
      type: Date,
      default: null,
    },
    subscription: {
      plan: {
        type: String,
        enum: ["starter", "growth", "pro"],
        default: "starter",
      },
      status: {
        type: String,
        enum: ["active", "cancelled"],
        default: "active",
      },
      priceMonthly: { type: Number, default: 0 },
      commissionRate: { type: Number, default: 10, min: 0, max: 50 },
      maxBranches: { type: Number, default: 1 },
      featuredIncluded: { type: Boolean, default: false },
      startedAt: { type: Date, default: Date.now },
      renewsAt: { type: Date, default: null },
    },
    autoReportFrequency: {
      type: String,
      enum: ["off", "daily", "weekly", "monthly"],
      default: "weekly",
    },
    lastReportSentAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "disabled"],
      default: "approved",
      index: true,
    },
  },
  { timestamps: true }
);

shopSchema.index({ location: "2dsphere" });
shopSchema.index({ city: 1, status: 1, isOpen: 1 });
shopSchema.index({ name: "text", cuisineTypes: "text", city: "text" });

const Shop = mongoose.model("Shop", shopSchema);
export default Shop;