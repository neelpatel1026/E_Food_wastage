import express from "express";
import {
  addSavedAddress,
  deleteSavedAddress,
  getCurrentUser,
  toggleFavoriteShop,
  toggleOnlineStatus,
  updateDeliveryProfile,
  updateUserLocation,
  updateUserProfile,
} from "../controllers/user.controllers.js";
import isAuth from "../middlewares/isAuth.js";

const userRouter = express.Router();

userRouter.get("/current", isAuth, getCurrentUser);
userRouter.put("/profile", isAuth, updateUserProfile);
userRouter.put("/delivery-profile", isAuth, updateDeliveryProfile);
userRouter.patch("/toggle-online", isAuth, toggleOnlineStatus);
userRouter.post("/addresses", isAuth, addSavedAddress);
userRouter.delete("/addresses/:addressId", isAuth, deleteSavedAddress);
userRouter.post("/favorites/:shopId", isAuth, toggleFavoriteShop);
userRouter.post("/update-location", isAuth, updateUserLocation);

export default userRouter;