import jwt from "jsonwebtoken";
import User from "./models/user.model.js";
import { isSuperAdminEmail } from "./utils/superAdmin.js";
import { setIO } from "./utils/socketEmitter.js";

const parseCookieToken = (cookieHeader = "") => {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const [key, ...rest] = part.trim().split("=");
    if (key === "token") {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
};

export const socketHandler = (io) => {
  setIO(io);

  // Verify JWT cookie on WebSocket handshake so clients cannot spoof userId or join admins room
  io.use(async (socket, next) => {
    try {
      const token =
        parseCookieToken(socket.handshake.headers?.cookie || "") ||
        socket.handshake.auth?.token;
      if (!token) {
        socket.authenticatedUserId = null;
        return next();
      }
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (!decoded?.userId) return next(new Error("Invalid token"));

      const user = await User.findById(decoded.userId).select("email role status").lean();
      if (!user || (user.status === "suspended" && !isSuperAdminEmail(user.email))) {
        return next(new Error("Unauthorized socket user"));
      }

      socket.authenticatedUserId = String(user._id);
      socket.authenticatedEmail = user.email;
      socket.authenticatedRole = isSuperAdminEmail(user.email) ? "superAdmin" : user.role;
      next();
    } catch {
      socket.authenticatedUserId = null;
      next();
    }
  });

  io.on("connection", (socket) => {
    socket.on("identity", async () => {
      try {
        const userId = socket.authenticatedUserId;
        if (!userId) return;

        await User.findByIdAndUpdate(userId, { socketId: socket.id, isOnline: true });

        if (socket.authenticatedRole === "superAdmin" && isSuperAdminEmail(socket.authenticatedEmail)) {
          socket.join("admins");
        }
      } catch (error) {
        console.error("socket identity error:", error.message);
      }
    });

    socket.on("updateLocation", async ({ latitude, longitude }) => {
      try {
        const userId = socket.authenticatedUserId;
        if (!userId || latitude == null || longitude == null) return;
        const lat = Number(latitude);
        const lon = Number(longitude);
        if (Number.isNaN(lat) || Number.isNaN(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;

        await User.findByIdAndUpdate(userId, {
          location: {
            type: "Point",
            coordinates: [lon, lat],
          },
          isOnline: true,
          socketId: socket.id,
        });

        io.emit("updateDeliveryLocation", {
          deliveryBoyId: userId,
          latitude: lat,
          longitude: lon,
        });
      } catch {
        console.log("updateDeliveryLocation error");
      }
    });

    socket.on("disconnect", async () => {
      try {
        await User.findOneAndUpdate(
          { socketId: socket.id },
          { socketId: null, isOnline: false }
        );
      } catch (error) {
        console.error("socket disconnect error:", error.message);
      }
    });
  });
};
