import express from "express";
import isAuth from "../middlewares/isAuth.js";
import {
  addItem,
  deleteItem,
  editItem,
  getItemByCity,
  getItemById,
  getItemsByShop,
  quickSurplusUpload,
  rating,
  searchItems,
  updateDynamicDiscount,
} from "../controllers/item.controllers.js";
import { upload } from "../middlewares/multer.js";

const itemRouter = express.Router();

const itemUpload = upload.fields([
  { name: "image", maxCount: 1 },
  { name: "images", maxCount: 5 },
]);

itemRouter.post("/add-item", isAuth, itemUpload, addItem);
itemRouter.post("/edit-item/:itemId", isAuth, itemUpload, editItem);
itemRouter.patch("/:itemId/dynamic-discount", isAuth, updateDynamicDiscount);
itemRouter.post("/quick-surplus-upload", isAuth, quickSurplusUpload);
itemRouter.get("/get-by-id/:itemId", isAuth, getItemById);
itemRouter.delete("/delete/:itemId", isAuth, deleteItem);
itemRouter.get("/get-by-city/:city", isAuth, getItemByCity);
itemRouter.get("/get-by-shop/:shopId", isAuth, getItemsByShop);
itemRouter.get("/search-items", isAuth, searchItems);
itemRouter.post("/rating", isAuth, rating);

export default itemRouter;