import User from "../models/user.model.js";
import Shop from "../models/shop.model.js";
import Order from "../models/order.model.js";
import Item from "../models/item.model.js";
import DeliveryAssignment from "../models/deliveryAssignment.model.js";
import ActivityLog from "../models/activityLog.model.js";
import PlatformSettings from "../models/settings.model.js";
import Coupon from "../models/coupon.model.js";
import Review from "../models/review.model.js";
import { logActivity } from "../utils/activityLogger.js";
import { escapeRegex, isSuperAdminEmail, sanitizeUser } from "../utils/superAdmin.js";
import { getIO } from "../utils/socketEmitter.js";
import { evaluateFoodSafety, getSafetySettings } from "../utils/foodSafety.js";
import { createNotification } from "../utils/notify.js";

const ALLOWED_ROLES = ["user", "owner", "deliveryBoy"];
const ALLOWED_USER_STATUSES = ["active", "suspended"];
const ALLOWED_SHOP_STATUSES = ["pending", "approved", "rejected", "disabled"];
const ALLOWED_ORDER_STATUSES = ["pending", "preparing", "out of delivery", "delivered"];
const ALLOWED_LOG_SORTS = ["createdAt", "activityType", "action", "status", "userName"];

/* ================= DASHBOARD STATS ================= */
export const getDashboardStats = async (req, res) => {
  try {
    const now = new Date();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      totalOwners,
      totalDeliveryBoys,
      onlineDeliveryBoys,
      totalShops,
      pendingShops,
      approvedShops,
      totalItems,
      expiredItems,
      expiringSoonItems,
      lowStockItems,
      totalOrders,
      todayOrders,
      pendingOrders,
      preparingOrders,
      outForDeliveryOrders,
      completedOrders,
      pendingPayments,
      verifiedPayments,
      revenueOrders,
      todayRevenueOrders,
      activeAssignments,
    ] = await Promise.all([
      User.countDocuments({ role: "user" }),
      User.countDocuments({ role: "owner" }),
      User.countDocuments({ role: "deliveryBoy" }),
      User.countDocuments({ role: "deliveryBoy", isOnline: true }),
      Shop.countDocuments(),
      Shop.countDocuments({ status: "pending" }),
      Shop.countDocuments({ status: "approved" }),
      Item.countDocuments(),
      Item.countDocuments({ expiresAt: { $ne: null, $lte: now } }),
      Item.countDocuments({ expiresAt: { $gt: now, $lte: next24h } }),
      Item.countDocuments({ stock: { $gt: 0, $lte: 5 } }),
      Order.countDocuments(),
      Order.countDocuments({ createdAt: { $gte: startOfToday } }),
      Order.countDocuments({ "shopOrders.status": "pending" }),
      Order.countDocuments({ "shopOrders.status": "preparing" }),
      Order.countDocuments({ "shopOrders.status": "out of delivery" }),
      Order.countDocuments({ "shopOrders.status": "delivered" }),
      Order.countDocuments({ paymentMethod: "online", paymentStatus: "Under Verification" }),
      Order.countDocuments({ paymentMethod: "online", paymentStatus: "Verified" }),
      Order.find({
        $or: [
          { payment: true },
          { paymentStatus: "Verified" },
          { paymentMethod: "cod", "shopOrders.status": "delivered" },
        ],
      }).select("totalAmount shopOrders"),
      Order.find({
        createdAt: { $gte: startOfToday },
        $or: [
          { payment: true },
          { paymentStatus: "Verified" },
          { paymentMethod: "cod", "shopOrders.status": "delivered" },
        ],
      }).select("totalAmount"),
      DeliveryAssignment.countDocuments({ status: "assigned" }),
    ]);

    const revenue = revenueOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const todayRevenue = todayRevenueOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

    const mealsRescued = revenueOrders.reduce((total, order) => {
      const orderQty = (order.shopOrders || []).reduce(
        (s, so) => s + (so.shopOrderItems || []).reduce((q, i) => q + (i.quantity || 0), 0),
        0
      );
      return total + orderQty;
    }, 0);

    // Industry estimates: ~0.4 kg food rescued & ~1.0 kg CO2e avoided per rescued meal
    const estWasteSavedKg = Number((mealsRescued * 0.4).toFixed(1));
    const estCo2SavedKg = Number((mealsRescued * 1.0).toFixed(1));

    return res.status(200).json({
      stats: {
        totalUsers,
        totalShopOwners: totalOwners,
        totalDeliveryBoys,
        onlineDeliveryBoys,
        activeDeliveries: activeAssignments,
        totalShops,
        pendingShops,
        approvedShops,
        totalItems,
        expiredItems,
        expiringSoonItems,
        lowStockItems,
        totalOrders,
        todayOrders,
        pendingOrders,
        preparingOrders,
        outForDeliveryOrders,
        completedOrders,
        cancelledOrders: 0,
        pendingPayments,
        verifiedPayments,
        revenue,
        todayRevenue,
        mealsRescued,
        estWasteSavedKg,
        estCo2SavedKg,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch stats: ${error.message}` });
  }
};

/* ================= USERS MANAGEMENT ================= */
export const getAdminUsers = async (req, res) => {
  try {
    const { search = "", role = "" } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const query = {};

    if (search.trim()) {
      const safeSearch = escapeRegex(search.trim());
      query.$or = [
        { fullName: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } },
        { mobile: { $regex: safeSearch, $options: "i" } },
      ];
    }

    if (role && [...ALLOWED_ROLES, "superAdmin"].includes(role)) {
      query.role = role;
    }

    const skipIndex = (page - 1) * limit;
    const [usersList, totalCount] = await Promise.all([
      User.find(query)
        .select("-password -resetOtp -otpExpires")
        .skip(skipIndex)
        .limit(limit)
        .sort({ createdAt: -1 }),
      User.countDocuments(query),
    ]);

    return res.status(200).json({
      users: usersList.map(sanitizeUser),
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      currentPage: page,
    });
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch users: ${error.message}` });
  }
};

export const getAdminDeliveryBoys = async (req, res) => {
  try {
    const [boys, completedOrders, activeAssignments] = await Promise.all([
      User.find({ role: "deliveryBoy" })
        .select("-password -resetOtp -otpExpires")
        .sort({ isOnline: -1, createdAt: -1 }),
      Order.find({ "shopOrders.status": "delivered" }).select(
        "shopOrders.assignedDeliveryBoy shopOrders.status shopOrders.deliveredAt"
      ),
      DeliveryAssignment.find({ status: "assigned" })
        .populate("shop", "name")
        .select("assignedTo order shop acceptedAt"),
    ]);

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const deliveryCounts = {};
    const todayCounts = {};
    completedOrders.forEach((order) => {
      (order.shopOrders || []).forEach((so) => {
        if (so.status === "delivered" && so.assignedDeliveryBoy) {
          const id = String(so.assignedDeliveryBoy);
          deliveryCounts[id] = (deliveryCounts[id] || 0) + 1;
          if (so.deliveredAt && new Date(so.deliveredAt) >= startOfToday) {
            todayCounts[id] = (todayCounts[id] || 0) + 1;
          }
        }
      });
    });

    const activeMap = {};
    activeAssignments.forEach((a) => {
      if (a.assignedTo) {
        activeMap[String(a.assignedTo)] = {
          orderId: a.order,
          shopName: a.shop?.name || "Shop",
          acceptedAt: a.acceptedAt,
        };
      }
    });

    const data = boys.map((b) => {
      const id = String(b._id);
      return {
        ...sanitizeUser(b),
        completedDeliveries: deliveryCounts[id] || 0,
        todayDeliveries: todayCounts[id] || 0,
        activeDelivery: activeMap[id] || null,
        isBusy: !!activeMap[id],
      };
    });

    return res.status(200).json(data);
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch delivery boys: ${error.message}` });
  }
};

export const updateDeliveryBoyApproval = async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body; // "approve" | "reject"
    if (!["approve", "reject"].includes(action)) {
      return res.status(400).json({ message: "Invalid approval action." });
    }

    const rider = await User.findById(id);
    if (!rider || rider.role !== "deliveryBoy") {
      return res.status(404).json({ message: "Delivery partner not found." });
    }

    const current = rider.deliveryProfile?.toObject?.() || rider.deliveryProfile || {};
    rider.deliveryProfile = {
      ...current,
      documentStatus: action === "approve" ? "verified" : "rejected",
      adminApproved: action === "approve",
      verifiedAt: action === "approve" ? new Date() : null,
    };
    await rider.save();

    logActivity(req, {
      activityType: "Admin",
      action: action === "approve" ? "Rider Approved" : "Rider Rejected",
      targetEntity: "User",
      entityId: rider._id,
      description: `Admin ${action === "approve" ? "approved" : "rejected"} delivery partner ${rider.fullName}`,
      status: action === "approve" ? "success" : "warning",
    });

    return res.status(200).json({
      message: `Delivery partner ${action === "approve" ? "approved" : "rejected"} successfully.`,
      rider: sanitizeUser(rider),
    });
  } catch (error) {
    return res.status(500).json({ message: `Failed to update approval: ${error.message}` });
  }
};

export const updateAdminUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { fullName, email, mobile, role, status } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const isEditingSuperAdmin = isSuperAdminEmail(user.email);

    if (role !== undefined && !isEditingSuperAdmin && !ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({ message: "Invalid role specified." });
    }

    if (status !== undefined && !ALLOWED_USER_STATUSES.includes(status)) {
      return res.status(400).json({ message: "Invalid status specified." });
    }

    if (isEditingSuperAdmin && status === "suspended") {
      return res.status(400).json({ message: "Cannot suspend the Super Admin account." });
    }

    const oldStatus = user.status || "active";
    const statusChanged = status && !isEditingSuperAdmin && oldStatus !== status;

    if (fullName?.trim()) user.fullName = fullName.trim();
    if (email?.trim() && !isEditingSuperAdmin) user.email = email.trim().toLowerCase();
    if (mobile?.trim()) user.mobile = mobile.trim();
    if (role && !isEditingSuperAdmin) user.role = role;
    if (status && !isEditingSuperAdmin) user.status = status;

    await user.save();

    if (statusChanged) {
      logActivity(req, {
        activityType: "Admin",
        action: status === "suspended" ? "User Blocked" : "User Unblocked",
        targetEntity: "User",
        entityId: user._id,
        description:
          status === "suspended"
            ? `User account ${user.email} was suspended`
            : `User account ${user.email} was activated`,
        status: status === "suspended" ? "warning" : "success",
      });
    } else {
      logActivity(req, {
        activityType: "Admin",
        action: "Profile Updated",
        targetEntity: "User",
        entityId: user._id,
        description: `Admin updated profile details for ${user.email}`,
        status: "success",
      });
    }

    return res.status(200).json({
      message: "User updated successfully",
      user: sanitizeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ message: `Failed to update user: ${error.message}` });
  }
};

export const deleteAdminUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (isSuperAdminEmail(user.email)) {
      return res.status(400).json({ message: "Cannot delete the Super Admin account" });
    }

    await User.findByIdAndDelete(id);

    logActivity(req, {
      activityType: "Admin",
      action: "User Deleted",
      targetEntity: "User",
      entityId: user._id,
      description: `Admin permanently deleted user ${user.fullName} (${user.email})`,
      status: "warning",
    });

    return res.status(200).json({ message: "User deleted successfully" });
  } catch (error) {
    return res.status(500).json({ message: `Failed to delete user: ${error.message}` });
  }
};

/* ================= SHOPS & FOOD INVENTORY ================= */
export const getAdminShops = async (req, res) => {
  try {
    const [shops, orders] = await Promise.all([
      Shop.find()
        .populate("owner", "-password -resetOtp -otpExpires")
        .populate("items")
        .sort({ createdAt: -1 }),
      Order.find().select("shopOrders.shop shopOrders.subtotal shopOrders.status"),
    ]);

    const shopMetrics = {};
    orders.forEach((o) => {
      (o.shopOrders || []).forEach((so) => {
        if (!so.shop) return;
        const id = String(so.shop);
        if (!shopMetrics[id]) shopMetrics[id] = { orderCount: 0, revenue: 0 };
        shopMetrics[id].orderCount += 1;
        shopMetrics[id].revenue += so.subtotal || 0;
      });
    });

    const enriched = shops.map((s) => {
      const obj = s.toObject();
      const metrics = shopMetrics[String(s._id)] || { orderCount: 0, revenue: 0 };
      return {
        ...obj,
        orderCount: metrics.orderCount,
        totalRevenue: metrics.revenue,
      };
    });

    return res.status(200).json(enriched);
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch shops: ${error.message}` });
  }
};

export const getAdminItems = async (req, res) => {
  try {
    const { search = "", filter = "all" } = req.query;
    const now = new Date();
    const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const query = {};
    if (search.trim()) {
      const safeSearch = escapeRegex(search.trim());
      query.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { category: { $regex: safeSearch, $options: "i" } },
      ];
    }

    if (filter === "expired") {
      query.expiresAt = { $ne: null, $lte: now };
    } else if (filter === "expiring") {
      query.expiresAt = { $gt: now, $lte: next24h };
    } else if (filter === "out_of_stock") {
      query.stock = { $lte: 0 };
    } else if (filter === "discounted") {
      query.discount = { $gt: 0 };
    } else if (filter === "flagged") {
      query.safetyStatus = "flagged";
    } else if (filter === "cutoff") {
      query.safetyStatus = "auto_delisted";
    }

    const [items, safetySettings] = await Promise.all([
      Item.find(query)
        .populate("shop", "name city status")
        .sort({ expiresAt: 1, createdAt: -1 }),
      getSafetySettings(),
    ]);

    const enriched = items.map((item) => {
      const obj = item.toObject();
      const safety = evaluateFoodSafety(obj, { ...safetySettings, nowMs: now.getTime() });
      return { ...obj, ...safety };
    });

    return res.status(200).json(enriched);
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch food items: ${error.message}` });
  }
};

export const updateAdminShopStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!ALLOWED_SHOP_STATUSES.includes(status)) {
      return res.status(400).json({ message: "Invalid shop status." });
    }

    const shop = await Shop.findById(id);
    if (!shop) {
      return res.status(404).json({ message: "Shop not found" });
    }

    const oldStatus = shop.status || "approved";
    shop.status = status;
    await shop.save();

    let action = "Shop Updated";
    let statusColor = "success";
    if (status === "approved") {
      action = oldStatus === "pending" || oldStatus === "rejected" ? "Shop Approved" : "Shop Enabled";
      statusColor = "success";
    } else if (status === "rejected") {
      action = "Shop Rejected";
      statusColor = "warning";
    } else if (status === "disabled") {
      action = "Shop Disabled";
      statusColor = "warning";
    }

    logActivity(req, {
      activityType: "Admin",
      action,
      targetEntity: "Shop",
      entityId: shop._id,
      description: `Admin updated status for shop "${shop.name}" from ${oldStatus} to ${status}`,
      status: statusColor,
    });

    return res.status(200).json({ message: "Shop status updated successfully", shop });
  } catch (error) {
    return res.status(500).json({ message: `Failed to update shop: ${error.message}` });
  }
};

export const updateAdminItemSafety = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { action } = req.body; // "flag" | "verify"

    if (!["flag", "verify"].includes(action)) {
      return res.status(400).json({ message: "Invalid safety action." });
    }

    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    if (action === "flag") {
      item.safetyStatus = "flagged";
      item.isAvailable = false;
      item.autoListedOffAt = new Date();
    } else {
      const safetySettings = await getSafetySettings();
      const check = evaluateFoodSafety(
        { ...item.toObject(), safetyStatus: "verified", isAvailable: true },
        safetySettings
      );
      if (check.isExpired || check.isPastCutoff) {
        return res.status(400).json({
          message: "Cannot restore an item that is expired or past its safety cutoff deadline.",
        });
      }
      item.safetyStatus = "verified";
      item.isAvailable = true;
      item.autoListedOffAt = null;
    }

    await item.save();

    logActivity(req, {
      activityType: "Admin",
      action: action === "flag" ? "Food Safety Flagged" : "Food Safety Verified",
      targetEntity: "Item",
      entityId: item._id,
      description: `Admin ${action === "flag" ? "flagged and delisted" : "verified and restored"} "${item.name}"`,
      status: action === "flag" ? "warning" : "success",
    });

    return res.status(200).json({ message: "Safety status updated", item });
  } catch (error) {
    return res.status(500).json({ message: `Failed to update item safety: ${error.message}` });
  }
};

export const deleteAdminItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const item = await Item.findByIdAndDelete(itemId);
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    await Shop.findByIdAndUpdate(item.shop, { $pull: { items: item._id } });

    logActivity(req, {
      activityType: "Admin",
      action: "Food Deleted",
      targetEntity: "Item",
      entityId: item._id,
      description: `Admin removed food item "${item.name}" from inventory`,
      status: "warning",
    });

    return res.status(200).json({ message: "Item deleted successfully", itemId });
  } catch (error) {
    return res.status(500).json({ message: `Failed to delete item: ${error.message}` });
  }
};

/* ================= ORDERS & PAYMENTS ================= */
export const getAdminOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("user", "-password -resetOtp -otpExpires")
      .populate("shopOrders.shop", "name city address")
      .populate("shopOrders.assignedDeliveryBoy", "fullName email mobile")
      .sort({ createdAt: -1 });

    return res.status(200).json(orders);
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch orders: ${error.message}` });
  }
};

export const adminUpdateOrderStatus = async (req, res) => {
  try {
    const { orderId, shopOrderId } = req.params;
    const { status } = req.body;

    if (!ALLOWED_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ message: "Invalid order status." });
    }

    const order = await Order.findById(orderId).populate("user", "socketId fullName email");
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!shopOrder) {
      return res.status(404).json({ message: "Shop order not found." });
    }

    const oldStatus = shopOrder.status;
    shopOrder.status = status;
    shopOrder.statusHistory = shopOrder.statusHistory || [];
    shopOrder.statusHistory.push({
      status,
      changedAt: new Date(),
      note: "Overridden by Super Admin",
    });
    if (status === "delivered" && !shopOrder.deliveredAt) {
      shopOrder.deliveredAt = new Date();
    }
    await order.save();

    const io = getIO();
    if (io && order.user?.socketId) {
      io.to(order.user.socketId).emit("update-status", {
        orderId: order._id,
        shopId: shopOrder.shop,
        status: shopOrder.status,
        userId: order.user._id,
      });
    }

    logActivity(req, {
      activityType: "Orders",
      action: "Admin Status Override",
      targetEntity: "Order",
      entityId: order._id,
      description: `Admin changed order ${order.orderNumber || `#${String(order._id).slice(-6)}`} status from "${oldStatus}" to "${status}"`,
      status: status === "delivered" ? "success" : "info",
    });

    return res.status(200).json({ message: "Order status updated successfully", shopOrder });
  } catch (error) {
    return res.status(500).json({ message: `Failed to update order status: ${error.message}` });
  }
};

export const adminVerifyPayment = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { action } = req.body; // approve, reject, refund

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (action === "approve") {
      if (order.paymentStatus === "Verified" || order.payment === true) {
        return res.status(400).json({ message: "Payment is already verified" });
      }
      order.payment = true;
      order.paymentStatus = "Verified";
      order.paymentTime = new Date();
      await order.save();

      for (const shopOrder of order.shopOrders) {
        for (const item of shopOrder.shopOrderItems) {
          await Item.findOneAndUpdate(
            { _id: item.item, stock: { $gte: item.quantity } },
            { $inc: { stock: -item.quantity, soldCount: item.quantity } }
          );
        }
        createNotification({
          userId: shopOrder.owner,
          title: "New Paid Order Confirmed!",
          message: `Payment verified for Order ${order.orderNumber || `#${String(order._id).slice(-6)}`} (₹${shopOrder.subtotal}).`,
          type: "order",
          link: "/owner",
        });
      }

      createNotification({
        userId: order.user,
        title: "Payment Successful — Receipt",
        message: `Admin verified your UPI payment of ₹${order.totalAmount} for Order ${order.orderNumber || `#${String(order._id).slice(-6)}`}.`,
        type: "payment",
        link: `/track-order/${order._id}`,
      });
    } else if (action === "reject") {
      if (order.paymentStatus === "Verified") {
        return res.status(400).json({
          message: "Cannot reject an already verified payment. Use refund instead.",
        });
      }
      order.payment = false;
      order.paymentStatus = "Rejected";
      await order.save();
    } else if (action === "refund") {
      order.payment = false;
      order.paymentStatus = "Refunded";
      if (!order.accounting) order.accounting = {};
      order.accounting.refundAmount = Number(order.totalAmount || 0);
      order.accounting.settlementStatus = "refunded";
      order.accounting.netPlatformRevenue = Number(
        (
          Number(order.accounting.commissionAmount || 0) +
          Number(order.accounting.deliveryFee || 0) -
          Number(order.totalAmount || 0)
        ).toFixed(2)
      );
      await order.save();
      createNotification({
        userId: order.user,
        title: "Refund Processed",
        message: `Your refund of ₹${order.totalAmount} for Order ${order.orderNumber || `#${String(order._id).slice(-6)}`} has been marked as refunded.`,
        type: "payment",
        link: `/track-order/${order._id}`,
      });
    } else {
      return res.status(400).json({ message: "Invalid action" });
    }

    const actionMap = {
      approve: { action: "Payment Approved", status: "success", desc: `Admin approved payment for Order #${String(order._id).slice(-6)}` },
      reject: { action: "Payment Rejected", status: "failed", desc: `Admin rejected payment for Order #${String(order._id).slice(-6)}` },
      refund: { action: "Payment Refunded", status: "neutral", desc: `Admin marked Order #${String(order._id).slice(-6)} as refunded` },
    };

    logActivity(req, {
      activityType: "Payments",
      action: actionMap[action].action,
      targetEntity: "Order",
      entityId: order._id,
      description: actionMap[action].desc,
      status: actionMap[action].status,
    });

    return res.status(200).json({ message: `Payment ${action}d successfully`, order });
  } catch (error) {
    return res.status(500).json({ message: `Failed to verify payment: ${error.message}` });
  }
};

/* ================= ANALYTICS ================= */
export const getAdminAnalytics = async (req, res) => {
  try {
    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
    fourteenDaysAgo.setHours(0, 0, 0, 0);

    const [orders, allOrders, usersCount, ownersCount, deliveryCount] = await Promise.all([
      Order.find({ createdAt: { $gte: fourteenDaysAgo } }).sort({ createdAt: 1 }),
      Order.find().populate("shopOrders.shop", "name"),
      User.countDocuments({ role: "user" }),
      User.countDocuments({ role: "owner" }),
      User.countDocuments({ role: "deliveryBoy" }),
    ]);

    // Pre-fill continuous 14-day timeline so charts always look clean and professional
    const dailySalesMap = {};
    for (let i = 0; i < 14; i++) {
      const d = new Date(fourteenDaysAgo);
      d.setDate(fourteenDaysAgo.getDate() + i);
      const isoKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      dailySalesMap[isoKey] = { dateKey: isoKey, date: label, sales: 0, orders: 0 };
    }

    orders.forEach((o) => {
      const isoKey = new Date(o.createdAt).toISOString().slice(0, 10);
      if (dailySalesMap[isoKey]) {
        dailySalesMap[isoKey].sales += o.totalAmount || 0;
        dailySalesMap[isoKey].orders += 1;
      }
    });

    const dailySales = Object.values(dailySalesMap);

    const registrationShare = [
      { name: "Customers", value: usersCount },
      { name: "Shop Owners", value: ownersCount },
      { name: "Delivery Partners", value: deliveryCount },
    ];

    // Order status & payment split & top shops & popular dishes
    const statusMap = { pending: 0, preparing: 0, "out of delivery": 0, delivered: 0 };
    const paymentMap = { COD: 0, Online: 0 };
    const foodMap = {};
    const shopRevenueMap = {};

    allOrders.forEach((o) => {
      if (o.paymentMethod === "online") paymentMap.Online += 1;
      else paymentMap.COD += 1;

      (o.shopOrders || []).forEach((so) => {
        if (so.status && statusMap[so.status] !== undefined) {
          statusMap[so.status] += 1;
        }
        const shopName = so.shop?.name || "Unknown Shop";
        shopRevenueMap[shopName] = (shopRevenueMap[shopName] || 0) + (so.subtotal || 0);

        (so.shopOrderItems || []).forEach((i) => {
          foodMap[i.name] = (foodMap[i.name] || 0) + (i.quantity || 0);
        });
      });
    });

    const orderStatusBreakdown = [
      { name: "Pending", value: statusMap.pending, color: "#F59E0B" },
      { name: "Preparing", value: statusMap.preparing, color: "#3B82F6" },
      { name: "Out for Delivery", value: statusMap["out of delivery"], color: "#F97316" },
      { name: "Delivered", value: statusMap.delivered, color: "#10B981" },
    ];

    const paymentBreakdown = [
      { name: "Cash on Delivery", value: paymentMap.COD },
      { name: "Online / UPI", value: paymentMap.Online },
    ];

    const popularFoods = Object.keys(foodMap)
      .map((name) => ({ name, quantity: foodMap[name] }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 6);

    const revenueByShop = Object.keys(shopRevenueMap)
      .map((name) => ({ name, revenue: shopRevenueMap[name] }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    return res.status(200).json({
      dailySales,
      registrationShare,
      orderStatusBreakdown,
      paymentBreakdown,
      popularFoods,
      revenueByShop,
    });
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch analytics: ${error.message}` });
  }
};

/* ================= ACTIVITY LOGS ================= */
export const getAdminActivityLogs = async (req, res) => {
  try {
    const {
      search = "",
      activityType = "",
      userRole = "",
      userId = "",
      status = "",
      startDate = "",
      endDate = "",
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const query = {};

    if (search.trim()) {
      const safeSearch = escapeRegex(search.trim());
      query.$or = [
        { userName: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } },
        { action: { $regex: safeSearch, $options: "i" } },
        { description: { $regex: safeSearch, $options: "i" } },
      ];
    }

    if (activityType) query.activityType = activityType;
    if (userRole && [...ALLOWED_ROLES, "superAdmin"].includes(userRole)) query.userRole = userRole;
    if (userId) query.userId = userId;
    if (status) query.status = status;

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    const safeSortBy = ALLOWED_LOG_SORTS.includes(sortBy) ? sortBy : "createdAt";
    const sortOption = { [safeSortBy]: sortOrder === "asc" ? 1 : -1 };
    const skipIndex = (page - 1) * limit;

    const [logs, totalCount] = await Promise.all([
      ActivityLog.find(query).sort(sortOption).skip(skipIndex).limit(limit),
      ActivityLog.countDocuments(query),
    ]);

    return res.status(200).json({
      logs,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      currentPage: page,
    });
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch activity logs: ${error.message}` });
  }
};

/* ================= 360° ACCOUNT DETAILS & ACTIVITY ================= */
export const getAdminUserDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id).select("-password -resetOtp -otpExpires");
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const safeUser = sanitizeUser(user);

    const [activities, customerOrders, shop, ownerOrders, deliveryOrders, activeAssignments] =
      await Promise.all([
        ActivityLog.find({
          $or: [{ userId: user._id }, { email: user.email }],
        })
          .sort({ createdAt: -1 })
          .limit(50),
        Order.find({ user: user._id })
          .populate("shopOrders.shop", "name city")
          .sort({ createdAt: -1 })
          .limit(30),
        Shop.findOne({ owner: user._id }).populate("items"),
        Order.find({ "shopOrders.owner": user._id })
          .populate("user", "fullName email mobile")
          .populate("shopOrders.shop", "name")
          .populate("shopOrders.assignedDeliveryBoy", "fullName mobile")
          .sort({ createdAt: -1 })
          .limit(30),
        Order.find({ "shopOrders.assignedDeliveryBoy": user._id })
          .populate("user", "fullName mobile")
          .populate("shopOrders.shop", "name city")
          .sort({ createdAt: -1 })
          .limit(30),
        DeliveryAssignment.find({ assignedTo: user._id, status: "assigned" })
          .populate("shop", "name")
          .populate("order", "_id deliveryAddress totalAmount"),
      ]);

    const totalSpent = customerOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);

    const ownerOrderRows = [];
    let ownerRevenue = 0;
    ownerOrders.forEach((o) => {
      (o.shopOrders || []).forEach((so) => {
        if (String(so.owner) === String(user._id)) {
          ownerRevenue += so.subtotal || 0;
          ownerOrderRows.push({
            orderId: o._id,
            createdAt: o.createdAt,
            customerName: o.user?.fullName || "Customer",
            customerMobile: o.user?.mobile || "",
            shopName: so.shop?.name || "",
            subtotal: so.subtotal || 0,
            status: so.status,
            paymentMethod: o.paymentMethod,
            paymentStatus: o.paymentStatus,
            riderName: so.assignedDeliveryBoy?.fullName || null,
            itemCount: (so.shopOrderItems || []).reduce((sum, i) => sum + (i.quantity || 0), 0),
          });
        }
      });
    });

    const deliveryRows = [];
    let completedDeliveries = 0;
    deliveryOrders.forEach((o) => {
      (o.shopOrders || []).forEach((so) => {
        if (String(so.assignedDeliveryBoy) === String(user._id)) {
          if (so.status === "delivered") completedDeliveries += 1;
          deliveryRows.push({
            orderId: o._id,
            createdAt: o.createdAt,
            deliveredAt: so.deliveredAt || null,
            shopName: so.shop?.name || "Shop",
            customerName: o.user?.fullName || "Customer",
            address: o.deliveryAddress?.text || "",
            subtotal: so.subtotal || 0,
            status: so.status,
          });
        }
      });
    });

    return res.status(200).json({
      user: safeUser,
      activities,
      summary: {
        customerOrderCount: customerOrders.length,
        totalSpent,
        shopItemCount: shop?.items?.length || 0,
        ownerOrderCount: ownerOrderRows.length,
        ownerRevenue,
        activeDeliveries: activeAssignments.length,
        completedDeliveries,
        estimatedEarnings: completedDeliveries * 50,
      },
      customerOrders,
      shop: shop || null,
      ownerOrders: ownerOrderRows,
      deliveries: deliveryRows,
    });
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch user details: ${error.message}` });
  }
};

/* ================= PLATFORM SETTINGS ================= */
export const getAdminSettings = async (req, res) => {
  try {
    let settings = await PlatformSettings.findOne({ key: "platform" });
    if (!settings) {
      settings = await PlatformSettings.create({
        key: "platform",
        upiId: process.env.UPI_ID || "rebite@upi",
        upiQrCodeUrl: process.env.UPI_QR_CODE_URL || "",
        supportEmail: process.env.SUPER_ADMIN_EMAIL || "neelpatel8422@gmail.com",
      });
    }
    return res.status(200).json(settings);
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch settings: ${error.message}` });
  }
};

export const updateAdminSettings = async (req, res) => {
  try {
    const {
      platformName,
      upiId,
      upiQrCodeUrl,
      deliveryFee,
      commissionPercent,
      freeDeliveryThreshold,
      supportEmail,
      defaultCutoffMinutes,
      minRemainingMinutesToList,
      requireFoodSafetyChecklist,
    } = req.body;

    if (!upiId || !upiId.trim()) {
      return res.status(400).json({ message: "UPI ID is required." });
    }

    const update = {
      upiId: upiId.trim(),
      updatedBy: req.userId,
    };

    if (platformName?.trim()) update.platformName = platformName.trim();
    if (upiQrCodeUrl !== undefined) update.upiQrCodeUrl = String(upiQrCodeUrl).trim();
    if (supportEmail?.trim()) update.supportEmail = supportEmail.trim();
    if (deliveryFee !== undefined && Number(deliveryFee) >= 0) {
      update.deliveryFee = Number(deliveryFee);
    }
    if (commissionPercent !== undefined && Number(commissionPercent) >= 0 && Number(commissionPercent) <= 50) {
      update.commissionPercent = Number(commissionPercent);
    }
    if (freeDeliveryThreshold !== undefined && Number(freeDeliveryThreshold) >= 0) {
      update.freeDeliveryThreshold = Number(freeDeliveryThreshold);
    }
    if (defaultCutoffMinutes !== undefined && Number(defaultCutoffMinutes) >= 0 && Number(defaultCutoffMinutes) <= 360) {
      update.defaultCutoffMinutes = Number(defaultCutoffMinutes);
    }
    if (minRemainingMinutesToList !== undefined && Number(minRemainingMinutesToList) >= 15 && Number(minRemainingMinutesToList) <= 360) {
      update.minRemainingMinutesToList = Number(minRemainingMinutesToList);
    }
    if (typeof requireFoodSafetyChecklist === "boolean") {
      update.requireFoodSafetyChecklist = requireFoodSafetyChecklist;
    }

    const settings = await PlatformSettings.findOneAndUpdate(
      { key: "platform" },
      { $set: update },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    logActivity(req, {
      activityType: "Admin",
      action: "Settings Updated",
      targetEntity: "PlatformSettings",
      entityId: settings._id,
      description: `Admin updated platform settings (Commission: ${settings.commissionPercent}%, Delivery Fee: ₹${settings.deliveryFee})`,
      status: "success",
    });

    return res.status(200).json({ message: "Settings saved successfully", settings });
  } catch (error) {
    return res.status(500).json({ message: `Failed to update settings: ${error.message}` });
  }
};

/* ================= COUPONS MANAGEMENT ================= */
export const getAdminCoupons = async (req, res) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 }).lean();
    return res.status(200).json(coupons);
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch coupons: ${error.message}` });
  }
};

export const createAdminCoupon = async (req, res) => {
  try {
    const {
      code,
      description = "",
      discountType = "percent",
      discountValue,
      minOrderAmount = 0,
      maxDiscount = 150,
      usageLimit = 0,
      expiresAt = null,
    } = req.body;

    const normalizedCode = String(code || "").trim().toUpperCase();
    if (!normalizedCode || normalizedCode.length < 3) {
      return res.status(400).json({ message: "Coupon code must be at least 3 characters." });
    }
    const numVal = Number(discountValue);
    if (Number.isNaN(numVal) || numVal <= 0) {
      return res.status(400).json({ message: "Discount value must be greater than 0." });
    }

    const exists = await Coupon.findOne({ code: normalizedCode });
    if (exists) {
      return res.status(400).json({ message: `Coupon "${normalizedCode}" already exists.` });
    }

    const coupon = await Coupon.create({
      code: normalizedCode,
      description: String(description).trim(),
      discountType: discountType === "flat" ? "flat" : "percent",
      discountValue: numVal,
      minOrderAmount: Math.max(0, Number(minOrderAmount) || 0),
      maxDiscount: Math.max(0, Number(maxDiscount) || 0),
      usageLimit: Math.max(0, Number(usageLimit) || 0),
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      isActive: true,
    });

    logActivity(req, {
      activityType: "Admin",
      action: "Coupon Created",
      targetEntity: "Coupon",
      entityId: coupon._id,
      description: `Admin created promo coupon "${coupon.code}" (${coupon.discountType === "percent" ? `${coupon.discountValue}%` : `₹${coupon.discountValue}`} off)`,
      status: "success",
    });

    return res.status(201).json(coupon);
  } catch (error) {
    return res.status(500).json({ message: `Failed to create coupon: ${error.message}` });
  }
};

export const toggleAdminCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    const coupon = await Coupon.findById(id);
    if (!coupon) return res.status(404).json({ message: "Coupon not found." });
    coupon.isActive = !coupon.isActive;
    await coupon.save();
    return res.status(200).json(coupon);
  } catch (error) {
    return res.status(500).json({ message: `Failed to toggle coupon: ${error.message}` });
  }
};

export const deleteAdminCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Coupon.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ message: "Coupon not found." });

    logActivity(req, {
      activityType: "Admin",
      action: "Coupon Deleted",
      targetEntity: "Coupon",
      entityId: deleted._id,
      description: `Admin deleted promo coupon "${deleted.code}"`,
      status: "warning",
    });

    return res.status(200).json({ message: "Coupon deleted", id });
  } catch (error) {
    return res.status(500).json({ message: `Failed to delete coupon: ${error.message}` });
  }
};

/* ================= REVIEWS MODERATION ================= */
export const getAdminReviews = async (req, res) => {
  try {
    const reviews = await Review.find()
      .populate("user", "fullName email")
      .populate("shop", "name city")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.status(200).json(reviews);
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch reviews: ${error.message}` });
  }
};

export const deleteAdminReview = async (req, res) => {
  try {
    const { id } = req.params;
    const review = await Review.findByIdAndDelete(id);
    if (!review) return res.status(404).json({ message: "Review not found." });

    // Recalculate parent shop rating after removing fake/abusive review
    if (review.shop) {
      const remaining = await Review.find({ shop: review.shop, item: null }).select("rating").lean();
      const count = remaining.length;
      const average = count > 0 ? Number((remaining.reduce((s, r) => s + r.rating, 0) / count).toFixed(2)) : 0;
      await Shop.findByIdAndUpdate(review.shop, { $set: { rating: { average, count } } });
    }

    logActivity(req, {
      activityType: "Admin",
      action: "Review Removed",
      targetEntity: "Review",
      entityId: review._id,
      description: `Admin removed a ${review.rating}-star review for moderation`,
      status: "warning",
    });

    return res.status(200).json({ message: "Review removed", id });
  } catch (error) {
    return res.status(500).json({ message: `Failed to remove review: ${error.message}` });
  }
};
