import crypto from "crypto";
import dotenv from "dotenv";
import RazorPay from "razorpay";
import DeliveryAssignment from "../models/deliveryAssignment.model.js";
import Item from "../models/item.model.js";
import Order from "../models/order.model.js";
import Shop from "../models/shop.model.js";
import User from "../models/user.model.js";
import PlatformSettings from "../models/settings.model.js";
import { sendDeliveryOtpMail } from "../utils/mail.js";
import uploadOnCloudinary from "../utils/cloudinary.js";
import { logActivity } from "../utils/activityLogger.js";
import { computeDynamicPrice } from "./item.controllers.js";
import { isSuperAdminEmail } from "../utils/superAdmin.js";
import Coupon from "../models/coupon.model.js";
import { calculateCouponDiscount } from "./coupon.controllers.js";
import { createNotification } from "../utils/notify.js";
import { calculateOrderAccounting } from "../utils/accounting.js";

dotenv.config();

const ALLOWED_ORDER_STATUSES = ["pending", "preparing", "ready for pickup", "out of delivery", "delivered"];

const getRazorpayInstance = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return null;
  }
  return new RazorPay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

const emitNewOrderToOwners = async (io, order) => {
  if (!io) return;
  try {
    const populated = await Order.findById(order._id)
      .populate("user", "-password -resetOtp -otpExpires")
      .populate("shopOrders.shop", "name")
      .populate("shopOrders.shopOrderItems.item", "name image price")
      .populate("shopOrders.owner", "socketId");

    if (!populated) return;
    populated.shopOrders.forEach((so) => {
      const ownerSocketId = so.owner?.socketId;
      if (ownerSocketId) {
        io.to(ownerSocketId).emit("newOrder", {
          _id: populated._id,
          paymentMethod: populated.paymentMethod,
          payment: populated.payment,
          user: populated.user,
          shopOrders: so,
          createdAt: populated.createdAt,
          deliveryAddress: populated.deliveryAddress,
        });
      }
    });
  } catch (err) {
    console.error("emitNewOrderToOwners error:", err.message);
  }
};

export const placeOrder = async (req, res) => {
  try {
    const {
      cartItems,
      paymentMethod,
      deliveryAddress,
      couponCode = "",
      fulfillmentType = "delivery",
      scheduledPickupSlot = "",
      useWallet = false,
    } = req.body;

    if (!Array.isArray(cartItems) || cartItems.length === 0) {
      return res.status(400).json({ message: "Cart is empty." });
    }
    if (!["cod", "online"].includes(paymentMethod)) {
      return res.status(400).json({ message: "Invalid payment method." });
    }
    if (
      !deliveryAddress?.text?.trim() ||
      deliveryAddress?.latitude == null ||
      deliveryAddress?.longitude == null
    ) {
      return res.status(400).json({ message: "Please provide a complete delivery address." });
    }

    /* ============ SERVER-SIDE VALIDATION & PRICING ============ */
    const groupItemsByShop = {};
    let itemsSubtotal = 0;
    let discountSavings = 0;

    const settings = await PlatformSettings.findOne({ key: "platform" }).lean();
    const defaultCutoffMinutes = settings?.defaultCutoffMinutes ?? 30;
    const safetyOptions = {
      defaultCutoffMinutes,
      autoExpiryDiscountThreshold: settings?.autoExpiryDiscountThreshold ?? 0.2,
      autoExpiryDiscountPercent: settings?.autoExpiryDiscountPercent ?? 20,
    };

    for (const rawItem of cartItems) {
      const quantity = Number(rawItem.quantity);
      if (!rawItem._id || Number.isNaN(quantity) || quantity < 1) {
        return res.status(400).json({ message: "Invalid cart item quantity." });
      }

      const dbItem = await Item.findById(rawItem._id).populate("shop", "owner status name subscription");
      if (!dbItem) {
        return res.status(400).json({ message: "One or more items are no longer available." });
      }
      if (!dbItem.shop || dbItem.shop.status !== "approved") {
        return res.status(400).json({ message: `${dbItem.name} is from an unavailable shop.` });
      }

      const safety = computeDynamicPrice(dbItem, safetyOptions);
      if (safety.isExpired) {
        return res.status(400).json({
          message: `${dbItem.name} has expired and cannot be ordered. Please remove it from your cart.`,
        });
      }
      if (safety.isPastCutoff) {
        return res.status(400).json({
          message: `${dbItem.name} has passed its ${safety.cutoffMinutes}-minute food-safety ordering cutoff before expiry.`,
        });
      }
      if (safety.isSafetyBlocked) {
        return res.status(400).json({
          message: `${dbItem.name} is currently unavailable (paused or flagged by food-safety check).`,
        });
      }
      if (dbItem.maxPerOrder && quantity > dbItem.maxPerOrder) {
        return res.status(400).json({
          message: `You can order at most ${dbItem.maxPerOrder} of ${dbItem.name} per order.`,
        });
      }
      if (dbItem.stock < quantity) {
        return res.status(400).json({
          message: `${dbItem.name} has only ${dbItem.stock} items left.`,
        });
      }

      const finalPrice = safety.finalPrice;
      const shopId = String(dbItem.shop._id);
      if (!groupItemsByShop[shopId]) {
        groupItemsByShop[shopId] = { shop: dbItem.shop, items: [] };
      }
      const lineTotal = Number((finalPrice * quantity).toFixed(2));
      itemsSubtotal += lineTotal;
      discountSavings += Math.max(0, Number(dbItem.price) - finalPrice) * quantity;

      groupItemsByShop[shopId].items.push({
        item: dbItem._id,
        name: dbItem.name,
        originalPrice: Number(dbItem.price),
        price: finalPrice,
        quantity,
      });
    }

    itemsSubtotal = Number(itemsSubtotal.toFixed(2));
    discountSavings = Number(discountSavings.toFixed(2));

    const deliveryFeeAmount = settings?.deliveryFee ?? 40;
    const platformFee = settings?.platformFee ?? 0;
    const freeThreshold = settings?.freeDeliveryThreshold ?? 500;
    const isPickup = false; // ReBite launch model: Delivery only via registered delivery partners
    const deliveryFee = itemsSubtotal > freeThreshold ? 0 : deliveryFeeAmount;

    let appliedCouponCode = "";
    let couponDiscount = 0;
    if (couponCode && String(couponCode).trim()) {
      const couponResult = await calculateCouponDiscount(couponCode, itemsSubtotal);
      if (!couponResult.valid) {
        return res.status(400).json({ message: couponResult.message });
      }
      appliedCouponCode = couponResult.code;
      couponDiscount = couponResult.discount;
    }

    const preWalletTotal = Math.max(0, itemsSubtotal + deliveryFee + platformFee - couponDiscount);
    let walletUsed = 0;
    const customer = await User.findById(req.userId);
    if (useWallet && customer && (customer.walletBalance || 0) > 0) {
      walletUsed = Number(Math.min(customer.walletBalance, preWalletTotal).toFixed(2));
    }

    const serverTotalAmount = Number(Math.max(0, preWalletTotal - walletUsed).toFixed(2));
    const defaultCommRate = settings?.commissionPercent ?? 10;

    const shopOrders = Object.values(groupItemsByShop).map(({ shop, items }) => {
      const subtotal = Number(items.reduce((sum, i) => sum + i.price * i.quantity, 0).toFixed(2));
      const commRate = shop.subscription?.commissionRate ?? defaultCommRate;
      const commissionAmount = Number(((subtotal * commRate) / 100).toFixed(2));
      const ownerPayout = Number(Math.max(0, subtotal - commissionAmount).toFixed(2));
      return {
        shop: shop._id,
        owner: shop.owner,
        subtotal,
        commissionRate: commRate,
        commissionAmount,
        ownerPayout,
        shopOrderItems: items,
        statusHistory: [{ status: "pending", changedAt: new Date(), note: isPickup && scheduledPickupSlot ? `Scheduled pickup: ${scheduledPickupSlot}` : "Order placed" }],
      };
    });

    const totalCommissionAvgRate = itemsSubtotal > 0
      ? Number(((shopOrders.reduce((s, so) => s + so.commissionAmount, 0) / itemsSubtotal) * 100).toFixed(2))
      : defaultCommRate;

    const accounting = calculateOrderAccounting({
      originalFoodTotal: itemsSubtotal + discountSavings,
      foodSubtotal: itemsSubtotal,
      deliveryFee,
      commissionRate: totalCommissionAvgRate,
    });

    const applyWalletAndPoints = async (orderDoc) => {
      if (!customer) return;
      const earnedPts = Math.max(0, Math.floor(itemsSubtotal / 20)); // 5 pts per ₹100
      if (walletUsed > 0) {
        customer.walletBalance = Number(Math.max(0, (customer.walletBalance || 0) - walletUsed).toFixed(2));
        customer.walletTransactions.push({
          type: "debit",
          amount: walletUsed,
          source: "order",
          note: `Applied on order ${orderDoc.orderNumber}`,
        });
      }
      if (earnedPts > 0) {
        customer.loyaltyPoints = (customer.loyaltyPoints || 0) + earnedPts;
        customer.pointsHistory.push({
          delta: earnedPts,
          reason: `Order ${orderDoc.orderNumber} reward`,
          orderId: orderDoc._id,
        });
      }
      await customer.save();
    };

    /* ================= ONLINE ================= */
    if (paymentMethod === "online") {
      let razorOrder = null;
      const rzp = getRazorpayInstance();
      if (rzp) {
        try {
          razorOrder = await rzp.orders.create({
            amount: Math.round(serverTotalAmount * 100),
            currency: "INR",
            receipt: `receipt_${Date.now()}`,
          });
        } catch (err) {
          console.error("Razorpay order creation failed, falling back to manual UPI:", err.message);
        }
      }

      const newOrder = await Order.create({
        user: req.userId,
        fulfillmentType: isPickup ? "pickup" : "delivery",
        scheduledPickupSlot: isPickup ? String(scheduledPickupSlot || "") : "",
        walletUsed,
        accounting,
        paymentMethod,
        deliveryAddress,
        itemsSubtotal,
        deliveryFee,
        platformFee,
        discountSavings,
        couponCode: appliedCouponCode,
        couponDiscount,
        totalAmount: serverTotalAmount,
        shopOrders,
        razorpayOrderId: razorOrder ? razorOrder.id : "",
        payment: false,
        paymentStatus: "Pending",
      });

      await applyWalletAndPoints(newOrder);

      if (appliedCouponCode) {
        await Coupon.findOneAndUpdate({ code: appliedCouponCode }, { $inc: { usedCount: 1 } });
      }

      logActivity(req, {
        activityType: "Orders",
        action: "Order Placed",
        targetEntity: "Order",
        entityId: newOrder._id,
        description: `New online order ${newOrder.orderNumber} placed for ₹${serverTotalAmount}${appliedCouponCode ? ` (Coupon ${appliedCouponCode}: -₹${couponDiscount})` : ""}`,
        status: "success",
      });

      createNotification({
        userId: req.userId,
        title: "Order Placed",
        message: `Order ${newOrder.orderNumber} created for ₹${serverTotalAmount}. Complete payment to confirm.`,
        type: "order",
        link: `/track-order/${newOrder._id}`,
        io: req.app.get("io"),
      });

      return res.status(200).json({
        razorOrder,
        orderId: newOrder._id,
        orderNumber: newOrder.orderNumber,
        totalAmount: serverTotalAmount,
      });
    }

    /* ================= COD ================= */
    // Atomically decrement stock and increment soldCount
    const decremented = [];
    for (const so of shopOrders) {
      for (const i of so.shopOrderItems) {
        const updated = await Item.findOneAndUpdate(
          { _id: i.item, stock: { $gte: i.quantity } },
          { $inc: { stock: -i.quantity, soldCount: i.quantity } }
        );
        if (!updated) {
          for (const prev of decremented) {
            await Item.findByIdAndUpdate(prev.item, {
              $inc: { stock: prev.quantity, soldCount: -prev.quantity },
            });
          }
          return res.status(400).json({ message: `${i.name} went out of stock. Please try again.` });
        }
        decremented.push(i);
      }
    }

    const newOrder = await Order.create({
      user: req.userId,
      fulfillmentType: isPickup ? "pickup" : "delivery",
      scheduledPickupSlot: isPickup ? String(scheduledPickupSlot || "") : "",
      walletUsed,
      accounting,
      paymentMethod,
      deliveryAddress,
      itemsSubtotal,
      deliveryFee,
      platformFee,
      discountSavings,
      couponCode: appliedCouponCode,
      couponDiscount,
      totalAmount: serverTotalAmount,
      shopOrders,
    });

    await applyWalletAndPoints(newOrder);

    if (appliedCouponCode) {
      await Coupon.findOneAndUpdate({ code: appliedCouponCode }, { $inc: { usedCount: 1 } });
    }

    await emitNewOrderToOwners(req.app.get("io"), newOrder);

    createNotification({
      userId: req.userId,
      title: "Order Confirmed (COD)",
      message: `Order ${newOrder.orderNumber} placed for ₹${serverTotalAmount}. You saved ₹${discountSavings + couponDiscount}!`,
      type: "order",
      link: `/track-order/${newOrder._id}`,
      io: req.app.get("io"),
    });

    for (const so of newOrder.shopOrders) {
      createNotification({
        userId: so.owner,
        title: "New Surplus Order Received",
        message: `Order ${newOrder.orderNumber} worth ₹${so.subtotal} needs preparation.`,
        type: "order",
        link: "/owner",
        io: req.app.get("io"),
      });
    }

    logActivity(req, {
      activityType: "Orders",
      action: "Order Placed",
      targetEntity: "Order",
      entityId: newOrder._id,
      description: `New COD order ${newOrder.orderNumber} placed for ₹${serverTotalAmount} (saved ₹${discountSavings + couponDiscount})`,
      status: "success",
    });

    const populated = await Order.findById(newOrder._id)
      .populate("shopOrders.shop", "name")
      .populate("shopOrders.shopOrderItems.item", "name image price");

    return res.status(201).json(populated);
  } catch (error) {
    console.error("[placeOrder] Error:", error);
    return res.status(500).json({ message: `Place order error: ${error.message}` });
  }
};

export const switchOrderToCod = async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findOne({ _id: orderId, user: req.userId });
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }
    if (order.payment || order.paymentStatus === "Verified") {
      return res.status(400).json({ message: "Order is already paid." });
    }

    if (order.paymentMethod !== "cod") {
      // Atomically reserve stock and increment soldCount for the converted COD order
      const decremented = [];
      for (const so of order.shopOrders) {
        for (const i of so.shopOrderItems) {
          const updated = await Item.findOneAndUpdate(
            { _id: i.item, stock: { $gte: i.quantity } },
            { $inc: { stock: -i.quantity, soldCount: i.quantity } }
          );
          if (!updated) {
            for (const prev of decremented) {
              await Item.findByIdAndUpdate(prev.item, {
                $inc: { stock: prev.quantity, soldCount: -prev.quantity },
              });
            }
            return res.status(400).json({ message: `${i.name} is out of stock.` });
          }
          decremented.push(i);
        }
      }

      order.paymentMethod = "cod";
      order.paymentStatus = "Pending";
      await order.save();
      await emitNewOrderToOwners(req.app.get("io"), order);

    // Payment successful -> Customer receives receipt
    createNotification({
      userId: order.user,
      title: "Payment Successful — Receipt",
      message: `Receipt for Order ${order.orderNumber}: ₹${order.totalAmount} paid (Ref: ${razorpay_payment_id}). Your kitchen is preparing your food!`,
      type: "payment",
      link: `/track-order/${order._id}`,
      io: req.app.get("io"),
    });

    // Notify owners of confirmed paid order
    for (const so of order.shopOrders) {
      createNotification({
        userId: so.owner,
        title: "New Paid Order Received!",
        message: `Order ${order.orderNumber} worth ₹${so.subtotal} is paid and ready to accept.`,
        type: "order",
        link: "/owner",
        io: req.app.get("io"),
      });
    }

      logActivity(req, {
        activityType: "Orders",
        action: "Switched to COD",
        targetEntity: "Order",
        entityId: order._id,
        description: `Order ${order.orderNumber || `#${String(order._id).slice(-6)}`} switched from online to Cash on Delivery`,
        status: "info",
      });
    }

    return res.status(200).json(order);
  } catch (error) {
    return res.status(500).json({ message: `Switch to COD error: ${error.message}` });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const { razorpay_payment_id, orderId } = req.body;
    const rzp = getRazorpayInstance();
    if (!rzp) {
      return res.status(400).json({ message: "Razorpay is not configured on the server." });
    }

    const order = await Order.findOne({ _id: orderId, user: req.userId });
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }
    if (order.payment && order.paymentStatus === "Verified") {
      return res.status(200).json(order);
    }

    const payment = await rzp.payments.fetch(razorpay_payment_id);
    if (!payment || payment.status !== "captured") {
      return res.status(400).json({ message: "Payment not captured." });
    }
    if (payment.amount !== Math.round(order.totalAmount * 100)) {
      return res.status(400).json({ message: "Payment amount mismatch." });
    }
    if (order.razorpayOrderId && payment.order_id !== order.razorpayOrderId) {
      return res.status(400).json({ message: "Payment order ID mismatch." });
    }

    order.payment = true;
    order.razorpayPaymentId = razorpay_payment_id;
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
    }

    await emitNewOrderToOwners(req.app.get("io"), order);

    // Payment successful -> Customer receives receipt
    createNotification({
      userId: order.user,
      title: "Payment Successful — Receipt",
      message: `Receipt for Order ${order.orderNumber}: ₹${order.totalAmount} paid (Ref: ${razorpay_payment_id}). Your kitchen is preparing your food!`,
      type: "payment",
      link: `/track-order/${order._id}`,
      io: req.app.get("io"),
    });

    // Notify owners of confirmed paid order
    for (const so of order.shopOrders) {
      createNotification({
        userId: so.owner,
        title: "New Paid Order Received!",
        message: `Order ${order.orderNumber} worth ₹${so.subtotal} is paid and ready to accept.`,
        type: "order",
        link: "/owner",
        io: req.app.get("io"),
      });
    }

    logActivity(req, {
      activityType: "Payments",
      action: "Payment Verified",
      targetEntity: "Order",
      entityId: order._id,
      description: `Razorpay payment verified (ID: ${razorpay_payment_id}, ₹${order.totalAmount})`,
      status: "success",
    });

    return res.status(200).json(order);
  } catch (error) {
    return res.status(500).json({ message: `Verify payment error: ${error.message}` });
  }
};

export const getMyOrders = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("role");
    if (!user) return res.status(404).json({ message: "User not found." });

    if (user.role === "user") {
      const orders = await Order.find({ user: req.userId })
        .sort({ createdAt: -1 })
        .populate("shopOrders.shop", "name")
        .populate("shopOrders.owner", "fullName email mobile")
        .populate("shopOrders.shopOrderItems.item", "name image price");

      return res.status(200).json(orders);
    }

    if (user.role === "owner") {
      const orders = await Order.find({ "shopOrders.owner": req.userId })
        .sort({ createdAt: -1 })
        .populate("shopOrders.shop", "name")
        .populate("user", "fullName email mobile")
        .populate("shopOrders.shopOrderItems.item", "name image price")
        .populate("shopOrders.assignedDeliveryBoy", "fullName mobile");

      const filteredOrders = orders
        .map((order) => {
          const ownShopOrder = order.shopOrders.find(
            (o) => o.owner && String(o.owner) === String(req.userId)
          );
          if (!ownShopOrder) return null;
          return {
            _id: order._id,
            paymentMethod: order.paymentMethod,
            user: order.user,
            shopOrders: ownShopOrder,
            createdAt: order.createdAt,
            deliveryAddress: order.deliveryAddress,
            payment: order.payment,
            paymentStatus: order.paymentStatus,
          };
        })
        .filter(Boolean);

      return res.status(200).json(filteredOrders);
    }

    return res.status(200).json([]);
  } catch (error) {
    return res.status(500).json({ message: `get User order error: ${error.message}` });
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    const { orderId, shopId } = req.params;
    const { status } = req.body;

    if (!ALLOWED_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ message: "Invalid order status." });
    }

    const [order, caller] = await Promise.all([
      Order.findById(orderId),
      User.findById(req.userId).select("email role"),
    ]);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    const shopOrder = order.shopOrders.find((o) => String(o.shop) === String(shopId));
    if (!shopOrder) {
      return res.status(404).json({ message: "Shop order not found." });
    }

    if (String(shopOrder.owner) !== String(req.userId) && !isSuperAdminEmail(caller?.email)) {
      return res.status(403).json({ message: "You do not have permission to update this order." });
    }

    shopOrder.status = status;
    shopOrder.statusHistory = shopOrder.statusHistory || [];
    shopOrder.statusHistory.push({ status, changedAt: new Date(), note: "Updated by restaurant" });
    if (status === "delivered" && !shopOrder.deliveredAt) {
      shopOrder.deliveredAt = new Date();
    }

    let deliveryBoysPayload = [];
    let assignmentId = null;

    if ((status === "preparing" || status === "out of delivery") && !shopOrder.assignment) {
      const { longitude, latitude } = order.deliveryAddress || {};
      let nearByDeliveryBoys = [];

      if (longitude != null && latitude != null) {
        nearByDeliveryBoys = await User.find({
          role: "deliveryBoy",
          status: { $ne: "suspended" },
          location: {
            $near: {
              $geometry: { type: "Point", coordinates: [Number(longitude), Number(latitude)] },
              $maxDistance: 5000,
            },
          },
        });

        if (nearByDeliveryBoys.length === 0) {
          nearByDeliveryBoys = await User.find({
            role: "deliveryBoy",
            status: { $ne: "suspended" },
            location: {
              $near: {
                $geometry: { type: "Point", coordinates: [Number(longitude), Number(latitude)] },
                $maxDistance: 50000,
              },
            },
          });
        }
      }

      if (nearByDeliveryBoys.length === 0) {
        nearByDeliveryBoys = await User.find({ role: "deliveryBoy", status: { $ne: "suspended" } });
      }

      const nearByIds = nearByDeliveryBoys.map((b) => b._id);
      const busyIds = await DeliveryAssignment.find({
        assignedTo: { $in: nearByIds },
        status: { $nin: ["brodcasted", "completed"] },
      }).distinct("assignedTo");

      const busyIdSet = new Set(busyIds.map((id) => String(id)));
      const availableBoys = nearByDeliveryBoys.filter((b) => !busyIdSet.has(String(b._id)));
      const candidates = availableBoys.map((b) => b._id);

      if (candidates.length === 0) {
        await order.save();
        await order.populate("shopOrders.shop", "name");
        await order.populate("user", "socketId");
        const updatedShopOrder = order.shopOrders.find((o) => String(o.shop._id || o.shop) === String(shopId));
        return res.status(200).json({
          shopOrder: updatedShopOrder,
          assignedDeliveryBoy: null,
          availableBoys: [],
          assignment: null,
          message: "Order status updated, but no delivery partners are currently available.",
        });
      }

      const deliveryAssignment = await DeliveryAssignment.create({
        order: order._id,
        shop: shopOrder.shop,
        shopOrderId: shopOrder._id,
        broadcastedTo: candidates,
        status: "brodcasted",
      });

      shopOrder.assignment = deliveryAssignment._id;
      assignmentId = deliveryAssignment._id;

      deliveryBoysPayload = availableBoys.map((b) => ({
        id: b._id,
        fullName: b.fullName,
        longitude: b.location?.coordinates?.[0],
        latitude: b.location?.coordinates?.[1],
        mobile: b.mobile,
      }));

      await deliveryAssignment.populate(["order", "shop"]);
      const io = req.app.get("io");
      if (io) {
        availableBoys.forEach((boy) => {
          if (boy.socketId) {
            const shopOrderData = deliveryAssignment.order.shopOrders.find(
              (so) => String(so._id) === String(deliveryAssignment.shopOrderId)
            );
            io.to(boy.socketId).emit("newAssignment", {
              sentTo: boy._id,
              assignmentId: deliveryAssignment._id,
              orderId: deliveryAssignment.order._id,
              shopName: deliveryAssignment.shop.name,
              deliveryAddress: deliveryAssignment.order.deliveryAddress,
              items: shopOrderData?.shopOrderItems || [],
              subtotal: shopOrderData?.subtotal,
            });
          }
        });
      }
    }

    await order.save();

    logActivity(req, {
      activityType: status === "out of delivery" || status === "delivered" ? "Delivery" : "Orders",
      action: `Order ${status.charAt(0).toUpperCase() + status.slice(1)}`,
      targetEntity: "Order",
      entityId: order._id,
      description: `Order #${String(order._id).slice(-6)} status updated to ${status}`,
      status: "success",
    });

    await order.populate("shopOrders.shop", "name");
    await order.populate("shopOrders.assignedDeliveryBoy", "fullName email mobile");
    await order.populate("user", "socketId");

    const updatedShopOrder = order.shopOrders.find((o) => String(o.shop._id || o.shop) === String(shopId));
    const io = req.app.get("io");
    if (io && order.user?.socketId) {
      io.to(order.user.socketId).emit("update-status", {
        orderId: order._id,
        shopId: updatedShopOrder.shop._id,
        status: updatedShopOrder.status,
        userId: order.user._id,
      });
    }

    const orderRef = order.orderNumber || `#${String(order._id).slice(-6)}`;
    const statusLabelMap = {
      preparing: {
        title: "Order Accepted!",
        message: `${updatedShopOrder.shop?.name || "Restaurant"} accepted your order ${orderRef} and started preparing it.`,
      },
      "ready for pickup": {
        title: "Food Is Ready!",
        message: `${updatedShopOrder.shop?.name || "Restaurant"} finished preparing ${orderRef}. Waiting for delivery partner / pickup.`,
      },
      "out of delivery": {
        title: "Order Picked Up — On the Way!",
        message: `Your order ${orderRef} is out for delivery.`,
      },
      delivered: {
        title: "Order Delivered!",
        message: `Order ${orderRef} has been delivered. Enjoy your rescued meal!`,
      },
    };
    const msgMeta = statusLabelMap[updatedShopOrder.status] || {
      title: `Order ${updatedShopOrder.status}`,
      message: `${updatedShopOrder.shop?.name || "Restaurant"} updated your order ${orderRef} to "${updatedShopOrder.status}".`,
    };

    createNotification({
      userId: order.user?._id || order.user,
      title: msgMeta.title,
      message: msgMeta.message,
      type: "order",
      link: `/track-order/${order._id}`,
      io,
    });

    // Food is ready -> alert assigned delivery partner (or available riders)
    if (updatedShopOrder.status === "ready for pickup") {
      if (updatedShopOrder.assignedDeliveryBoy) {
        createNotification({
          userId: updatedShopOrder.assignedDeliveryBoy._id || updatedShopOrder.assignedDeliveryBoy,
          title: "Food Ready for Pickup!",
          message: `Order ${orderRef} at ${updatedShopOrder.shop?.name || "restaurant"} is packed and ready to collect.`,
          type: "delivery",
          link: "/delivery",
          io,
        });
      } else {
        const riders = await User.find({ role: "deliveryBoy", status: { $ne: "suspended" }, isOnline: true }).select("_id").lean();
        riders.forEach((r) => {
          createNotification({
            userId: r._id,
            title: "Nearby Order Ready!",
            message: `${updatedShopOrder.shop?.name || "A kitchen"} has Order ${orderRef} ready for pickup.`,
            type: "delivery",
            link: "/delivery",
            io,
          });
        });
      }
    }

    return res.status(200).json({
      shopOrder: updatedShopOrder,
      assignedDeliveryBoy: updatedShopOrder?.assignedDeliveryBoy,
      availableBoys: deliveryBoysPayload,
      assignment: assignmentId,
    });
  } catch (error) {
    return res.status(500).json({ message: `Order status error: ${error.message}` });
  }
};

export const getDeliveryBoyAssignment = async (req, res) => {
  try {
    const assignments = await DeliveryAssignment.find({
      broadcastedTo: req.userId,
      rejectedBy: { $ne: req.userId },
      status: "brodcasted",
    })
      .populate("order")
      .populate("shop", "name address city phone location");

    const formatted = assignments
      .filter((a) => a.order && a.shop)
      .map((a) => {
        const shopOrder = a.order.shopOrders.find(
          (so) => String(so._id) === String(a.shopOrderId)
        );
        const shopCoords = a.shop.location?.coordinates;
        return {
          assignmentId: a._id,
          orderId: a.order._id,
          orderNumber: a.order.orderNumber || null,
          shopName: a.shop.name,
          shopAddress: [a.shop.address, a.shop.city].filter(Boolean).join(", "),
          shopPhone: a.shop.phone || "",
          pickupLocation:
            shopCoords && shopCoords.length === 2
              ? { lat: shopCoords[1], lon: shopCoords[0] }
              : null,
          deliveryAddress: a.order.deliveryAddress,
          items: shopOrder ? shopOrder.shopOrderItems : [],
          subtotal: shopOrder ? shopOrder.subtotal : 0,
        };
      });

    return res.status(200).json(formatted);
  } catch (error) {
    return res.status(500).json({ message: `get Assignment error: ${error.message}` });
  }
};

export const acceptOrder = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const caller = await User.findById(req.userId).select("role");
    if (!caller || caller.role !== "deliveryBoy") {
      return res.status(403).json({ message: "Only delivery partners can accept orders." });
    }

    const alreadyAssigned = await DeliveryAssignment.findOne({
      assignedTo: req.userId,
      status: { $nin: ["brodcasted", "completed"] },
    });
    if (alreadyAssigned) {
      return res.status(400).json({ message: "You are already assigned to another order." });
    }

    const settings = await PlatformSettings.findOne({ key: "platform" })
      .select("defaultRiderPayout")
      .lean();
    const riderPayout = settings?.defaultRiderPayout ?? 50;

    // Atomic accept to prevent two riders claiming the same order
    const assignment = await DeliveryAssignment.findOneAndUpdate(
      { _id: assignmentId, status: "brodcasted", broadcastedTo: req.userId },
      {
        $set: {
          assignedTo: req.userId,
          status: "assigned",
          acceptedAt: new Date(),
          deliveryFeeEarned: riderPayout,
        },
      },
      { new: true }
    );
    if (!assignment) {
      return res.status(400).json({ message: "Assignment is no longer available." });
    }

    const order = await Order.findById(assignment.order);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    const shopOrder = order.shopOrders.id(assignment.shopOrderId);
    if (shopOrder) {
      shopOrder.assignedDeliveryBoy = req.userId;
      await order.save();
    }

    logActivity(req, {
      activityType: "Delivery",
      action: "Delivery Boy Accepted",
      targetEntity: "DeliveryAssignment",
      entityId: assignment._id,
      description: `Delivery partner accepted Order ${order.orderNumber || `#${String(order._id).slice(-6)}`}`,
      status: "success",
    });

    // Delivery partner accepts -> Customer receives alert
    createNotification({
      userId: order.user,
      title: "Delivery Partner Assigned!",
      message: `A delivery partner accepted Order ${order.orderNumber || `#${String(order._id).slice(-6)}`} and is heading to pick it up.`,
      type: "delivery",
      link: `/track-order/${order._id}`,
      io: req.app.get("io"),
    });

    return res.status(200).json({ message: "Order accepted successfully." });
  } catch (error) {
    return res.status(500).json({ message: `Accept order error: ${error.message}` });
  }
};

export const getCurrentOrder = async (req, res) => {
  try {
    const assignment = await DeliveryAssignment.findOne({
      assignedTo: req.userId,
      status: "assigned",
    })
      .populate("shop", "name address city phone location")
      .populate("assignedTo", "fullName email mobile location")
      .populate({
        path: "order",
        populate: [
          { path: "user", select: "fullName email location mobile" },
          { path: "shopOrders.shop", select: "name image address city phone location" },
        ],
      });

    if (!assignment) return res.status(200).json(null);
    if (!assignment.order) return res.status(404).json({ message: "Order not found." });

    const shopOrder = assignment.order.shopOrders.find(
      (so) => String(so._id) === String(assignment.shopOrderId)
    );
    if (!shopOrder) return res.status(404).json({ message: "Shop order not found." });

    const coords = assignment.assignedTo?.location?.coordinates;
    const deliveryBoyLocation =
      coords && coords.length === 2 ? { lat: coords[1], lon: coords[0] } : { lat: null, lon: null };

    const customerLocation = assignment.order.deliveryAddress
      ? { lat: assignment.order.deliveryAddress.latitude, lon: assignment.order.deliveryAddress.longitude }
      : { lat: null, lon: null };

    const sCoords = shopOrder.shop?.location?.coordinates || assignment.shop?.location?.coordinates;
    const pickupLocation =
      sCoords && sCoords.length === 2 && (sCoords[0] !== 0 || sCoords[1] !== 0)
        ? { lat: sCoords[1], lon: sCoords[0] }
        : null;

    return res.status(200).json({
      _id: assignment.order._id,
      orderNumber: assignment.order.orderNumber || null,
      user: assignment.order.user,
      shopOrder,
      deliveryAddress: assignment.order.deliveryAddress,
      deliveryBoyLocation,
      customerLocation,
      pickupLocation,
      payout: assignment.deliveryFeeEarned || 50,
    });
  } catch (error) {
    return res.status(500).json({ message: `get current order error: ${error.message}` });
  }
};

export const getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;
    const [order, caller] = await Promise.all([
      Order.findById(orderId)
        .populate("user", "fullName email mobile")
        .populate("shopOrders.shop", "name city address image")
        .populate("shopOrders.assignedDeliveryBoy", "fullName email mobile location")
        .populate("shopOrders.shopOrderItems.item", "name image price")
        .lean(),
      User.findById(req.userId).select("email role"),
    ]);

    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    const isCustomer = String(order.user?._id || order.user) === String(req.userId);
    const isShopOwner = (order.shopOrders || []).some((so) => String(so.owner) === String(req.userId));
    const isAssignedRider = (order.shopOrders || []).some(
      (so) => String(so.assignedDeliveryBoy?._id || so.assignedDeliveryBoy) === String(req.userId)
    );

    if (!isCustomer && !isShopOwner && !isAssignedRider && !isSuperAdminEmail(caller?.email)) {
      return res.status(403).json({ message: "Access denied." });
    }

    // Hide delivery OTP from anyone except the customer
    if (!isCustomer) {
      order.shopOrders = order.shopOrders.map(({ deliveryOtp: _otp, otpExpires: _exp, ...rest }) => rest);
    }

    return res.status(200).json(order);
  } catch (error) {
    return res.status(500).json({ message: `get by id order error: ${error.message}` });
  }
};

export const markOrderPickedUp = async (req, res) => {
  try {
    const { orderId, shopOrderId } = req.body;
    const [order, caller] = await Promise.all([
      Order.findById(orderId).populate("user", "socketId fullName"),
      User.findById(req.userId).select("email role"),
    ]);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }
    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!shopOrder) {
      return res.status(404).json({ message: "Shop order not found." });
    }

    const isAssigned = String(shopOrder.assignedDeliveryBoy) === String(req.userId);
    if (!isAssigned && !isSuperAdminEmail(caller?.email)) {
      return res.status(403).json({ message: "Only the assigned delivery partner can collect this order." });
    }

    const pickedAt = new Date();
    shopOrder.status = "out of delivery";
    shopOrder.pickedUpAt = pickedAt;
    shopOrder.statusHistory = shopOrder.statusHistory || [];
    shopOrder.statusHistory.push({
      status: "out of delivery",
      changedAt: pickedAt,
      note: "Collected from restaurant by delivery partner",
    });
    await order.save();

    await DeliveryAssignment.findOneAndUpdate(
      { shopOrderId: shopOrder._id, order: order._id },
      { $set: { pickedUpAt: pickedAt } }
    );

    const io = req.app.get("io");
    if (io && order.user?.socketId) {
      io.to(order.user.socketId).emit("update-status", {
        orderId: order._id,
        shopId: shopOrder.shop,
        status: "out of delivery",
        userId: order.user._id,
      });
    }

    logActivity(req, {
      activityType: "Delivery",
      action: "Order Collected",
      targetEntity: "Order",
      entityId: order._id,
      description: `Delivery partner collected Order ${order.orderNumber || `#${String(order._id).slice(-6)}`} from restaurant`,
      status: "info",
    });

    createNotification({
      userId: order.user?._id || order.user,
      title: "Order Picked Up!",
      message: `Your order ${order.orderNumber || `#${String(order._id).slice(-6)}`} has been collected and is on the way to you.`,
      type: "delivery",
      link: `/track-order/${order._id}`,
      io,
    });

    return res.status(200).json({ message: "Order marked as collected & out for delivery!", shopOrder });
  } catch (error) {
    return res.status(500).json({ message: `Mark picked up error: ${error.message}` });
  }
};

export const sendDeliveryOtp = async (req, res) => {
  try {
    const { orderId, shopOrderId } = req.body;
    const [order, caller] = await Promise.all([
      Order.findById(orderId).populate("user", "fullName email"),
      User.findById(req.userId).select("email role"),
    ]);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }
    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!shopOrder) {
      return res.status(404).json({ message: "Shop order not found." });
    }

    const isAssigned = String(shopOrder.assignedDeliveryBoy) === String(req.userId);
    if (!isAssigned && !isSuperAdminEmail(caller?.email)) {
      return res.status(403).json({ message: "Only the assigned delivery partner can send OTP." });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    shopOrder.deliveryOtp = otp;
    shopOrder.otpExpires = new Date(Date.now() + 5 * 60 * 1000);
    await order.save();

    logActivity(req, {
      activityType: "Delivery",
      action: "Delivery OTP Sent",
      targetEntity: "Order",
      entityId: order._id,
      description: `Delivery partner sent OTP for Order #${String(order._id).slice(-6)}`,
      status: "info",
    });

    try {
      await sendDeliveryOtpMail(order.user, otp);
    } catch (mailError) {
      console.warn("[sendDeliveryOtp] Mail error:", mailError.message || mailError);
      if (process.env.NODE_ENV !== "production") {
        console.log(`[sendDeliveryOtp] DEV OTP for Order ${orderId}: ${otp}`);
        return res.status(200).json({
          success: true,
          message: "OTP generated (email fallback in development).",
          otp,
        });
      }
      return res.status(400).json({
        success: false,
        message: "Unable to deliver OTP via email. Please check mail configuration.",
      });
    }

    return res.status(200).json({ message: `OTP sent successfully to ${order?.user?.fullName}` });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Unable to send OTP" });
  }
};

export const verifyDeliveryOtp = async (req, res) => {
  try {
    const { orderId, shopOrderId, otp } = req.body;
    const [order, caller] = await Promise.all([
      Order.findById(orderId).populate("user", "socketId fullName"),
      User.findById(req.userId).select("email role"),
    ]);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }
    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!shopOrder) {
      return res.status(404).json({ message: "Shop order not found." });
    }

    const isAssigned = String(shopOrder.assignedDeliveryBoy) === String(req.userId);
    if (!isAssigned && !isSuperAdminEmail(caller?.email)) {
      return res.status(403).json({ message: "Only the assigned delivery partner can verify OTP." });
    }

    if (
      !shopOrder.deliveryOtp ||
      shopOrder.deliveryOtp !== String(otp || "").trim() ||
      !shopOrder.otpExpires ||
      shopOrder.otpExpires < Date.now()
    ) {
      logActivity(req, {
        activityType: "Delivery",
        action: "Invalid Delivery OTP",
        targetEntity: "Order",
        entityId: order._id,
        description: `Invalid or expired OTP entered for Order #${String(order._id).slice(-6)}`,
        status: "warning",
      });
      return res.status(400).json({ message: "Invalid or expired OTP." });
    }

    const deliveredTime = new Date();
    shopOrder.status = "delivered";
    shopOrder.deliveredAt = deliveredTime;
    shopOrder.statusHistory = shopOrder.statusHistory || [];
    shopOrder.statusHistory.push({
      status: "delivered",
      changedAt: deliveredTime,
      note: "Verified with delivery OTP",
    });
    shopOrder.deliveryOtp = null;
    shopOrder.otpExpires = null;
    await order.save();

    // Mark completed to preserve delivery history for analytics
    await DeliveryAssignment.findOneAndUpdate(
      { shopOrderId: shopOrder._id, order: order._id },
      { $set: { status: "completed", completedAt: deliveredTime } }
    );

    const io = req.app.get("io");
    if (io && order.user?.socketId) {
      io.to(order.user.socketId).emit("update-status", {
        orderId: order._id,
        shopId: shopOrder.shop,
        status: "delivered",
        userId: order.user._id,
      });
    }

    createNotification({
      userId: order.user?._id || order.user,
      title: "Order Delivered!",
      message: `Your order ${order.orderNumber || `#${String(order._id).slice(-6)}`} has been delivered. Enjoy your meal and rate the restaurant!`,
      type: "order",
      link: "/my-orders",
      io,
    });

    logActivity(req, {
      activityType: "Delivery",
      action: "Delivery Completed",
      targetEntity: "Order",
      entityId: order._id,
      description: `Order ${order.orderNumber || `#${String(order._id).slice(-6)}`} delivered successfully`,
      status: "success",
    });

    return res.status(200).json({ message: "Order delivered successfully!" });
  } catch (error) {
    return res.status(500).json({ message: `Verify delivery OTP error: ${error.message}` });
  }
};

export const getTodayDeliveries = async (req, res) => {
  try {
    const deliveryBoyId = req.userId;
    const startsOfDay = new Date();
    startsOfDay.setHours(0, 0, 0, 0);

    const orders = await Order.find({
      "shopOrders.assignedDeliveryBoy": deliveryBoyId,
      "shopOrders.status": "delivered",
      "shopOrders.deliveredAt": { $gte: startsOfDay },
    }).lean();

    const stats = {};
    orders.forEach((order) => {
      order.shopOrders.forEach((shopOrder) => {
        if (
          String(shopOrder.assignedDeliveryBoy) === String(deliveryBoyId) &&
          shopOrder.status === "delivered" &&
          shopOrder.deliveredAt &&
          new Date(shopOrder.deliveredAt) >= startsOfDay
        ) {
          const hour = new Date(shopOrder.deliveredAt).getHours();
          stats[hour] = (stats[hour] || 0) + 1;
        }
      });
    });

    const formattedStats = Object.keys(stats)
      .map((hour) => ({ hour: parseInt(hour, 10), count: stats[hour] }))
      .sort((a, b) => a.hour - b.hour);

    return res.status(200).json(formattedStats);
  } catch (error) {
    return res.status(500).json({ message: `today deliveries error: ${error.message}` });
  }
};

export const getPaymentConfig = async (req, res) => {
  try {
    const settings = await PlatformSettings.findOne({ key: "platform" }).lean();
    return res.status(200).json({
      isRazorpayAvailable: !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      upiId: settings?.upiId || process.env.UPI_ID || "rebite@upi",
      upiQrCode: settings?.upiQrCodeUrl || process.env.UPI_QR_CODE_URL || "",
      deliveryFee: settings?.deliveryFee ?? 40,
      freeDeliveryThreshold: settings?.freeDeliveryThreshold ?? 500,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const uploadScreenshot = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No screenshot file provided." });
    }
    const screenshotUrl = await uploadOnCloudinary(req.file.path);
    if (!screenshotUrl) {
      return res.status(500).json({ message: "Screenshot upload failed." });
    }
    return res.status(200).json({ screenshotUrl });
  } catch (error) {
    return res.status(500).json({ message: `Screenshot upload error: ${error.message}` });
  }
};

export const submitManualPayment = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { paymentUTR, paymentScreenshot } = req.body;

    const order = await Order.findOne({ _id: orderId, user: req.userId });
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }
    if (order.paymentMethod !== "online") {
      return res.status(400).json({ message: "Manual payment is only valid for online orders." });
    }
    if (order.paymentStatus === "Verified" || order.payment) {
      return res.status(400).json({ message: "Payment is already verified." });
    }
    if (!order.totalAmount || order.totalAmount <= 0) {
      return res.status(400).json({ message: "Invalid order amount." });
    }
    if (!paymentScreenshot || !/^https?:\/\//i.test(String(paymentScreenshot))) {
      return res.status(400).json({ message: "A valid payment screenshot is required." });
    }

    const utrRegex = /^\d{12}$/;
    if (!paymentUTR || !utrRegex.test(String(paymentUTR).trim())) {
      return res.status(400).json({ message: "Invalid UTR number. It must be exactly 12 digits." });
    }

    order.paymentStatus = "Under Verification";
    order.paymentUTR = String(paymentUTR).trim();
    order.paymentScreenshot = String(paymentScreenshot).trim();
    order.paymentTime = new Date();
    await order.save();

    logActivity(req, {
      activityType: "Payments",
      action: "UPI Proof Submitted",
      targetEntity: "Order",
      entityId: order._id,
      description: `Manual UPI payment submitted (UTR: ${order.paymentUTR}) for verification`,
      status: "info",
    });

    return res.status(200).json({ message: "Payment details submitted for verification.", order });
  } catch (error) {
    return res.status(500).json({ message: `submitManualPayment error: ${error.message}` });
  }
};

export const cancelOrder = async (req, res) => {
  try {
    const { orderId, shopOrderId } = req.params;
    const reason = String(req.body?.reason || "Cancelled by customer").trim().slice(0, 250);

    const order = await Order.findOne({ _id: orderId, user: req.userId }).populate(
      "shopOrders.owner",
      "socketId"
    );
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!shopOrder) {
      return res.status(404).json({ message: "Shop order not found." });
    }

    // Cancellation Policy: allowed only while status is "pending" (before preparation begins)
    if (shopOrder.status !== "pending") {
      return res.status(400).json({
        message: `Cancellation policy: orders cannot be cancelled once "${shopOrder.status}".`,
      });
    }

    const now = new Date();
    shopOrder.status = "cancelled";
    shopOrder.cancellationReason = reason;
    shopOrder.statusHistory = shopOrder.statusHistory || [];
    shopOrder.statusHistory.push({
      status: "cancelled",
      changedAt: now,
      note: `Cancelled by customer: ${reason}`,
    });

    if (order.shopOrders.every((so) => so.status === "cancelled")) {
      order.cancelledAt = now;
    }

    await order.save();

    // Restore stock for COD / paid orders
    const stockWasReserved = order.paymentMethod === "cod" || order.payment === true;
    if (stockWasReserved) {
      for (const item of shopOrder.shopOrderItems) {
        await Item.findByIdAndUpdate(item.item, {
          $inc: { stock: item.quantity, soldCount: -item.quantity },
        });
      }
    }

    const io = req.app.get("io");
    const ownerSocketId = shopOrder.owner?.socketId;
    if (io && ownerSocketId) {
      io.to(ownerSocketId).emit("update-status", {
        orderId: order._id,
        shopId: shopOrder.shop,
        status: "cancelled",
        userId: order.user,
      });
    }

    createNotification({
      userId: req.userId,
      title: "Order Cancelled",
      message: `Order ${order.orderNumber || `#${String(order._id).slice(-6)}`} was cancelled.${order.payment ? " Refund will be processed by admin." : ""}`,
      type: "order",
      link: "/my-orders",
      io,
    });

    createNotification({
      userId: shopOrder.owner?._id || shopOrder.owner,
      title: "Customer Cancelled Order",
      message: `Order ${order.orderNumber || `#${String(order._id).slice(-6)}`} was cancelled before preparation (${reason}).`,
      type: "order",
      link: "/owner",
      io,
    });

    logActivity(req, {
      activityType: "Orders",
      action: "Order Cancelled",
      targetEntity: "Order",
      entityId: order._id,
      description: `Customer cancelled order ${order.orderNumber || `#${String(order._id).slice(-6)}`} (${reason})`,
      status: "warning",
    });

    return res.status(200).json({ message: "Order cancelled successfully.", order });
  } catch (error) {
    return res.status(500).json({ message: `Cancel order error: ${error.message}` });
  }
};

export const rejectOrder = async (req, res) => {
  try {
    const { orderId, shopOrderId } = req.params;
    const reason = String(req.body?.reason || "Item unavailable / kitchen closed").trim().slice(0, 250);

    const [order, caller] = await Promise.all([
      Order.findById(orderId).populate("user", "socketId fullName"),
      User.findById(req.userId).select("email role"),
    ]);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!shopOrder) {
      return res.status(404).json({ message: "Shop order not found." });
    }

    if (String(shopOrder.owner) !== String(req.userId) && !isSuperAdminEmail(caller?.email)) {
      return res.status(403).json({ message: "You do not have permission to reject this order." });
    }
    if (shopOrder.status !== "pending") {
      return res.status(400).json({ message: "Only pending orders can be rejected." });
    }

    const now = new Date();
    shopOrder.status = "rejected";
    shopOrder.cancellationReason = reason;
    shopOrder.statusHistory = shopOrder.statusHistory || [];
    shopOrder.statusHistory.push({
      status: "rejected",
      changedAt: now,
      note: `Rejected by restaurant: ${reason}`,
    });

    if (order.shopOrders.every((so) => ["cancelled", "rejected"].includes(so.status))) {
      order.cancelledAt = now;
    }
    await order.save();

    const stockWasReserved = order.paymentMethod === "cod" || order.payment === true;
    if (stockWasReserved) {
      for (const item of shopOrder.shopOrderItems) {
        await Item.findByIdAndUpdate(item.item, {
          $inc: { stock: item.quantity, soldCount: -item.quantity },
        });
      }
    }

    const io = req.app.get("io");
    if (io && order.user?.socketId) {
      io.to(order.user.socketId).emit("update-status", {
        orderId: order._id,
        shopId: shopOrder.shop,
        status: "rejected",
        userId: order.user._id,
      });
    }

    createNotification({
      userId: order.user?._id || order.user,
      title: "Order Rejected by Kitchen",
      message: `Order ${order.orderNumber || `#${String(order._id).slice(-6)}`} was rejected (${reason}).${order.payment ? " Admin will initiate your refund." : ""}`,
      type: "order",
      link: "/my-orders",
      io,
    });

    logActivity(req, {
      activityType: "Orders",
      action: "Order Rejected",
      targetEntity: "Order",
      entityId: order._id,
      description: `Owner rejected order ${order.orderNumber || `#${String(order._id).slice(-6)}`} (${reason})`,
      status: "warning",
    });

    return res.status(200).json({ message: "Order rejected and customer notified.", shopOrder });
  } catch (error) {
    return res.status(500).json({ message: `Reject order error: ${error.message}` });
  }
};

export const rejectAssignment = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const assignment = await DeliveryAssignment.findOneAndUpdate(
      { _id: assignmentId, status: "brodcasted", broadcastedTo: req.userId },
      { $addToSet: { rejectedBy: req.userId } },
      { new: true }
    );
    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found or no longer available." });
    }
    return res.status(200).json({ message: "Delivery request declined." });
  } catch (error) {
    return res.status(500).json({ message: `Reject assignment error: ${error.message}` });
  }
};

export const sendPickupOtp = async (req, res) => {
  try {
    const { orderId, shopOrderId } = req.body;
    const [order, caller] = await Promise.all([
      Order.findById(orderId),
      User.findById(req.userId).select("email role"),
    ]);
    if (!order) return res.status(404).json({ message: "Order not found." });
    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!shopOrder) return res.status(404).json({ message: "Shop order not found." });

    const isAssigned = String(shopOrder.assignedDeliveryBoy) === String(req.userId);
    if (!isAssigned && !isSuperAdminEmail(caller?.email)) {
      return res.status(403).json({ message: "Only the assigned delivery partner can request pickup OTP." });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    shopOrder.pickupOtp = otp;
    shopOrder.pickupOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
    await order.save();

    createNotification({
      userId: shopOrder.owner,
      title: "Pickup OTP Generated",
      message: `Share pickup OTP ${otp} with the delivery partner for order ${order.orderNumber || `#${String(order._id).slice(-6)}`}.`,
      type: "order",
      link: "/owner",
      io: req.app.get("io"),
    });

    logActivity(req, {
      activityType: "Delivery",
      action: "Pickup OTP Generated",
      targetEntity: "Order",
      entityId: order._id,
      description: `Pickup verification OTP generated for order ${order.orderNumber || `#${String(order._id).slice(-6)}`}`,
      status: "info",
    });

    return res.status(200).json({
      message: "Pickup OTP sent to the restaurant owner. Ask them for the 6-digit code.",
      ...(process.env.NODE_ENV !== "production" ? { otp } : {}),
    });
  } catch (error) {
    return res.status(500).json({ message: `Send pickup OTP error: ${error.message}` });
  }
};

export const verifyPickupOtp = async (req, res) => {
  try {
    const { orderId, shopOrderId, otp } = req.body;
    const [order, caller] = await Promise.all([
      Order.findById(orderId).populate("user", "socketId fullName"),
      User.findById(req.userId).select("email role"),
    ]);
    if (!order) return res.status(404).json({ message: "Order not found." });
    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!shopOrder) return res.status(404).json({ message: "Shop order not found." });

    const isAssigned = String(shopOrder.assignedDeliveryBoy) === String(req.userId);
    if (!isAssigned && !isSuperAdminEmail(caller?.email)) {
      return res.status(403).json({ message: "Only the assigned delivery partner can verify pickup." });
    }

    if (
      !shopOrder.pickupOtp ||
      shopOrder.pickupOtp !== String(otp || "").trim() ||
      !shopOrder.pickupOtpExpires ||
      shopOrder.pickupOtpExpires < Date.now()
    ) {
      return res.status(400).json({ message: "Invalid or expired pickup OTP." });
    }

    const now = new Date();
    shopOrder.pickupOtp = null;
    shopOrder.pickupOtpExpires = null;
    shopOrder.pickupVerifiedAt = now;
    shopOrder.pickedUpAt = now;
    shopOrder.status = "out of delivery";
    shopOrder.statusHistory = shopOrder.statusHistory || [];
    shopOrder.statusHistory.push({
      status: "out of delivery",
      changedAt: now,
      note: "Pickup verified via OTP — out for delivery",
    });
    await order.save();

    await DeliveryAssignment.findOneAndUpdate(
      { shopOrderId: shopOrder._id, order: order._id },
      { $set: { pickedUpAt: now } }
    );

    const io = req.app.get("io");
    if (io && order.user?.socketId) {
      io.to(order.user.socketId).emit("update-status", {
        orderId: order._id,
        shopId: shopOrder.shop,
        status: "out of delivery",
        userId: order.user._id,
      });
    }

    createNotification({
      userId: order.user?._id || order.user,
      title: "Out for Delivery!",
      message: `Your order ${order.orderNumber || `#${String(order._id).slice(-6)}`} has been collected from the kitchen and is on the way!`,
      type: "order",
      link: `/track-order/${order._id}`,
      io,
    });

    return res.status(200).json({ message: "Pickup verified! Order is now out for delivery.", shopOrder });
  } catch (error) {
    return res.status(500).json({ message: `Verify pickup OTP error: ${error.message}` });
  }
};

export const getDeliveryHistory = async (req, res) => {
  try {
    const assignments = await DeliveryAssignment.find({
      assignedTo: req.userId,
    })
      .populate("shop", "name city")
      .populate("order", "orderNumber deliveryAddress totalAmount createdAt")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return res.status(200).json(
      assignments.map((a) => ({
        _id: a._id,
        orderNumber: a.order?.orderNumber || `#${String(a.order?._id || "").slice(-6).toUpperCase()}`,
        shopName: a.shop?.name || "Kitchen",
        address: a.order?.deliveryAddress?.text || "",
        status: a.status,
        payout: a.deliveryFeeEarned || 50,
        acceptedAt: a.acceptedAt,
        pickedUpAt: a.pickedUpAt,
        completedAt: a.completedAt,
        createdAt: a.createdAt,
      }))
    );
  } catch (error) {
    return res.status(500).json({ message: `Delivery history error: ${error.message}` });
  }
};

export const getDeliveryStats = async (req, res) => {
  try {
    const [assignments, rider] = await Promise.all([
      DeliveryAssignment.find({ assignedTo: req.userId, status: "completed" }).lean(),
      User.findById(req.userId).select("deliveryRating").lean(),
    ]);

    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    let dailyEarnings = 0;
    let dailyCount = 0;
    let monthlyEarnings = 0;
    let monthlyCount = 0;

    const monthlyMap = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      monthlyMap[key] = {
        key,
        month: d.toLocaleDateString("en-GB", { month: "short" }),
        earnings: 0,
        deliveries: 0,
      };
    }

    assignments.forEach((a) => {
      const completedDate = new Date(a.completedAt || a.updatedAt || a.createdAt);
      const payout = Number(a.deliveryFeeEarned || 50);
      if (completedDate >= startOfDay) {
        dailyEarnings += payout;
        dailyCount += 1;
      }
      if (completedDate >= startOfMonth) {
        monthlyEarnings += payout;
        monthlyCount += 1;
      }
      const key = `${completedDate.getFullYear()}-${String(completedDate.getMonth() + 1).padStart(2, "0")}`;
      if (monthlyMap[key]) {
        monthlyMap[key].earnings += payout;
        monthlyMap[key].deliveries += 1;
      }
    });

    return res.status(200).json({
      dailyEarnings,
      dailyCount,
      monthlyEarnings,
      monthlyCount,
      totalCompleted: assignments.length,
      rating: rider?.deliveryRating || { average: 0, count: 0 },
      monthlyChart: Object.values(monthlyMap),
    });
  } catch (error) {
    return res.status(500).json({ message: `Delivery stats error: ${error.message}` });
  }
};

export const rateDeliveryPartner = async (req, res) => {
  try {
    const { orderId, shopOrderId } = req.params;
    const numRating = Number(req.body?.rating);
    if (Number.isNaN(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ message: "Rating must be between 1 and 5." });
    }

    const order = await Order.findOne({ _id: orderId, user: req.userId });
    if (!order) return res.status(404).json({ message: "Order not found." });
    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!shopOrder || shopOrder.status !== "delivered" || !shopOrder.assignedDeliveryBoy) {
      return res.status(400).json({ message: "Delivery partner can be rated only after delivery." });
    }
    if (shopOrder.deliveryRated) {
      return res.status(400).json({ message: "You already rated this delivery partner." });
    }

    const rider = await User.findById(shopOrder.assignedDeliveryBoy);
    if (!rider) return res.status(404).json({ message: "Delivery partner not found." });

    const prevCount = rider.deliveryRating?.count || 0;
    const prevAvg = rider.deliveryRating?.average || 0;
    const newCount = prevCount + 1;
    rider.deliveryRating = {
      count: newCount,
      average: Number(((prevAvg * prevCount + numRating) / newCount).toFixed(2)),
    };
    shopOrder.deliveryRated = true;
    await Promise.all([rider.save(), order.save()]);

    return res.status(200).json({ rating: rider.deliveryRating });
  } catch (error) {
    return res.status(500).json({ message: `Rate delivery error: ${error.message}` });
  }
};
