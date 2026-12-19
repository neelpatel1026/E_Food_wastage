import express from "express";
import isAuth from "../middlewares/isAuth.js";
import { upload } from "../middlewares/multer.js";
import {
  acceptOrder,
  cancelOrder,
  getCurrentOrder,
  getDeliveryBoyAssignment,
  getDeliveryHistory,
  getDeliveryStats,
  getMyOrders,
  getOrderById,
  getTodayDeliveries,
  markOrderPickedUp,
  placeOrder,
  rateDeliveryPartner,
  rejectAssignment,
  rejectOrder,
  sendDeliveryOtp,
  sendPickupOtp,
  updateOrderStatus,
  verifyDeliveryOtp,
  verifyPayment,
  verifyPickupOtp,
  getPaymentConfig,
  uploadScreenshot,
  submitManualPayment,
  switchOrderToCod,
} from "../controllers/order.controllers.js";

const orderRouter = express.Router();

orderRouter.post("/place-order", isAuth, placeOrder);
orderRouter.post("/cancel/:orderId/:shopOrderId", isAuth, cancelOrder);
orderRouter.post("/reject/:orderId/:shopOrderId", isAuth, rejectOrder);
orderRouter.post("/verify-payment", isAuth, verifyPayment);
orderRouter.post("/switch-to-cod/:orderId", isAuth, switchOrderToCod);
orderRouter.get("/my-orders", isAuth, getMyOrders);
orderRouter.get("/get-assignments", isAuth, getDeliveryBoyAssignment);
orderRouter.post("/reject-assignment/:assignmentId", isAuth, rejectAssignment);
orderRouter.get("/get-current-order", isAuth, getCurrentOrder);
orderRouter.get("/delivery-history", isAuth, getDeliveryHistory);
orderRouter.get("/delivery-stats", isAuth, getDeliveryStats);
orderRouter.post("/rate-delivery/:orderId/:shopOrderId", isAuth, rateDeliveryPartner);
orderRouter.post("/mark-picked-up", isAuth, markOrderPickedUp);
orderRouter.post("/send-pickup-otp", isAuth, sendPickupOtp);
orderRouter.post("/verify-pickup-otp", isAuth, verifyPickupOtp);
orderRouter.post("/send-delivery-otp", isAuth, sendDeliveryOtp);
orderRouter.post("/verify-delivery-otp", isAuth, verifyDeliveryOtp);
orderRouter.post("/update-status/:orderId/:shopId", isAuth, updateOrderStatus);
orderRouter.get("/accept-order/:assignmentId", isAuth, acceptOrder);
orderRouter.get("/get-order-by-id/:orderId", isAuth, getOrderById);
orderRouter.get("/get-today-deliveries", isAuth, getTodayDeliveries);

// Manual Payment endpoints
orderRouter.get("/payment-config", isAuth, getPaymentConfig);
orderRouter.post("/upload-screenshot", isAuth, upload.single("image"), uploadScreenshot);
orderRouter.post("/submit-manual-payment/:orderId", isAuth, submitManualPayment);

export default orderRouter;
