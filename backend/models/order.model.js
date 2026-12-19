import crypto from "crypto";
import mongoose from "mongoose";

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    changedAt: { type: Date, default: Date.now },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const shopOrderItemSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Item",
      required: true,
    },
    name: { type: String, required: true },
    originalPrice: { type: Number, default: 0, min: 0 },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { timestamps: true }
);

const shopOrderSchema = new mongoose.Schema(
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
    subtotal: { type: Number, required: true, min: 0 },
    commissionRate: { type: Number, default: 10, min: 0, max: 50 },
    commissionAmount: { type: Number, default: 0, min: 0 },
    ownerPayout: { type: Number, default: 0, min: 0 },
    shopOrderItems: [shopOrderItemSchema],
    status: {
      type: String,
      enum: ["pending", "preparing", "ready for pickup", "out of delivery", "delivered", "cancelled", "rejected"],
      default: "pending",
      index: true,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: () => [{ status: "pending", changedAt: new Date(), note: "Order placed" }],
    },
    assignment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DeliveryAssignment",
      default: null,
    },
    assignedDeliveryBoy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    pickupOtp: {
      type: String,
      default: null,
    },
    pickupOtpExpires: {
      type: Date,
      default: null,
    },
    pickupVerifiedAt: {
      type: Date,
      default: null,
    },
    deliveryOtp: {
      type: String,
      default: null,
    },
    otpExpires: {
      type: Date,
      default: null,
    },
    deliveryRated: {
      type: Boolean,
      default: false,
    },
    pickedUpAt: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    cancellationReason: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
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
    fulfillmentType: {
      type: String,
      enum: ["delivery", "pickup"],
      default: "delivery",
    },
    scheduledPickupSlot: {
      type: String,
      default: "",
      trim: true,
    },
    walletUsed: {
      type: Number,
      default: 0,
      min: 0,
    },
    accounting: {
      originalFoodTotal: { type: Number, default: 0, min: 0 },
      foodSubtotal: { type: Number, default: 0, min: 0 },
      discountSavings: { type: Number, default: 0, min: 0 },
      deliveryFee: { type: Number, default: 0, min: 0 },
      commissionRate: { type: Number, default: 10, min: 0, max: 50 },
      commissionAmount: { type: Number, default: 0, min: 0 },
      commissionGst: { type: Number, default: 0, min: 0 },
      deliveryGst: { type: Number, default: 0, min: 0 },
      ownerPayout: { type: Number, default: 0, min: 0 },
      refundAmount: { type: Number, default: 0, min: 0 },
      netPlatformRevenue: { type: Number, default: 0 },
      settlementStatus: {
        type: String,
        enum: ["pending", "settled", "refunded"],
        default: "pending",
      },
    },
    paymentMethod: {
      type: String,
      enum: ["cod", "online"],
      required: true,
      index: true,
    },
    deliveryAddress: {
      text: { type: String, required: true },
      latitude: { type: Number },
      longitude: { type: Number },
    },
    itemsSubtotal: { type: Number, default: 0, min: 0 },
    deliveryFee: { type: Number, default: 0, min: 0 },
    platformFee: { type: Number, default: 0, min: 0 },
    discountSavings: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, default: "", uppercase: true, trim: true },
    couponDiscount: { type: Number, default: 0, min: 0 },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    notes: {
      type: String,
      default: "",
      maxlength: 300,
    },
    shopOrders: [shopOrderSchema],
    payment: {
      type: Boolean,
      default: false,
    },
    razorpayOrderId: {
      type: String,
      default: "",
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      default: "",
    },
    paymentStatus: {
      type: String,
      enum: ["Pending", "Under Verification", "Verified", "Rejected", "Refunded"],
      default: "Pending",
      index: true,
    },
    paymentScreenshot: {
      type: String,
      default: "",
    },
    paymentUTR: {
      type: String,
      default: "",
    },
    paymentTime: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

orderSchema.pre("validate", function generateOrderNumber() {
  if (!this.orderNumber) {
    const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, "");
    const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
    this.orderNumber = `RBT-${datePart}-${rand}`;
  }
});

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ "shopOrders.owner": 1, createdAt: -1 });
orderSchema.index({ "shopOrders.assignedDeliveryBoy": 1, "shopOrders.status": 1, "shopOrders.deliveredAt": -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

const Order = mongoose.model("Order", orderSchema);
export default Order;