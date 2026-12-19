import mongoose from "mongoose";

const donationSchema = new mongoose.Schema(
  {
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    itemName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    category: {
      type: String,
      default: "Meals",
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    estimatedWeightKg: {
      type: Number,
      default: 0,
      min: 0,
    },
    foodType: {
      type: String,
      enum: ["veg", "non veg"],
      default: "veg",
    },
    storageType: {
      type: String,
      enum: ["ambient", "refrigerated", "frozen", "hot_held"],
      default: "ambient",
    },
    preparedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    pickupWindowEnd: {
      type: Date,
      required: true,
    },
    pickupAddress: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    safetyConfirmed: {
      type: Boolean,
      required: true,
      default: false,
    },
    notes: {
      type: String,
      default: "",
      maxlength: 300,
    },
    status: {
      type: String,
      enum: ["available", "claimed", "picked_up", "expired", "cancelled"],
      default: "available",
      index: true,
    },
    claimedByNgo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ngo",
      default: null,
    },
    claimedAt: {
      type: Date,
      default: null,
    },
    pickedUpAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

donationSchema.index({ city: 1, status: 1, expiresAt: 1 });

const Donation = mongoose.model("Donation", donationSchema);
export default Donation;
