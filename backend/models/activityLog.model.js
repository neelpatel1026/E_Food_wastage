import mongoose from "mongoose";

const activityLogSchema = new mongoose.Schema(
  {
    activityType: {
      type: String,
      enum: ["Authentication", "Orders", "Payments", "Delivery", "Users", "Shops", "Food", "Admin", "System"],
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    userName: {
      type: String,
      default: "Guest",
    },
    userRole: {
      type: String,
      default: "guest",
      index: true,
    },
    email: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    targetEntity: {
      type: String,
      default: "",
    },
    entityId: {
      type: String,
      default: "",
    },
    description: {
      type: String,
      default: "",
    },
    ipAddress: {
      type: String,
      default: "",
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      enum: ["success", "failed", "warning", "info", "neutral"],
      default: "success",
      index: true,
    },
  },
  { timestamps: true }
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ userRole: 1, createdAt: -1 });
activityLogSchema.index({ activityType: 1, status: 1, createdAt: -1 });
activityLogSchema.index({ userId: 1, createdAt: -1 });

const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);
export default ActivityLog;
