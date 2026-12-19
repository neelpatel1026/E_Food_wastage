import express from "express";
import isAuth from "../middlewares/isAuth.js";
import isSuperAdmin from "../middlewares/isSuperAdmin.js";
import {
  applyReferralCode,
  createBulkOrder,
  getAdminAccountingSummary,
  getAdminBulkOrders,
  getImpactDashboard,
  getMyBulkOrders,
  getMyRewards,
  getNearbyItems,
  getSubscriptionPlans,
  redeemLoyaltyPoints,
  subscribeShopPlan,
  toggleFeaturedPromotion,
  updateAdminBulkOrder,
} from "../controllers/features.controllers.js";

const featuresRouter = express.Router();

// Subscription Plans & Featured Promotions
featuresRouter.get("/plans", getSubscriptionPlans);
featuresRouter.post("/subscribe", isAuth, subscribeShopPlan);
featuresRouter.post("/featured", isAuth, toggleFeaturedPromotion);

// Wallet, Cashback, Loyalty Points & Referral
featuresRouter.get("/rewards", isAuth, getMyRewards);
featuresRouter.post("/referral/apply", isAuth, applyReferralCode);
featuresRouter.post("/loyalty/redeem", isAuth, redeemLoyaltyPoints);

// Bulk Food Orders
featuresRouter.post("/bulk-orders", isAuth, createBulkOrder);
featuresRouter.get("/bulk-orders/my", isAuth, getMyBulkOrders);
featuresRouter.get("/bulk-orders/admin", isAuth, isSuperAdmin, getAdminBulkOrders);
featuresRouter.patch("/bulk-orders/admin/:id", isAuth, isSuperAdmin, updateAdminBulkOrder);

// Nearby Discovery & Food Waste Impact Dashboard
featuresRouter.get("/nearby-items", isAuth, getNearbyItems);
featuresRouter.get("/impact", isAuth, getImpactDashboard);

// Admin Payment & Commission Accounting Ledger
featuresRouter.get("/accounting-summary", isAuth, isSuperAdmin, getAdminAccountingSummary);

export default featuresRouter;
