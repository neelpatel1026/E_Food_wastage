import express from "express";
import isAuth from "../middlewares/isAuth.js";
import isSuperAdmin from "../middlewares/isSuperAdmin.js";
import {
  getDashboardStats,
  getAdminUsers,
  getAdminUserDetails,
  getAdminDeliveryBoys,
  updateDeliveryBoyApproval,
  updateAdminUser,
  deleteAdminUser,
  getAdminShops,
  getAdminItems,
  updateAdminShopStatus,
  updateAdminItemSafety,
  deleteAdminItem,
  getAdminOrders,
  adminUpdateOrderStatus,
  adminVerifyPayment,
  getAdminAnalytics,
  getAdminActivityLogs,
  getAdminSettings,
  updateAdminSettings,
  getAdminCoupons,
  createAdminCoupon,
  toggleAdminCoupon,
  deleteAdminCoupon,
  getAdminReviews,
  deleteAdminReview,
} from "../controllers/admin.controllers.js";

const adminRouter = express.Router();

// Protect every admin route with authentication + superAdmin check
adminRouter.use(isAuth, isSuperAdmin);

adminRouter.get("/stats", getDashboardStats);
adminRouter.get("/users", getAdminUsers);
adminRouter.get("/users/:id/details", getAdminUserDetails);
adminRouter.get("/delivery-boys", getAdminDeliveryBoys);
adminRouter.patch("/delivery-boys/:id/approval", updateDeliveryBoyApproval);
adminRouter.put("/users/:id", updateAdminUser);
adminRouter.delete("/users/:id", deleteAdminUser);
adminRouter.get("/shops", getAdminShops);
adminRouter.get("/items", getAdminItems);
adminRouter.put("/shops/:id", updateAdminShopStatus);
adminRouter.patch("/items/:itemId/safety", updateAdminItemSafety);
adminRouter.delete("/items/:itemId", deleteAdminItem);
adminRouter.get("/orders", getAdminOrders);
adminRouter.put("/orders/:orderId/shop-orders/:shopOrderId/status", adminUpdateOrderStatus);
adminRouter.post("/payments/:orderId/verify", adminVerifyPayment);
adminRouter.get("/coupons", getAdminCoupons);
adminRouter.post("/coupons", createAdminCoupon);
adminRouter.patch("/coupons/:id/toggle", toggleAdminCoupon);
adminRouter.delete("/coupons/:id", deleteAdminCoupon);
adminRouter.get("/reviews", getAdminReviews);
adminRouter.delete("/reviews/:id", deleteAdminReview);
adminRouter.get("/analytics", getAdminAnalytics);
adminRouter.get("/activity-logs", getAdminActivityLogs);
adminRouter.get("/settings", getAdminSettings);
adminRouter.put("/settings", updateAdminSettings);

export default adminRouter;
