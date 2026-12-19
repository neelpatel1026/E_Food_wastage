import Shop from "../models/shop.model.js";
import User from "../models/user.model.js";
import Order from "../models/order.model.js";
import Review from "../models/review.model.js";
import Item from "../models/item.model.js";
import uploadOnCloudinary from "../utils/cloudinary.js";
import { logActivity } from "../utils/activityLogger.js";
import { escapeRegex, isSuperAdminEmail } from "../utils/superAdmin.js";
import { buildWastePredictions } from "../utils/wastePrediction.js";
import { generateOwnerSalesReport } from "../utils/ownerReports.js";
import { isValidFssaiNumber } from "../utils/validate.js";

export const createEditShop = async (req, res) => {
  try {
    const caller = await User.findById(req.userId).select("role email");
    if (!caller || (caller.role !== "owner" && !isSuperAdminEmail(caller.email))) {
      return res.status(403).json({ message: "Only restaurant owners can manage shops." });
    }

    const name = req.body.name?.trim();
    const city = req.body.city?.trim();
    const state = req.body.state?.trim();
    const address = req.body.address?.trim();
    const phone = req.body.phone?.trim() || "";
    const description = req.body.description?.trim() || "";
    const fssaiNumber = req.body.fssaiNumber?.trim() || "";
    const openTime = req.body.openTime?.trim() || "09:00";
    const closeTime = req.body.closeTime?.trim() || "22:00";

    if (fssaiNumber && !isValidFssaiNumber(fssaiNumber)) {
      return res.status(400).json({
        message: "FSSAI registration/licence number must be a valid 14-digit number.",
      });
    }

    if (!name || !city || !state || !address) {
      return res.status(400).json({ message: "Name, city, state, and address are required." });
    }

    let image;
    if (req.file) {
      image = await uploadOnCloudinary(req.file.path);
      if (!image) {
        return res.status(500).json({ message: "Failed to upload shop image. Please try again." });
      }
    }

    const isNewBranch = req.body.isNewBranch === true || req.body.isNewBranch === "true";
    const branchId = req.body.branchId || "";
    const branchLabel = req.body.branchLabel?.trim() || "Main Branch";

    let shop = null;
    if (branchId) {
      shop = await Shop.findOne({ _id: branchId, owner: req.userId });
    } else if (!isNewBranch) {
      shop = await Shop.findOne({ owner: req.userId });
    }
    const isCreation = !shop;

    if (!shop) {
      if (!image) {
        return res.status(400).json({ message: "Shop image is required." });
      }
      const existingShops = await Shop.find({ owner: req.userId }).sort({ createdAt: 1 });
      const primaryShop = existingShops[0] || null;
      if (primaryShop) {
        const maxBranches = primaryShop.subscription?.maxBranches || 1;
        if (existingShops.length >= maxBranches) {
          return res.status(403).json({
            message: `Your ${primaryShop.subscription?.plan || "starter"} plan allows up to ${maxBranches} branch(es). Upgrade your plan to add more branches.`,
          });
        }
      }
      shop = await Shop.create({
        name,
        city,
        state,
        address,
        phone,
        description,
        fssaiNumber,
        branchLabel: primaryShop ? branchLabel : "Main Branch",
        parentShop: primaryShop ? primaryShop._id : null,
        openingHours: { open: openTime, close: closeTime },
        image,
        owner: req.userId,
      });
    } else {
      const updateData = {
        name,
        city,
        state,
        address,
        phone,
        description,
        fssaiNumber,
        branchLabel,
        openingHours: { open: openTime, close: closeTime },
      };
      if (image) updateData.image = image;
      shop = await Shop.findByIdAndUpdate(shop._id, updateData, { new: true });
    }

    await shop.populate([
      { path: "owner", select: "-password -resetOtp -otpExpires" },
      { path: "items" },
    ]);

    logActivity(req, {
      activityType: "Shops",
      action: isCreation ? "Shop Created" : "Shop Updated",
      targetEntity: "Shop",
      entityId: shop._id,
      description: isCreation
        ? `Shop "${name}" created in ${city}${fssaiNumber ? ` (FSSAI: ${fssaiNumber})` : ""}`
        : `Shop details updated for "${name}"`,
      status: "success",
    });

    return res.status(isCreation ? 201 : 200).json(shop);
  } catch (error) {
    return res.status(500).json({ message: `create shop error: ${error.message}` });
  }
};

export const getMyShop = async (req, res) => {
  try {
    const shop = await Shop.findOne({ owner: req.userId })
      .populate("owner", "-password -resetOtp -otpExpires")
      .populate({
        path: "items",
        options: { sort: { updatedAt: -1 } },
      });
    if (!shop) {
      return res.status(200).json(null);
    }
    return res.status(200).json(shop);
  } catch (error) {
    return res.status(500).json({ message: `get my shop error: ${error.message}` });
  }
};

export const getShopByCity = async (req, res) => {
  try {
    const city = req.params.city?.trim();
    if (!city) {
      return res.status(200).json([]);
    }

    const safeCity = escapeRegex(city);
    const shops = await Shop.find({
      city: { $regex: new RegExp(`^${safeCity}$`, "i") },
      status: "approved",
    }).populate("items");

    return res.status(200).json(shops);
  } catch (error) {
    return res.status(500).json({ message: `get shop by city error: ${error.message}` });
  }
};

export const getShopById = async (req, res) => {
  try {
    const shop = await Shop.findById(req.params.shopId).select(
      "name description image city state address phone openingHours prepTimeMinutes rating fssaiNumber fssaiVerified status location"
    );
    if (!shop || shop.status !== "approved") {
      return res.status(404).json({ message: "Shop not found." });
    }
    return res.status(200).json(shop);
  } catch (error) {
    return res.status(500).json({ message: `get shop by id error: ${error.message}` });
  }
};

export const getOwnerAnalytics = async (req, res) => {
  try {
    const shop = await Shop.findOne({ owner: req.userId });
    if (!shop) {
      return res.status(200).json(null);
    }

    const [orders, reviews] = await Promise.all([
      Order.find({ "shopOrders.shop": shop._id }).sort({ createdAt: 1 }).lean(),
      Review.find({ shop: shop._id, item: null })
        .populate("user", "fullName")
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
    ]);

    let totalOrders = 0;
    let totalRevenue = 0;
    let itemsSold = 0;
    let cancelledCount = 0;
    let refundedAmount = 0;

    // Last 6 months timeline
    const monthlyMap = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
      monthlyMap[key] = { key, month: label, revenue: 0, orders: 0, mealsSaved: 0 };
    }

    orders.forEach((order) => {
      const ownSo = (order.shopOrders || []).find((so) => String(so.shop) === String(shop._id));
      if (!ownSo) return;

      totalOrders += 1;
      if (ownSo.status === "cancelled" || ownSo.status === "rejected") {
        cancelledCount += 1;
        if (order.paymentStatus === "Refunded") refundedAmount += Number(ownSo.subtotal || 0);
        return;
      }

      const sub = Number(ownSo.subtotal || 0);
      totalRevenue += sub;
      const qty = (ownSo.shopOrderItems || []).reduce((sum, it) => sum + Number(it.quantity || 0), 0);
      itemsSold += qty;

      const d = new Date(order.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (monthlyMap[key]) {
        monthlyMap[key].revenue = Number((monthlyMap[key].revenue + sub).toFixed(2));
        monthlyMap[key].orders += 1;
        monthlyMap[key].mealsSaved += qty;
      }
    });

    // ~0.4 kg food saved per rescued unit, ~2.5 kg CO2 avoided per kg food
    const estWasteSavedKg = Number((itemsSold * 0.4).toFixed(1));
    const estCo2SavedKg = Number((estWasteSavedKg * 2.5).toFixed(1));

    return res.status(200).json({
      totalOrders,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      itemsSold,
      cancelledCount,
      refundedAmount: Number(refundedAmount.toFixed(2)),
      estWasteSavedKg,
      estCo2SavedKg,
      rating: shop.rating || { average: 0, count: 0 },
      recentReviews: reviews,
      monthlySales: Object.values(monthlyMap),
    });
  } catch (error) {
    return res.status(500).json({ message: `Owner analytics error: ${error.message}` });
  }
};

export const getMyBranches = async (req, res) => {
  try {
    const branches = await Shop.find({ owner: req.userId })
      .populate({
        path: "items",
        options: { sort: { updatedAt: -1 } },
      })
      .sort({ createdAt: 1 });
    return res.status(200).json(branches);
  } catch (error) {
    return res.status(500).json({ message: `getMyBranches error: ${error.message}` });
  }
};

export const getWastePredictions = async (req, res) => {
  try {
    const shopFilter = req.query.shopId ? { _id: req.query.shopId, owner: req.userId } : { owner: req.userId };
    const shop = await Shop.findOne(shopFilter).lean();
    if (!shop) {
      return res.status(200).json({ predictions: [], weekdayDemand: [], highRiskCount: 0, totalPredictedUnsold: 0 });
    }

    const [items, orders] = await Promise.all([
      Item.find({ shop: shop._id }).lean(),
      Order.find({ "shopOrders.shop": shop._id }).select("createdAt shopOrders").lean(),
    ]);

    const result = buildWastePredictions({ items, orders });
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ message: `getWastePredictions error: ${error.message}` });
  }
};

export const getAutoSalesReport = async (req, res) => {
  try {
    const period = req.query.period || "weekly";
    const shopFilter = req.query.shopId ? { _id: req.query.shopId, owner: req.userId } : { owner: req.userId };
    const shop = await Shop.findOne(shopFilter).lean();
    if (!shop) {
      return res.status(200).json(null);
    }

    const orders = await Order.find({ "shopOrders.shop": shop._id }).sort({ createdAt: -1 }).lean();
    const report = generateOwnerSalesReport({ shop, orders, period });
    return res.status(200).json(report);
  } catch (error) {
    return res.status(500).json({ message: `getAutoSalesReport error: ${error.message}` });
  }
};

export const updateAutoReportSettings = async (req, res) => {
  try {
    const { frequency, shopId } = req.body;
    if (!["off", "daily", "weekly", "monthly"].includes(frequency)) {
      return res.status(400).json({ message: "Invalid report frequency." });
    }
    const shopFilter = shopId ? { _id: shopId, owner: req.userId } : { owner: req.userId };
    const shop = await Shop.findOneAndUpdate(
      shopFilter,
      { autoReportFrequency: frequency },
      { new: true }
    );
    if (!shop) return res.status(404).json({ message: "Shop not found." });
    return res.status(200).json({ autoReportFrequency: shop.autoReportFrequency });
  } catch (error) {
    return res.status(500).json({ message: `updateAutoReportSettings error: ${error.message}` });
  }
};
