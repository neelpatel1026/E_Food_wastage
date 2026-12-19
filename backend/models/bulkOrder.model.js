import mongoose from "mongoose";

const bulkOrderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      default: null,
    },
    organizationName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    eventType: {
      type: String,
      enum: ["Office Lunch", "Community Meal", "NGO Drive", "College Event", "Party", "Other"],
      default: "Office Lunch",
    },
    mealCount: {
      type: Number,
      required: true,
      min: 10,
    },
    dietPreference: {
      type: String,
      enum: ["veg", "non veg", "mixed"],
      default: "veg",
    },
    eventDate: {
      type: Date,
      required: true,
    },
    budget: {
      type: Number,
      default: 0,
      min: 0,
    },
    deliveryAddress: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      default: "",
      trim: true,
    },
    notes: {
      type: String,
      default: "",
      maxlength: 400,
    },
    quotedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ["requested", "quoted", "accepted", "completed", "cancelled"],
      default: "requested",
      index: true,
    },
    adminNotes: {
      type: String,
      default: "",
      maxlength: 300,
    },
  },
  { timestamps: true }
);

bulkOrderSchema.index({ status: 1, createdAt: -1 });

const BulkOrder = mongoose.model("BulkOrder", bulkOrderSchema);
export default BulkOrder;
