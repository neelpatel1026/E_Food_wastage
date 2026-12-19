import ActivityLog from "../models/activityLog.model.js";
import User from "../models/user.model.js";
import { isSuperAdminEmail } from "./superAdmin.js";
import { emitToAdmins } from "./socketEmitter.js";

export const logActivity = async (req, data) => {
  try {
    const { activityType, action, targetEntity, entityId, description, status = "success" } = data;
    
    let userId = req?.userId || data.userId;
    let userName = data.userName || "Guest";
    let userRole = data.userRole || "guest";
    let email = data.email || "";

    if (userId) {
      const user = await User.findById(userId).select("fullName role email");
      if (user) {
        userName = user.fullName;
        userRole = isSuperAdminEmail(user.email) ? "superAdmin" : user.role;
        email = user.email;
      }
    }

    const ipAddress = req?.headers?.["x-forwarded-for"] || req?.socket?.remoteAddress || "";

    // Create entry in background and broadcast live to admins
    ActivityLog.create({
      activityType,
      action,
      userId,
      userName,
      userRole,
      email,
      targetEntity,
      entityId: entityId ? entityId.toString() : "",
      description,
      ipAddress,
      status
    })
      .then((doc) => {
        emitToAdmins("adminActivity", doc);
      })
      .catch(err => console.error("Async ActivityLog.create error:", err));

  } catch (error) {
    console.error("Activity logging error:", error);
  }
};
