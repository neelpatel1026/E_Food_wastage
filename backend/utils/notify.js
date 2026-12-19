import Notification from "../models/notification.model.js";
import User from "../models/user.model.js";
import { getIO } from "./socketEmitter.js";

/**
 * Optional Firebase Cloud Messaging (FCM) push dispatcher.
 * Safely no-ops if FCM_SERVER_KEY is not configured.
 */
const sendFcmPush = async ({ tokens = [], title, message, link = "", type = "order" }) => {
  const serverKey = process.env.FCM_SERVER_KEY;
  if (!serverKey || !Array.isArray(tokens) || tokens.length === 0) return;

  try {
    await fetch("https://fcm.googleapis.com/fcm/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `key=${serverKey}`,
      },
      body: JSON.stringify({
        registration_ids: tokens.slice(-5),
        notification: {
          title,
          body: message,
        },
        data: { link, type },
      }),
    });
  } catch (err) {
    console.warn("[notify] FCM push failed:", err?.message || err);
  }
};

export const createNotification = async ({
  userId,
  title,
  message,
  type = "order",
  link = "",
  io = null,
}) => {
  try {
    if (!userId || !title || !message) return null;
    const notif = await Notification.create({
      user: userId,
      title,
      message,
      type,
      link,
    });

    const user = await User.findById(userId).select("socketId fcmTokens").lean();
    const socketIO = io || getIO();
    if (socketIO && user?.socketId) {
      socketIO.to(user.socketId).emit("notification", notif);
    }

    if (user?.fcmTokens?.length) {
      sendFcmPush({ tokens: user.fcmTokens, title, message, link, type });
    }

    return notif;
  } catch (err) {
    console.warn("[notify] Failed to create notification:", err?.message || err);
    return null;
  }
};
