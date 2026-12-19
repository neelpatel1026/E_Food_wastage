import mongoose from "mongoose";

const platformSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: "platform",
    },
    platformName: {
      type: String,
      default: "Rebite",
      trim: true,
    },
    upiId: {
      type: String,
      default: () => process.env.UPI_ID || "rebite@upi",
      trim: true,
    },
    upiQrCodeUrl: {
      type: String,
      default: () => process.env.UPI_QR_CODE_URL || "",
      trim: true,
    },
    deliveryFee: {
      type: Number,
      default: 40,
      min: 0,
    },
    platformFee: {
      type: Number,
      default: 0,
      min: 0,
    },
    commissionPercent: {
      type: Number,
      default: 10,
      min: 0,
      max: 50,
    },
    freeDeliveryThreshold: {
      type: Number,
      default: 500,
      min: 0,
    },
    minOrderAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    defaultRiderPayout: {
      type: Number,
      default: 50,
      min: 0,
    },
    autoExpiryDiscountThreshold: {
      type: Number,
      default: 0.2,
      min: 0,
      max: 1,
    },
    autoExpiryDiscountPercent: {
      type: Number,
      default: 20,
      min: 0,
      max: 90,
    },
    defaultCutoffMinutes: {
      type: Number,
      default: 30,
      min: 0,
      max: 360,
    },
    minRemainingMinutesToList: {
      type: Number,
      default: 45,
      min: 15,
      max: 360,
    },
    requireFoodSafetyChecklist: {
      type: Boolean,
      default: true,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    supportEmail: {
      type: String,
      default: () => process.env.SUPER_ADMIN_EMAIL || "neelpatel8422@gmail.com",
      trim: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

const PlatformSettings = mongoose.model("PlatformSettings", platformSettingsSchema);
export default PlatformSettings;
