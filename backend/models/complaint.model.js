import crypto from "crypto";
import mongoose from "mongoose";

const complaintSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      unique: true,
      sparse: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    userRole: {
      type: String,
      enum: ["user", "owner", "deliveryBoy", "superAdmin"],
      default: "user",
      index: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },
    category: {
      type: String,
      enum: [
        "Expired / Unsafe Food",
        "Food Quality",
        "Late Delivery",
        "Missing Item",
        "Payment Issue",
        "Account / App Issue",
        "Other",
      ],
      required: true,
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
      index: true,
    },
    status: {
      type: String,
      enum: ["open", "in_progress", "resolved", "closed"],
      default: "open",
      index: true,
    },
    adminResponse: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

complaintSchema.pre("validate", function generateTicketNumber() {
  if (!this.ticketNumber) {
    const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, "");
    const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
    this.ticketNumber = `TKT-${datePart}-${rand}`;
  }
});

complaintSchema.index({ status: 1, priority: 1, createdAt: -1 });
complaintSchema.index({ user: 1, createdAt: -1 });

const Complaint = mongoose.model("Complaint", complaintSchema);
export default Complaint;
