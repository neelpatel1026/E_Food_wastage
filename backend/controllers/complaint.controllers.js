import Complaint from "../models/complaint.model.js";
import User from "../models/user.model.js";
import Order from "../models/order.model.js";
import Shop from "../models/shop.model.js";
import Item from "../models/item.model.js";
import { logActivity } from "../utils/activityLogger.js";
import { createNotification } from "../utils/notify.js";

const ALLOWED_CATEGORIES = [
  "Expired / Unsafe Food",
  "Food Quality",
  "Late Delivery",
  "Missing Item",
  "Payment Issue",
  "Account / App Issue",
  "Other",
];

const ALLOWED_STATUSES = ["open", "in_progress", "resolved", "closed"];
const ALLOWED_PRIORITIES = ["low", "medium", "high", "critical"];

export const createComplaint = async (req, res) => {
  try {
    const { category, subject, description, orderId } = req.body;

    if (!subject?.trim() || !description?.trim()) {
      return res.status(400).json({ message: "Subject and description are required." });
    }
    const resolvedCategory = ALLOWED_CATEGORIES.includes(category) ? category : "Other";
    const user = await User.findById(req.userId).select("role fullName");
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    let validOrderId = null;
    if (orderId) {
      const order = await Order.findById(orderId).select("_id");
      if (order) validOrderId = order._id;
    }

    // Auto-escalate food-safety complaints to critical priority
    const priority =
      resolvedCategory === "Expired / Unsafe Food"
        ? "critical"
        : resolvedCategory === "Payment Issue" || resolvedCategory === "Missing Item"
        ? "high"
        : "medium";

    const complaint = await Complaint.create({
      user: req.userId,
      userRole: user.role,
      order: validOrderId,
      category: resolvedCategory,
      subject: subject.trim(),
      description: description.trim(),
      priority,
      status: "open",
    });

    logActivity(req, {
      activityType: "System",
      action: resolvedCategory === "Expired / Unsafe Food" ? "Safety Complaint Filed" : "Complaint Filed",
      targetEntity: "Complaint",
      entityId: complaint._id,
      description: `${user.fullName} (${user.role}) filed ${complaint.ticketNumber}: ${complaint.subject}`,
      status: priority === "critical" ? "warning" : "info",
    });

    return res.status(201).json(complaint);
  } catch (error) {
    return res.status(500).json({ message: `Failed to submit complaint: ${error.message}` });
  }
};

export const getMyComplaints = async (req, res) => {
  try {
    const complaints = await Complaint.find({ user: req.userId })
      .populate("order", "orderNumber totalAmount createdAt")
      .sort({ createdAt: -1 });
    return res.status(200).json(complaints);
  } catch (error) {
    return res.status(500).json({ message: `Failed to load complaints: ${error.message}` });
  }
};

export const getAdminComplaints = async (req, res) => {
  try {
    const { status = "", priority = "" } = req.query;
    const query = {};
    if (status && ALLOWED_STATUSES.includes(status)) query.status = status;
    if (priority && ALLOWED_PRIORITIES.includes(priority)) query.priority = priority;

    const complaints = await Complaint.find(query)
      .populate("user", "fullName email mobile role")
      .populate({
        path: "order",
        select: "orderNumber totalAmount paymentStatus createdAt shopOrders.shop",
        populate: { path: "shopOrders.shop", select: "name status city" },
      })
      .populate("resolvedBy", "fullName email")
      .sort({ createdAt: -1 });

    return res.status(200).json(complaints);
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch complaints: ${error.message}` });
  }
};

export const updateAdminComplaint = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, priority, adminResponse } = req.body;

    const complaint = await Complaint.findById(id);
    if (!complaint) {
      return res.status(404).json({ message: "Complaint ticket not found." });
    }

    if (status && ALLOWED_STATUSES.includes(status)) {
      complaint.status = status;
      if (status === "resolved" || status === "closed") {
        complaint.resolvedBy = req.userId;
        complaint.resolvedAt = new Date();
      }
    }
    if (priority && ALLOWED_PRIORITIES.includes(priority)) {
      complaint.priority = priority;
    }
    if (adminResponse !== undefined) {
      complaint.adminResponse = String(adminResponse).trim();
    }

    await complaint.save();
    await complaint.populate([
      { path: "user", select: "fullName email mobile role" },
      {
        path: "order",
        select: "orderNumber totalAmount paymentStatus createdAt shopOrders.shop",
        populate: { path: "shopOrders.shop", select: "name status city" },
      },
      { path: "resolvedBy", select: "fullName email" },
    ]);

    logActivity(req, {
      activityType: "Admin",
      action: "Complaint Updated",
      targetEntity: "Complaint",
      entityId: complaint._id,
      description: `Admin updated ${complaint.ticketNumber} to "${complaint.status}"`,
      status: complaint.status === "resolved" ? "success" : "info",
    });

    return res.status(200).json(complaint);
  } catch (error) {
    return res.status(500).json({ message: `Failed to update complaint: ${error.message}` });
  }
};

export const suspendShopFromComplaint = async (req, res) => {
  try {
    const { id } = req.params;
    const { shopId: bodyShopId } = req.body || {};

    const complaint = await Complaint.findById(id).populate("order", "shopOrders.shop shopOrders.owner orderNumber");
    if (!complaint) {
      return res.status(404).json({ message: "Complaint ticket not found." });
    }

    const targetShopId = bodyShopId || complaint.order?.shopOrders?.[0]?.shop;
    if (!targetShopId) {
      return res.status(400).json({ message: "No restaurant is linked to this complaint ticket." });
    }

    const shop = await Shop.findById(targetShopId);
    if (!shop) {
      return res.status(404).json({ message: "Restaurant not found." });
    }

    // Immediately disable shop and flag all its live items off the platform
    shop.status = "disabled";
    await shop.save();

    await Item.updateMany(
      { shop: shop._id },
      { $set: { isAvailable: false, safetyStatus: "flagged", autoListedOffAt: new Date() } }
    );

    complaint.status = "in_progress";
    complaint.priority = "critical";
    complaint.adminResponse =
      complaint.adminResponse ||
      `Emergency action: "${shop.name}" was immediately suspended pending food-safety review.`;
    await complaint.save();

    createNotification({
      userId: shop.owner,
      title: "Business Suspended — Food Safety Alert",
      message: `"${shop.name}" has been temporarily suspended following complaint ${complaint.ticketNumber}. Contact admin support.`,
      type: "safety",
      link: "/support",
      io: req.app.get("io"),
    });

    logActivity(req, {
      activityType: "Admin",
      action: "Emergency Shop Suspension",
      targetEntity: "Shop",
      entityId: shop._id,
      description: `Admin immediately suspended "${shop.name}" and delisted all items due to ${complaint.ticketNumber} (${complaint.category})`,
      status: "failed",
    });

    await complaint.populate([
      { path: "user", select: "fullName email mobile role" },
      {
        path: "order",
        select: "orderNumber totalAmount paymentStatus createdAt shopOrders.shop",
        populate: { path: "shopOrders.shop", select: "name status city" },
      },
      { path: "resolvedBy", select: "fullName email" },
    ]);

    return res.status(200).json({
      message: `"${shop.name}" suspended immediately and all listings delisted.`,
      complaint,
    });
  } catch (error) {
    return res.status(500).json({ message: `Emergency suspension failed: ${error.message}` });
  }
};
