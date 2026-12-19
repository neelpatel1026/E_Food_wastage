import express from "express";
import dotenv from "dotenv";
import connectDb from "./config/db.js";
import cookieParser from "cookie-parser";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import authRouter from "./routes/auth.routes.js";
import userRouter from "./routes/user.routes.js";
import itemRouter from "./routes/item.routes.js";
import shopRouter from "./routes/shop.routes.js";
import orderRouter from "./routes/order.routes.js";
import adminRouter from "./routes/admin.routes.js";
import complaintRouter from "./routes/complaint.routes.js";
import couponRouter from "./routes/coupon.routes.js";
import notificationRouter from "./routes/notification.routes.js";
import reviewRouter from "./routes/review.routes.js";
import donationRouter from "./routes/donation.routes.js";
import featuresRouter from "./routes/features.routes.js";

import { socketHandler } from "./socket.js";
import { autoDelistExpiredAndCutoffItems } from "./utils/foodSafety.js";

dotenv.config();

const app = express();
const server = http.createServer(app);

const clientUrl = process.env.CLIENT_URL ? process.env.CLIENT_URL.replace(/\/$/, "") : "";
const allowedOrigins = [
  "http://localhost:5173",
  clientUrl,
].filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});
app.set("io", io);

/* ===============================
   Middleware
================================ */
app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  })
);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later" },
});
app.use("/api/", limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many authentication attempts. Please try again in 15 minutes." },
});
app.use(
  ["/api/auth/signin", "/api/auth/signup", "/api/auth/send-otp", "/api/auth/verify-otp", "/api/auth/reset-password"],
  authLimiter
);

/* ===============================
   Routes
================================ */
app.get("/api/health", (req, res) => res.status(200).json({ status: "ok" }));
app.use("/api/auth", authRouter);
app.use("/api/user", userRouter);
app.use("/api/shop", shopRouter);
app.use("/api/item", itemRouter);
app.use("/api/order", orderRouter);
app.use("/api/admin", adminRouter);
app.use("/api/complaint", complaintRouter);
app.use("/api/coupon", couponRouter);
app.use("/api/notification", notificationRouter);
app.use("/api/review", reviewRouter);
app.use("/api/donation", donationRouter);
app.use("/api/features", featuresRouter);

/* ===============================
   Global Error Handler
================================ */
app.use((err, req, res, next) => {
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ message: "File too large. Maximum size is 5MB." });
  }
  if (
    err?.message?.startsWith("Only image files") ||
    err?.message === "Not allowed by CORS"
  ) {
    return res.status(err.message === "Not allowed by CORS" ? 403 : 400).json({ message: err.message });
  }
  console.error("[Server Error]", err?.message || err);
  if (res.headersSent) return next(err);
  return res.status(err?.status || 500).json({ message: err?.message || "Internal server error" });
});

/* ===============================
   Socket Handler
================================ */
socketHandler(io);

/* ===============================
   Database + Server Start
================================ */
const port = process.env.PORT || 5000;

const startServer = async () => {
  await connectDb();
  autoDelistExpiredAndCutoffItems();
  const safetyTimer = setInterval(autoDelistExpiredAndCutoffItems, 5 * 60 * 1000);
  if (typeof safetyTimer.unref === "function") safetyTimer.unref();

  server.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
};

startServer();
