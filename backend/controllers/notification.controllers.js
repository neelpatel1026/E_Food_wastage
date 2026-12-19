import Notification from "../models/notification.model.js";
import User from "../models/user.model.js";

export const getMyNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ user: req.userId })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return res.status(200).json({ notifications, unreadCount });
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch notifications: ${error.message}` });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;
    const notif = await Notification.findOneAndUpdate(
      { _id: id, user: req.userId },
      { $set: { isRead: true } },
      { new: true }
    );
    if (!notif) return res.status(404).json({ message: "Notification not found." });
    return res.status(200).json(notif);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany({ user: req.userId, isRead: false }, { $set: { isRead: true } });
    return res.status(200).json({ message: "All notifications marked as read." });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const registerFcmToken = async (req, res) => {
  try {
    const token = String(req.body.token || "").trim();
    if (!token) return res.status(400).json({ message: "FCM token is required." });
    await User.findByIdAndUpdate(req.userId, { $addToSet: { fcmTokens: token } });
    return res.status(200).json({ message: "Push notification token registered." });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
