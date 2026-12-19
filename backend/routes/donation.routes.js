import express from "express";
import isAuth from "../middlewares/isAuth.js";
import isSuperAdmin from "../middlewares/isSuperAdmin.js";
import {
  applyNgo,
  createDonation,
  getAdminDonations,
  getAdminNgos,
  getMyDonations,
  getVerifiedNgos,
  updateAdminNgoStatus,
  updateDonationStatus,
} from "../controllers/donation.controllers.js";

const donationRouter = express.Router();

// NGO directory & verification
donationRouter.get("/ngos", isAuth, getVerifiedNgos);
donationRouter.post("/ngos/apply", isAuth, applyNgo);
donationRouter.get("/admin/ngos", isAuth, isSuperAdmin, getAdminNgos);
donationRouter.patch("/admin/ngos/:id", isAuth, isSuperAdmin, updateAdminNgoStatus);

// Food donations
donationRouter.post("/create", isAuth, createDonation);
donationRouter.get("/my", isAuth, getMyDonations);
donationRouter.get("/admin/all", isAuth, isSuperAdmin, getAdminDonations);
donationRouter.patch("/:id/status", isAuth, updateDonationStatus);

export default donationRouter;
