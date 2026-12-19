import express from "express";
import isAuth from "../middlewares/isAuth.js";
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerFcmToken,
} from "../controllers/notification.controllers.js";

const notificationRouter = express.Router();

notificationRouter.get("/", isAuth, getMyNotifications);
notificationRouter.post("/fcm-token", isAuth, registerFcmToken);
notificationRouter.patch("/read-all", isAuth, markAllNotificationsRead);
notificationRouter.patch("/:id/read", isAuth, markNotificationRead);

export default notificationRouter;
