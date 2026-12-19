import express from "express";
import isAuth from "../middlewares/isAuth.js";
import { createShopReview, getShopReviews } from "../controllers/review.controllers.js";

const reviewRouter = express.Router();

reviewRouter.post("/", isAuth, createShopReview);
reviewRouter.get("/shop/:shopId", isAuth, getShopReviews);

export default reviewRouter;