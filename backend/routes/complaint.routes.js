import express from "express";
import isAuth from "../middlewares/isAuth.js";
import isSuperAdmin from "../middlewares/isSuperAdmin.js";
import {
  createComplaint,
  getAdminComplaints,
  getMyComplaints,
  suspendShopFromComplaint,
  updateAdminComplaint,
} from "../controllers/complaint.controllers.js";

const complaintRouter = express.Router();

complaintRouter.post("/", isAuth, createComplaint);
complaintRouter.get("/my-complaints", isAuth, getMyComplaints);

// Super Admin moderation routes
complaintRouter.get("/admin", isAuth, isSuperAdmin, getAdminComplaints);
complaintRouter.patch("/admin/:id", isAuth, isSuperAdmin, updateAdminComplaint);
complaintRouter.post("/admin/:id/suspend-shop", isAuth, isSuperAdmin, suspendShopFromComplaint);

export default complaintRouter;
