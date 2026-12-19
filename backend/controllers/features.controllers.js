import BulkOrder from "../models/bulkOrder.model.js";
import Donation from "../models/donation.model.js";
import Item from "../models/item.model.js";
import Order from "../models/order.model.js";
import Shop from "../models/shop.model.js";
import User from "../models/user.model.js";
import { logActivity } from "../utils/activityLogger.js";
import { createNotification } from "../utils/notify.js";
import { evaluateFoodSafety, getSafetySettings } from "../utils/foodSafety.js";
import {
  FEATURED_PROMO_FEE_MONTHLY,
  GST_RATE_ON_SERVICE,
  SUBSCRIPTION_PLANS,
  calculateOrderAccounting,
} from "../utils/accounting.js";

const haversineKm = (lat1, lon1, lat2, lon2) => {
  const toRad = (deg) => (Number(deg) * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLon = toRad(Number(lon2) - Number(lon1));
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
};

/* ================= SUBSCRIPTION PLANS & FEATURED ================= */

export const getSubscriptionPlans = async (_req, res) => {
  return res.status(200).json({
    plans: Object.values(SUBSCRIPTION_PLANS),
    featuredPromoFeeMonthly: FEATURED_PROMO_FEE_MONTHLY,
    gstRatePercent: GST_RATE_ON_SERVICE * 100,
  });
};

export const subscribeShopPlan = async (req, res) => {
  try {
    const { planId, shopId } = req.body;
    const plan = SUBSCRIPTION_PLANS[planId];
    if (!plan) {
      return res.status(400).json({ message: "Invalid subscription plan." });
    }
    const filter = shopId ? { _id: shopId, owner: req.userId } : { owner: req.userId };
    const shop = await Shop.findOne(filter);
    if (!shop) {
      return res.status(404).json({ message: "Shop not found." });
    }

    const now = new Date();
    const renewsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    shop.subscription = {
      plan: plan.id,
      status: "active",
      priceMonthly: plan.priceMonthly,
      commissionRate: plan.commissionRate,
      maxBranches: plan.maxBranches,
      featuredIncluded: plan.featuredIncluded,
      startedAt: now,
      renewsAt,
    };
    if (plan.featuredIncluded) {
      shop.isFeatured = true;
      shop.featuredUntil = renewsAt;
    }
    await shop.save();

    logActivity(req, {
      activityType: "Shops",
      action: "Subscription Plan Updated",
      targetEntity: "Shop",
      entityId: shop._id,
      description: `${shop.name} switched to ${plan.name} (₹${plan.priceMonthly}/mo, ${plan.commissionRate}% commission)`,
      status: "success",
    });

    return res.status(200).json({ shop, plan });
  } catch (error) {
    return res.status(500).json({ message: `subscribeShopPlan error: ${error.message}` });
  }
};

export const toggleFeaturedPromotion = async (req, res) => {
  try {
    const { shopId, enable } = req.body;
    const filter = shopId ? { _id: shopId, owner: req.userId } : { owner: req.userId };
    const shop = await Shop.findOne(filter);
    if (!shop) return res.status(404).json({ message: "Shop not found." });

    const shouldEnable = Boolean(enable);
    shop.isFeatured = shouldEnable;
    shop.featuredUntil = shouldEnable ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : null;
    await shop.save();

    return res.status(200).json({
      shop,
      monthlyFee: shouldEnable && !shop.subscription?.featuredIncluded ? FEATURED_PROMO_FEE_MONTHLY : 0,
    });
  } catch (error) {
    return res.status(500).json({ message: `toggleFeaturedPromotion error: ${error.message}` });
  }
};

/* ================= REWARDS, WALLET, LOYALTY & REFERRAL ================= */

export const getMyRewards = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select(
      "referralCode referredBy loyaltyPoints pointsHistory walletBalance walletTransactions"
    );
    if (!user) return res.status(404).json({ message: "User not found." });
    if (!user.referralCode) {
      await user.save(); // triggers pre-validate generator
    }
    const referralCount = await User.countDocuments({ referredBy: user._id });
    return res.status(200).json({
      referralCode: user.referralCode,
      hasUsedReferral: Boolean(user.referredBy),
      referralCount,
      loyaltyPoints: user.loyaltyPoints || 0,
      walletBalance: Number((user.walletBalance || 0).toFixed(2)),
      pointsHistory: [...(user.pointsHistory || [])].reverse().slice(0, 20),
      walletTransactions: [...(user.walletTransactions || [])].reverse().slice(0, 20),
    });
  } catch (error) {
    return res.status(500).json({ message: `getMyRewards error: ${error.message}` });
  }
};

export const applyReferralCode = async (req, res) => {
  try {
    const code = String(req.body.code || "").trim().toUpperCase();
    if (!code) return res.status(400).json({ message: "Please enter a referral code." });

    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found." });
    if (user.referredBy) {
      return res.status(400).json({ message: "You have already applied a referral code." });
    }
    if (user.referralCode === code) {
      return res.status(400).json({ message: "You cannot apply your own referral code." });
    }

    const referrer = await User.findOne({ referralCode: code });
    if (!referrer) {
      return res.status(404).json({ message: "Invalid referral code." });
    }

    const BONUS_CASH = 50;
    const BONUS_POINTS = 50;

    user.referredBy = referrer._id;
    user.walletBalance = Number(((user.walletBalance || 0) + BONUS_CASH).toFixed(2));
    user.walletTransactions.push({
      type: "credit",
      amount: BONUS_CASH,
      source: "referral",
      note: `Referral welcome bonus (${code})`,
    });
    user.loyaltyPoints = (user.loyaltyPoints || 0) + BONUS_POINTS;
    user.pointsHistory.push({ delta: BONUS_POINTS, reason: `Joined using referral ${code}` });

    referrer.walletBalance = Number(((referrer.walletBalance || 0) + BONUS_CASH).toFixed(2));
    referrer.walletTransactions.push({
      type: "credit",
      amount: BONUS_CASH,
      source: "referral",
      note: `Referral reward for inviting ${user.fullName}`,
    });
    referrer.loyaltyPoints = (referrer.loyaltyPoints || 0) + BONUS_POINTS;
    referrer.pointsHistory.push({ delta: BONUS_POINTS, reason: `Referred ${user.fullName}` });

    await Promise.all([user.save(), referrer.save()]);

    createNotification({
      userId: referrer._id,
      title: "Referral Bonus Credited!",
      message: `₹${BONUS_CASH} cashback & ${BONUS_POINTS} loyalty points added for referring ${user.fullName}.`,
      type: "system",
      link: "/rewards",
      io: req.app.get("io"),
    });

    return res.status(200).json({
      message: `Referral applied! ₹${BONUS_CASH} cashback & ${BONUS_POINTS} loyalty points credited.`,
      walletBalance: user.walletBalance,
      loyaltyPoints: user.loyaltyPoints,
    });
  } catch (error) {
    return res.status(500).json({ message: `applyReferralCode error: ${error.message}` });
  }
};

export const redeemLoyaltyPoints = async (req, res) => {
  try {
    const REDEEM_PTS = 100;
    const CASH_VALUE = 25;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found." });
    if ((user.loyaltyPoints || 0) < REDEEM_PTS) {
      return res.status(400).json({ message: `Need at least ${REDEEM_PTS} points to redeem ₹${CASH_VALUE} cashback.` });
    }

    user.loyaltyPoints -= REDEEM_PTS;
    user.pointsHistory.push({ delta: -REDEEM_PTS, reason: `Redeemed for ₹${CASH_VALUE} wallet cashback` });
    user.walletBalance = Number(((user.walletBalance || 0) + CASH_VALUE).toFixed(2));
    user.walletTransactions.push({
      type: "credit",
      amount: CASH_VALUE,
      source: "loyalty",
      note: `Redeemed ${REDEEM_PTS} loyalty points`,
    });
    await user.save();

    return res.status(200).json({
      message: `Redeemed ${REDEEM_PTS} pts for ₹${CASH_VALUE} wallet cashback!`,
      walletBalance: user.walletBalance,
      loyaltyPoints: user.loyaltyPoints,
    });
  } catch (error) {
    return res.status(500).json({ message: `redeemLoyaltyPoints error: ${error.message}` });
  }
};

/* ================= BULK FOOD ORDERS ================= */

export const createBulkOrder = async (req, res) => {
  try {
    const { organizationName, eventType, mealCount, dietPreference, eventDate, budget, deliveryAddress, city, notes } = req.body;
    if (!organizationName?.trim() || !mealCount || Number(mealCount) < 10 || !eventDate || !deliveryAddress?.trim()) {
      return res.status(400).json({ message: "Organization, min 10 meals, event date, and address are required." });
    }
    const bulk = await BulkOrder.create({
      user: req.userId,
      organizationName: organizationName.trim(),
      eventType: eventType || "Office Lunch",
      mealCount: Math.round(Number(mealCount)),
      dietPreference: dietPreference || "veg",
      eventDate: new Date(eventDate),
      budget: Number(budget) || 0,
      deliveryAddress: deliveryAddress.trim(),
      city: city?.trim() || "",
      notes: notes?.trim() || "",
    });
    return res.status(201).json(bulk);
  } catch (error) {
    return res.status(500).json({ message: `createBulkOrder error: ${error.message}` });
  }
};

export const getMyBulkOrders = async (req, res) => {
  try {
    const list = await BulkOrder.find({ user: req.userId }).sort({ createdAt: -1 }).lean();
    return res.status(200).json(list);
  } catch (error) {
    return res.status(500).json({ message: `getMyBulkOrders error: ${error.message}` });
  }
};

export const getAdminBulkOrders = async (_req, res) => {
  try {
    const list = await BulkOrder.find()
      .populate("user", "fullName email mobile")
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json(list);
  } catch (error) {
    return res.status(500).json({ message: `getAdminBulkOrders error: ${error.message}` });
  }
};

export const updateAdminBulkOrder = async (req, res) => {
  try {
    const { status, quotedAmount, adminNotes } = req.body;
    const allowed = ["requested", "quoted", "accepted", "completed", "cancelled"];
    const update = {};
    if (status && allowed.includes(status)) update.status = status;
    if (quotedAmount !== undefined) update.quotedAmount = Number(quotedAmount) || 0;
    if (adminNotes !== undefined) update.adminNotes = String(adminNotes).trim();

    const bulk = await BulkOrder.findByIdAndUpdate(req.params.id, update, { new: true }).populate(
      "user",
      "fullName email mobile"
    );
    if (!bulk) return res.status(404).json({ message: "Bulk order not found." });
    return res.status(200).json(bulk);
  } catch (error) {
    return res.status(500).json({ message: `updateAdminBulkOrder error: ${error.message}` });
  }
};

/* ================= NEARBY FOOD DISCOVERY ================= */

export const getNearbyItems = async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const radiusKm = Math.min(50, Math.max(1, Number(req.query.radiusKm || 10)));
    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      return res.status(400).json({ message: "Valid latitude and longitude are required." });
    }

    const safetySettings = await getSafetySettings();
    const shops = await Shop.find({ status: "approved" })
      .select("name city address location rating isFeatured prepTimeMinutes")
      .lean();

    const nearbyShops = {};
    for (const s of shops) {
      const coords = s.location?.coordinates;
      if (!coords || coords.length !== 2 || (coords[0] === 0 && coords[1] === 0)) continue;
      const dist = haversineKm(lat, lon, coords[1], coords[0]);
      if (dist <= radiusKm) {
        nearbyShops[String(s._id)] = { ...s, distanceKm: dist };
      }
    }

    const shopIds = Object.keys(nearbyShops);
    if (shopIds.length === 0) return res.status(200).json([]);

    const items = await Item.find({
      shop: { $in: shopIds },
      isAvailable: true,
      stock: { $gt: 0 },
      safetyStatus: { $nin: ["flagged", "auto_delisted"] },
    })
      .populate("shop", "name city address location rating isFeatured prepTimeMinutes")
      .lean();

    const enriched = items
      .map((item) => {
        const safety = evaluateFoodSafety(item, safetySettings);
        const sid = String(item.shop?._id || item.shop);
        return {
          ...item,
          ...safety,
          distanceKm: nearbyShops[sid]?.distanceKm ?? null,
        };
      })
      .filter((i) => i.canOrder)
      .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

    return res.status(200).json(enriched);
  } catch (error) {
    return res.status(500).json({ message: `getNearbyItems error: ${error.message}` });
  }
};

/* ================= FOOD WASTE IMPACT DASHBOARD ================= */

export const getImpactDashboard = async (req, res) => {
  try {
    const [allOrders, donations] = await Promise.all([
      Order.find().select("user createdAt discountSavings couponDiscount shopOrders").lean(),
      Donation.find({ status: { $in: ["claimed", "picked_up"] } }).select("quantity estimatedWeightKg createdAt").lean(),
    ]);

    let platformMeals = 0;
    let platformSavings = 0;
    let userMeals = 0;
    let userSavings = 0;
    const monthlyMap = {};

    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      monthlyMap[key] = {
        month: d.toLocaleDateString("en-GB", { month: "short" }),
        mealsSaved: 0,
        wasteKg: 0,
      };
    }

    for (const order of allOrders) {
      const qty = (order.shopOrders || []).reduce((sum, so) => {
        if (so.status === "cancelled" || so.status === "rejected") return sum;
        return sum + (so.shopOrderItems || []).reduce((q, it) => q + Number(it.quantity || 0), 0);
      }, 0);
      if (qty === 0) continue;

      const savedMoney = Number(order.discountSavings || 0) + Number(order.couponDiscount || 0);
      platformMeals += qty;
      platformSavings += savedMoney;

      if (String(order.user) === String(req.userId)) {
        userMeals += qty;
        userSavings += savedMoney;
      }

      const d = new Date(order.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (monthlyMap[key]) {
        monthlyMap[key].mealsSaved += qty;
        monthlyMap[key].wasteKg = Number((monthlyMap[key].mealsSaved * 0.4).toFixed(1));
      }
    }

    const donatedMeals = donations.reduce((s, d) => s + Number(d.quantity || 0), 0);
    const donatedKg = donations.reduce((s, d) => s + Number(d.estimatedWeightKg || 0), 0);
    const totalMeals = platformMeals + donatedMeals;
    const wasteKg = Number((platformMeals * 0.4 + donatedKg).toFixed(1));
    const co2Kg = Number((wasteKg * 2.5).toFixed(1));
    const waterLiters = Math.round(totalMeals * 240);

    return res.status(200).json({
      platform: {
        mealsSaved: platformMeals,
        donatedMeals,
        totalRescued: totalMeals,
        wasteReducedKg: wasteKg,
        co2AvoidedKg: co2Kg,
        waterSavedLiters: waterLiters,
        moneySaved: Math.round(platformSavings),
      },
      personal: {
        mealsSaved: userMeals,
        wasteReducedKg: Number((userMeals * 0.4).toFixed(1)),
        co2AvoidedKg: Number((userMeals * 1.0).toFixed(1)),
        moneySaved: Math.round(userSavings),
      },
      monthly: Object.values(monthlyMap),
    });
  } catch (error) {
    return res.status(500).json({ message: `getImpactDashboard error: ${error.message}` });
  }
};

/* ================= ADMIN PAYMENT & COMMISSION ACCOUNTING ================= */

export const getAdminAccountingSummary = async (_req, res) => {
  try {
    const [orders, shops] = await Promise.all([
      Order.find().sort({ createdAt: -1 }).lean(),
      Shop.find().select("name subscription isFeatured").lean(),
    ]);

    let originalFoodTotal = 0;
    let foodSubtotal = 0;
    let discountSavings = 0;
    let commissionAmount = 0;
    let commissionGst = 0;
    let deliveryFees = 0;
    let deliveryGst = 0;
    let ownerPayouts = 0;
    let refundsTotal = 0;

    for (const order of orders) {
      const isRefunded = order.paymentStatus === "Refunded";
      const acct = order.accounting?.foodSubtotal
        ? order.accounting
        : calculateOrderAccounting({
            originalFoodTotal: Number(order.itemsSubtotal || 0) + Number(order.discountSavings || 0),
            foodSubtotal: Number(order.itemsSubtotal || 0),
            deliveryFee: Number(order.deliveryFee || 0),
            commissionRate: 10,
            refundAmount: isRefunded ? Number(order.totalAmount || 0) : 0,
          });

      if (isRefunded) {
        refundsTotal += Number(acct.refundAmount || order.totalAmount || 0);
      } else {
        originalFoodTotal += Number(acct.originalFoodTotal || 0);
        foodSubtotal += Number(acct.foodSubtotal || 0);
        discountSavings += Number(acct.discountSavings || 0);
        commissionAmount += Number(acct.commissionAmount || 0);
        commissionGst += Number(acct.commissionGst || 0);
        deliveryFees += Number(acct.deliveryFee || 0);
        deliveryGst += Number(acct.deliveryGst || 0);
        ownerPayouts += Number(acct.ownerPayout || 0);
      }
    }

    const subscriptionRevenue = shops.reduce(
      (sum, s) => sum + (s.subscription?.status === "active" ? Number(s.subscription.priceMonthly || 0) : 0),
      0
    );
    const featuredRevenue = shops.reduce(
      (sum, s) => sum + (s.isFeatured && !s.subscription?.featuredIncluded ? FEATURED_PROMO_FEE_MONTHLY : 0),
      0
    );

    const netRebiteRevenue = Number(
      (commissionAmount + deliveryFees + subscriptionRevenue + featuredRevenue - refundsTotal).toFixed(2)
    );

    return res.status(200).json({
      totals: {
        originalFoodTotal: Number(originalFoodTotal.toFixed(2)),
        foodSubtotal: Number(foodSubtotal.toFixed(2)),
        discountSavings: Number(discountSavings.toFixed(2)),
        commissionAmount: Number(commissionAmount.toFixed(2)),
        commissionGst: Number(commissionGst.toFixed(2)),
        deliveryFees: Number(deliveryFees.toFixed(2)),
        deliveryGst: Number(deliveryGst.toFixed(2)),
        ownerPayouts: Number(ownerPayouts.toFixed(2)),
        refundsTotal: Number(refundsTotal.toFixed(2)),
        subscriptionRevenue,
        featuredRevenue,
        netRebiteRevenue,
      },
      exampleSplit: calculateOrderAccounting({
        originalFoodTotal: 100,
        foodSubtotal: 50,
        deliveryFee: 0,
        commissionRate: 10,
      }),
      activePaidPlans: shops.filter((s) => s.subscription?.plan && s.subscription.plan !== "starter").length,
      featuredShopsCount: shops.filter((s) => s.isFeatured).length,
    });
  } catch (error) {
    return res.status(500).json({ message: `getAdminAccountingSummary error: ${error.message}` });
  }
};
