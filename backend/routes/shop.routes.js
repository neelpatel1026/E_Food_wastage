import express from "express";
import {
  createEditShop,
  getAutoSalesReport,
  getMyBranches,
  getMyShop,
  getOwnerAnalytics,
  getShopByCity,
  getShopById,
  getWastePredictions,
  updateAutoReportSettings,
} from "../controllers/shop.controllers.js";
import isAuth from "../middlewares/isAuth.js";
import { upload } from "../middlewares/multer.js";

const shopRouter = express.Router();

shopRouter.post("/create-edit", isAuth, upload.single("image"), createEditShop);
shopRouter.get("/get-my", isAuth, getMyShop);
shopRouter.get("/my-branches", isAuth, getMyBranches);
shopRouter.get("/waste-predictions", isAuth, getWastePredictions);
shopRouter.get("/auto-report", isAuth, getAutoSalesReport);
shopRouter.patch("/auto-report-settings", isAuth, updateAutoReportSettings);
shopRouter.get("/owner-analytics", isAuth, getOwnerAnalytics);
shopRouter.get("/get-by-city/:city", isAuth, getShopByCity);
shopRouter.get("/get-by-id/:shopId", isAuth, getShopById);

export default shopRouter;