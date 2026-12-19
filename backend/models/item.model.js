import mongoose from "mongoose";

const itemSchema = new mongoose.Schema(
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
      maxlength: 400,
    },
    image: {
      type: String,
      required: true,
    },
    images: {
      type: [String],
      default: [],
    },
    pickupAvailable: {
      type: Boolean,
      default: true,
    },
    deliveryAvailable: {
      type: Boolean,
      default: true,
    },
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: [
        "Bakery",
        "Meals",
        "Snacks",
        "Main Course",
        "Desserts",
        "Pizza",
        "Burgers",
        "Sandwiches",
        "South Indian",
        "North Indian",
        "Chinese",
        "Fast Food",
        "Others",
      ],
      required: true,
      index: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    dynamicDiscountEnabled: {
      type: Boolean,
      default: false,
    },
    discountRules: {
      type: [
        {
          minHoursLeft: { type: Number, default: 2 },
          maxStock: { type: Number, default: 10 },
          discountPercent: { type: Number, min: 0, max: 90, default: 20 },
        },
      ],
      default: [],
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    soldCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxPerOrder: {
      type: Number,
      default: 10,
      min: 1,
    },
    foodType: {
      type: String,
      enum: ["veg", "non veg"],
      required: true,
      index: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
    prepTimeMinutes: {
      type: Number,
      default: 15,
      min: 1,
    },
    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    preparedAt: {
      type: Date,
      default: null,
    },
    storageType: {
      type: String,
      enum: ["ambient", "refrigerated", "frozen", "hot_held"],
      default: "ambient",
      index: true,
    },
    storageInstructions: {
      type: String,
      default: "",
      trim: true,
      maxlength: 250,
    },
    allergens: {
      type: [String],
      default: [],
    },
    cutoffMinutesBeforeExpiry: {
      type: Number,
      default: 30,
      min: 0,
      max: 360,
    },
    autoListedOffAt: {
      type: Date,
      default: null,
    },
    deadlineReminderSentAt: {
      type: Date,
      default: null,
    },
    safetyChecks: {
      preparedFresh: { type: Boolean, default: false },
      properlyStored: { type: Boolean, default: false },
      sealedPackaging: { type: Boolean, default: false },
      withinUseBy: { type: Boolean, default: false },
      confirmedAt: { type: Date, default: null },
      confirmedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
    },
    safetyStatus: {
      type: String,
      enum: ["verified", "pending_review", "flagged", "auto_delisted"],
      default: "pending_review",
      index: true,
    },
    rating: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      count: { type: Number, default: 0, min: 0 },
    },
  },
  { timestamps: true }
);

itemSchema.index({ shop: 1, isAvailable: 1, expiresAt: 1 });
itemSchema.index({ isAvailable: 1, safetyStatus: 1, expiresAt: 1 });
itemSchema.index({ category: 1, foodType: 1, discount: -1 });
itemSchema.index({ name: "text", description: "text", category: "text", tags: "text" });

const Item = mongoose.model("Item", itemSchema);
export default Item;
