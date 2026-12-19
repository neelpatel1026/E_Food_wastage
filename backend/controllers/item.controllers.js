import Item from "../models/item.model.js";
import Shop from "../models/shop.model.js";
import User from "../models/user.model.js";
import uploadOnCloudinary from "../utils/cloudinary.js";
import { logActivity } from "../utils/activityLogger.js";
import { escapeRegex, isSuperAdminEmail } from "../utils/superAdmin.js";
import {
  ALLOWED_STORAGE_TYPES,
  evaluateFoodSafety,
  getSafetySettings,
  parseAllergens,
  parseBool,
} from "../utils/foodSafety.js";

export const computeDynamicPrice = (item, options = {}) => {
  return evaluateFoodSafety(item, options);
};

const applyDynamicPricing = (items, options = {}) => {
  const nowMs = Date.now();
  return items.map((item) => {
    const obj = typeof item.toObject === "function" ? item.toObject() : { ...item };
    const safety = evaluateFoodSafety(obj, { ...options, nowMs });
    return { ...obj, ...safety };
  });
};

export const addItem = async (req, res) => {
  try {
    const {
      name,
      description,
      category,
      foodType,
      price,
      sellingPrice,
      discount,
      expiryHours,
      stock,
      storageType,
      storageInstructions,
      allergens,
      cutoffMinutesBeforeExpiry,
      preparedFresh,
      properlyStored,
      sealedPackaging,
      withinUseBy,
    } = req.body;

    if (!name?.trim() || !category || !foodType || price === undefined || price === "" || stock === undefined || stock === "") {
      return res.status(400).json({ message: "Name, category, food type, price, and stock are required." });
    }

    const safetySettings = await getSafetySettings();
    const numPrice = Number(price);
    const numStock = Number(stock);

    if (Number.isNaN(numPrice) || numPrice <= 0) {
      return res.status(400).json({ message: "Original price must be greater than 0." });
    }
    if (Number.isNaN(numStock) || numStock < 0) {
      return res.status(400).json({ message: "Stock must be a valid non-negative number." });
    }

    // Support either direct sellingPrice (e.g. ₹40 from ₹100) or discount percentage
    let numDiscount = discount === "" || discount === undefined ? 0 : Number(discount);
    if (sellingPrice !== undefined && sellingPrice !== "") {
      const numSelling = Number(sellingPrice);
      if (Number.isNaN(numSelling) || numSelling < 0 || numSelling > numPrice) {
        return res.status(400).json({ message: "ReBite selling price must be between ₹0 and the original price." });
      }
      numDiscount = Number((((numPrice - numSelling) / numPrice) * 100).toFixed(2));
    }
    if (Number.isNaN(numDiscount) || numDiscount < 0 || numDiscount > 100) {
      return res.status(400).json({ message: "Discount must be between 0 and 100." });
    }

    // Mandatory expiry / use-by deadline + minimum safe listing window
    const numExpiryHours = Number(expiryHours);
    if (expiryHours === undefined || expiryHours === "" || Number.isNaN(numExpiryHours) || numExpiryHours <= 0) {
      return res.status(400).json({
        message: "Use-by deadline (expiry hours) is required so expired food is never listed.",
      });
    }

    const cutoffMins =
      cutoffMinutesBeforeExpiry !== undefined && cutoffMinutesBeforeExpiry !== ""
        ? Number(cutoffMinutesBeforeExpiry)
        : safetySettings.defaultCutoffMinutes;
    if (Number.isNaN(cutoffMins) || cutoffMins < 0 || cutoffMins > 360) {
      return res.status(400).json({ message: "Safety cutoff must be between 0 and 360 minutes." });
    }

    const remainingMinutes = numExpiryHours * 60;
    const minRequired = Math.max(safetySettings.minRemainingMinutesToList, cutoffMins + 15);
    if (remainingMinutes < minRequired) {
      return res.status(400).json({
        message: `Food must have at least ${minRequired} minutes left before expiry (including the ${cutoffMins}-min safety cutoff).`,
      });
    }

    const checks = {
      preparedFresh: parseBool(preparedFresh),
      properlyStored: parseBool(properlyStored),
      sealedPackaging: parseBool(sealedPackaging),
      withinUseBy: parseBool(withinUseBy),
    };
    const allChecksConfirmed =
      checks.preparedFresh && checks.properlyStored && checks.sealedPackaging && checks.withinUseBy;

    if (safetySettings.requireFoodSafetyChecklist && !allChecksConfirmed) {
      return res.status(400).json({
        message: "Please confirm all 4 food-safety checks before listing surplus food.",
      });
    }

    const resolvedStorage = ALLOWED_STORAGE_TYPES.includes(storageType) ? storageType : "ambient";

    const shop = await Shop.findOne({ owner: req.userId });
    if (!shop) {
      return res.status(400).json({ message: "Please create your shop first." });
    }

    const uploadedFiles = [];
    if (req.file) uploadedFiles.push(req.file);
    if (req.files?.image) uploadedFiles.push(...req.files.image);
    if (req.files?.images) uploadedFiles.push(...req.files.images);

    if (uploadedFiles.length === 0) {
      return res.status(400).json({ message: "At least one food image is required." });
    }

    const uploadedUrls = [];
    for (const file of uploadedFiles.slice(0, 5)) {
      const url = await uploadOnCloudinary(file.path);
      if (url) uploadedUrls.push(url);
    }
    if (uploadedUrls.length === 0) {
      return res.status(500).json({ message: "Failed to upload food image(s)." });
    }
    const image = uploadedUrls[0];

    const now = new Date();
    const expiresAt = new Date(now.getTime() + numExpiryHours * 60 * 60 * 1000);
    const preparedAtDate = req.body.preparedAt ? new Date(req.body.preparedAt) : now;
    const validPreparedAt = Number.isNaN(preparedAtDate.getTime()) ? now : preparedAtDate;
    const pickupAvailable = req.body.pickupAvailable !== undefined ? parseBool(req.body.pickupAvailable) : true;
    const deliveryAvailable = req.body.deliveryAvailable !== undefined ? parseBool(req.body.deliveryAvailable) : true;

    const item = await Item.create({
      name: name.trim(),
      description: description?.trim() || "",
      category,
      foodType,
      price: numPrice,
      discount: numDiscount,
      stock: numStock,
      image,
      images: uploadedUrls,
      pickupAvailable,
      deliveryAvailable,
      shop: shop._id,
      expiresAt,
      preparedAt: validPreparedAt,
      storageType: resolvedStorage,
      storageInstructions: storageInstructions?.trim() || "",
      allergens: parseAllergens(allergens),
      cutoffMinutesBeforeExpiry: cutoffMins,
      isAvailable: true,
      safetyChecks: {
        ...checks,
        confirmedAt: allChecksConfirmed ? now : null,
        confirmedBy: allChecksConfirmed ? req.userId : null,
      },
      safetyStatus: allChecksConfirmed ? "verified" : "pending_review",
    });

    shop.items.push(item._id);
    await shop.save();

    await shop.populate({
      path: "items",
      options: { sort: { updatedAt: -1 } },
    });

    logActivity(req, {
      activityType: "Food",
      action: "Food Added (Safety Verified)",
      targetEntity: "Item",
      entityId: item._id,
      description: `Added "${item.name}" (Original ₹${numPrice}, Discount ${numDiscount}%, Stock: ${numStock}, Storage: ${resolvedStorage}, Cutoff: ${cutoffMins}m)`,
      status: "success",
    });

    return res.status(201).json(shop);
  } catch (error) {
    return res.status(500).json({ message: `add item error: ${error.message}` });
  }
};

export const editItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const {
      name,
      description,
      category,
      foodType,
      price,
      sellingPrice,
      discount,
      expiryHours,
      stock,
      storageType,
      storageInstructions,
      allergens,
      cutoffMinutesBeforeExpiry,
      isAvailable,
      preparedFresh,
      properlyStored,
      sealedPackaging,
      withinUseBy,
    } = req.body;

    const [originalItem, caller, shop, safetySettings] = await Promise.all([
      Item.findById(itemId),
      User.findById(req.userId).select("email role"),
      Shop.findOne({ owner: req.userId }),
      getSafetySettings(),
    ]);

    if (!originalItem) {
      return res.status(404).json({ message: "Item not found" });
    }

    const isOwner = shop && String(originalItem.shop) === String(shop._id);
    if (!isOwner && !isSuperAdminEmail(caller?.email)) {
      return res.status(403).json({ message: "You do not have permission to edit this item." });
    }

    const updateData = {};
    if (name?.trim()) updateData.name = name.trim();
    if (description !== undefined) updateData.description = String(description).trim();
    if (category) updateData.category = category;
    if (foodType) updateData.foodType = foodType;

    const basePrice = price !== undefined && price !== "" ? Number(price) : Number(originalItem.price);
    if (price !== undefined && price !== "") {
      if (Number.isNaN(basePrice) || basePrice <= 0) {
        return res.status(400).json({ message: "Original price must be greater than 0." });
      }
      updateData.price = basePrice;
    }

    if (sellingPrice !== undefined && sellingPrice !== "") {
      const numSelling = Number(sellingPrice);
      if (Number.isNaN(numSelling) || numSelling < 0 || numSelling > basePrice) {
        return res.status(400).json({ message: "ReBite selling price must be between ₹0 and the original price." });
      }
      updateData.discount = Number((((basePrice - numSelling) / basePrice) * 100).toFixed(2));
    } else if (discount !== undefined && discount !== "") {
      const numDiscount = Number(discount);
      if (Number.isNaN(numDiscount) || numDiscount < 0 || numDiscount > 100) {
        return res.status(400).json({ message: "Discount must be between 0 and 100." });
      }
      updateData.discount = numDiscount;
    }

    if (stock !== undefined && stock !== "") {
      const numStock = Number(stock);
      if (Number.isNaN(numStock) || numStock < 0) {
        return res.status(400).json({ message: "Invalid stock." });
      }
      updateData.stock = numStock;
    }

    if (storageType && ALLOWED_STORAGE_TYPES.includes(storageType)) {
      updateData.storageType = storageType;
    }
    if (storageInstructions !== undefined) {
      updateData.storageInstructions = String(storageInstructions).trim();
    }
    if (allergens !== undefined) {
      updateData.allergens = parseAllergens(allergens);
    }

    const effectiveCutoff =
      cutoffMinutesBeforeExpiry !== undefined && cutoffMinutesBeforeExpiry !== ""
        ? Number(cutoffMinutesBeforeExpiry)
        : Number(originalItem.cutoffMinutesBeforeExpiry ?? safetySettings.defaultCutoffMinutes);
    if (cutoffMinutesBeforeExpiry !== undefined && cutoffMinutesBeforeExpiry !== "") {
      if (Number.isNaN(effectiveCutoff) || effectiveCutoff < 0 || effectiveCutoff > 360) {
        return res.status(400).json({ message: "Safety cutoff must be between 0 and 360 minutes." });
      }
      updateData.cutoffMinutesBeforeExpiry = effectiveCutoff;
    }

    if (expiryHours !== undefined && expiryHours !== "") {
      const hours = Number(expiryHours);
      if (Number.isNaN(hours) || hours <= 0) {
        return res.status(400).json({ message: "Expiry hours must be greater than 0." });
      }
      const remainingMinutes = hours * 60;
      const minRequired = Math.max(safetySettings.minRemainingMinutesToList, effectiveCutoff + 15);
      if (remainingMinutes < minRequired) {
        return res.status(400).json({
          message: `Extended use-by deadline must have at least ${minRequired} minutes left (safety cutoff: ${effectiveCutoff}m).`,
        });
      }
      updateData.expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);
      // Re-activate item if it was only auto-delisted for cutoff and expiry was moved safely forward
      if (originalItem.safetyStatus === "auto_delisted") {
        updateData.autoListedOffAt = null;
        updateData.isAvailable = true;
        updateData.safetyStatus = "verified";
      }
    }

    if (isAvailable !== undefined && originalItem.safetyStatus !== "flagged") {
      updateData.isAvailable = parseBool(isAvailable);
    }

    if (
      preparedFresh !== undefined ||
      properlyStored !== undefined ||
      sealedPackaging !== undefined ||
      withinUseBy !== undefined
    ) {
      const checks = {
        preparedFresh: preparedFresh !== undefined ? parseBool(preparedFresh) : Boolean(originalItem.safetyChecks?.preparedFresh),
        properlyStored: properlyStored !== undefined ? parseBool(properlyStored) : Boolean(originalItem.safetyChecks?.properlyStored),
        sealedPackaging: sealedPackaging !== undefined ? parseBool(sealedPackaging) : Boolean(originalItem.safetyChecks?.sealedPackaging),
        withinUseBy: withinUseBy !== undefined ? parseBool(withinUseBy) : Boolean(originalItem.safetyChecks?.withinUseBy),
      };
      const allConfirmed =
        checks.preparedFresh && checks.properlyStored && checks.sealedPackaging && checks.withinUseBy;
      updateData.safetyChecks = {
        ...checks,
        confirmedAt: allConfirmed ? new Date() : originalItem.safetyChecks?.confirmedAt || null,
        confirmedBy: allConfirmed ? req.userId : originalItem.safetyChecks?.confirmedBy || null,
      };
      if (allConfirmed && originalItem.safetyStatus !== "flagged") {
        updateData.safetyStatus = "verified";
      }
    }

    if (req.file) {
      const image = await uploadOnCloudinary(req.file.path);
      if (!image) {
        return res.status(500).json({ message: "Failed to upload food image." });
      }
      updateData.image = image;
    }

    const isDiscountChanged =
      updateData.discount !== undefined &&
      Number(originalItem.discount || 0) !== Number(updateData.discount);

    const item = await Item.findByIdAndUpdate(itemId, updateData, { new: true });

    logActivity(req, {
      activityType: "Food",
      action: isDiscountChanged ? "Discount Changed" : "Food Updated",
      targetEntity: "Item",
      entityId: item._id,
      description: isDiscountChanged
        ? `Discount for "${item.name}" changed from ${originalItem.discount || 0}% to ${item.discount}%`
        : `Food item "${item.name}" updated`,
      status: "success",
    });

    const updatedShop = await Shop.findById(originalItem.shop).populate({
      path: "items",
      options: { sort: { updatedAt: -1 } },
    });

    return res.status(200).json(updatedShop);
  } catch (error) {
    return res.status(500).json({ message: `edit item error: ${error.message}` });
  }
};

export const getItemById = async (req, res) => {
  try {
    const item = await Item.findById(req.params.itemId);
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }
    return res.status(200).json(item);
  } catch (error) {
    return res.status(500).json({ message: `get item error: ${error.message}` });
  }
};

export const deleteItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const [item, caller, ownerShop] = await Promise.all([
      Item.findById(itemId),
      User.findById(req.userId).select("email role"),
      Shop.findOne({ owner: req.userId }),
    ]);

    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    const isOwner = ownerShop && String(item.shop) === String(ownerShop._id);
    if (!isOwner && !isSuperAdminEmail(caller?.email)) {
      return res.status(403).json({ message: "You do not have permission to delete this item." });
    }

    await Item.findByIdAndDelete(itemId);
    const shop = await Shop.findByIdAndUpdate(
      item.shop,
      { $pull: { items: item._id } },
      { new: true }
    ).populate({
      path: "items",
      options: { sort: { updatedAt: -1 } },
    });

    logActivity(req, {
      activityType: "Food",
      action: "Food Deleted",
      targetEntity: "Item",
      entityId: item._id,
      description: `Deleted food item "${item.name}" from inventory`,
      status: "success",
    });

    return res.status(200).json(shop);
  } catch (error) {
    return res.status(500).json({ message: `delete item error: ${error.message}` });
  }
};

export const getItemByCity = async (req, res) => {
  try {
    const city = req.params.city?.trim();
    if (!city) {
      return res.status(200).json([]);
    }

    const safeCity = escapeRegex(city);
    const [shops, safetySettings] = await Promise.all([
      Shop.find({
        city: { $regex: new RegExp(`^${safeCity}$`, "i") },
        status: "approved",
      }),
      getSafetySettings(),
    ]);

    if (!shops.length) {
      return res.status(200).json([]);
    }

    const sortByUrgency = (list) =>
      list.sort((a, b) => {
        if (a.stock <= 0 && b.stock > 0) return 1;
        if (b.stock <= 0 && a.stock > 0) return -1;
        const expA = a.expiresAt ? new Date(a.expiresAt).getTime() : Number.MAX_SAFE_INTEGER;
        const expB = b.expiresAt ? new Date(b.expiresAt).getTime() : Number.MAX_SAFE_INTEGER;
        return expA - expB;
      });

    const shopIds = shops.map((s) => s._id);
    const items = await Item.find({
      shop: { $in: shopIds },
      isAvailable: { $ne: false },
      safetyStatus: { $nin: ["flagged", "auto_delisted"] },
    }).populate("shop", "name image city address location prepTimeMinutes openingHours rating");

    // Automatically hide items past expiry or pre-expiry safety cutoff
    const safeList = applyDynamicPricing(items, safetySettings).filter(
      (it) => !it.isExpired && !it.isPastCutoff && !it.isSafetyBlocked
    );

    return res.status(200).json(sortByUrgency(safeList));
  } catch (error) {
    return res.status(500).json({ message: `get item by city error: ${error.message}` });
  }
};

export const getItemsByShop = async (req, res) => {
  try {
    const { shopId } = req.params;
    const [shop, safetySettings] = await Promise.all([
      Shop.findById(shopId).select("status"),
      getSafetySettings(),
    ]);
    if (!shop || shop.status !== "approved") {
      return res.status(200).json([]);
    }
    const items = await Item.find({
      shop: shopId,
      isAvailable: { $ne: false },
      safetyStatus: { $nin: ["flagged", "auto_delisted"] },
    }).populate("shop", "name image city address location prepTimeMinutes openingHours rating");

    const priced = applyDynamicPricing(items, safetySettings)
      .filter((it) => !it.isExpired && !it.isPastCutoff && !it.isSafetyBlocked)
      .sort((a, b) => {
        const expA = a.expiresAt ? new Date(a.expiresAt).getTime() : Number.MAX_SAFE_INTEGER;
        const expB = b.expiresAt ? new Date(b.expiresAt).getTime() : Number.MAX_SAFE_INTEGER;
        return expA - expB;
      });
    return res.status(200).json(priced);
  } catch (error) {
    return res.status(500).json({ message: `get item by shop error: ${error.message}` });
  }
};

export const searchItems = async (req, res) => {
  try {
    const query = req.query.query?.trim();
    const city = req.query.city?.trim();

    if (!query || !city) {
      return res.status(200).json([]);
    }

    const safeCity = escapeRegex(city);
    const safeQuery = escapeRegex(query);

    const [shops, safetySettings] = await Promise.all([
      Shop.find({
        city: { $regex: new RegExp(`^${safeCity}$`, "i") },
        status: "approved",
      }),
      getSafetySettings(),
    ]);

    if (!shops.length) {
      return res.status(200).json([]);
    }

    const shopIds = shops.map((s) => s._id);
    const matchingShopIds = shops
      .filter((s) => {
        const q = query.toLowerCase();
        return (
          (s.name || "").toLowerCase().includes(q) ||
          (Array.isArray(s.cuisineTypes) && s.cuisineTypes.some((c) => c.toLowerCase().includes(q)))
        );
      })
      .map((s) => s._id);

    const orClauses = [
      { name: { $regex: safeQuery, $options: "i" } },
      { category: { $regex: safeQuery, $options: "i" } },
      { description: { $regex: safeQuery, $options: "i" } },
    ];
    if (matchingShopIds.length > 0) {
      orClauses.push({ shop: { $in: matchingShopIds } });
    }

    const items = await Item.find({
      shop: { $in: shopIds },
      isAvailable: { $ne: false },
      safetyStatus: { $nin: ["flagged", "auto_delisted"] },
      $or: orClauses,
    }).populate("shop", "name image city address location prepTimeMinutes openingHours rating");

    const safeList = applyDynamicPricing(items, safetySettings).filter(
      (it) => !it.isExpired && !it.isPastCutoff && !it.isSafetyBlocked
    );

    return res.status(200).json(safeList);
  } catch (error) {
    return res.status(500).json({ message: `search item error: ${error.message}` });
  }
};

export const rating = async (req, res) => {
  try {
    const { itemId } = req.body;
    const numRating = Number(req.body.rating);

    if (!itemId || Number.isNaN(numRating)) {
      return res.status(400).json({ message: "itemId and valid rating are required" });
    }
    if (numRating < 1 || numRating > 5) {
      return res.status(400).json({ message: "rating must be between 1 and 5" });
    }

    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    const newCount = item.rating.count + 1;
    const newAverage = (item.rating.average * item.rating.count + numRating) / newCount;

    item.rating.count = newCount;
    item.rating.average = Number(newAverage.toFixed(2));
    await item.save();

    logActivity(req, {
      activityType: "Food",
      action: "Food Rated",
      targetEntity: "Item",
      entityId: item._id,
      description: `Customer rated "${item.name}" ${numRating}/5 stars`,
      status: "info",
    });

    return res.status(200).json({ rating: item.rating });
  } catch (error) {
    return res.status(500).json({ message: `rating error: ${error.message}` });
  }
};

export const quickSurplusUpload = async (req, res) => {
  try {
    const {
      items = [],
      expiryHours = 4,
      cutoffMinutesBeforeExpiry,
      storageType = "ambient",
      storageInstructions = "",
      pickupAvailable = true,
      deliveryAvailable = true,
      safetyConfirmed = false,
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Add at least one surplus item to publish." });
    }

    const [shop, safetySettings] = await Promise.all([
      Shop.findOne({ owner: req.userId }).populate("items"),
      getSafetySettings(),
    ]);
    if (!shop) {
      return res.status(400).json({ message: "Please create your shop first." });
    }

    if (safetySettings.requireFoodSafetyChecklist && !parseBool(safetyConfirmed)) {
      return res.status(400).json({
        message: "Please confirm the food-safety check before quick-publishing surplus batches.",
      });
    }

    const numExpiryHours = Number(expiryHours);
    const cutoffMins =
      cutoffMinutesBeforeExpiry !== undefined && cutoffMinutesBeforeExpiry !== ""
        ? Number(cutoffMinutesBeforeExpiry)
        : safetySettings.defaultCutoffMinutes;
    const minRequired = Math.max(safetySettings.minRemainingMinutesToList, cutoffMins + 15);
    if (Number.isNaN(numExpiryHours) || numExpiryHours * 60 < minRequired) {
      return res.status(400).json({
        message: `Use-by deadline must be at least ${minRequired} minutes left (includes ${cutoffMins}-min safety cutoff).`,
      });
    }

    const resolvedStorage = ALLOWED_STORAGE_TYPES.includes(storageType) ? storageType : "ambient";
    const now = new Date();
    const expiresAt = new Date(now.getTime() + numExpiryHours * 60 * 60 * 1000);

    const existingItems = shop.items || [];
    const createdDocs = [];

    for (const row of items.slice(0, 20)) {
      const name = String(row.name || "").trim();
      const stock = Number(row.stock);
      const originalPrice = Number(row.price);
      const sellingPrice = row.sellingPrice !== undefined && row.sellingPrice !== "" ? Number(row.sellingPrice) : null;
      if (!name || Number.isNaN(stock) || stock <= 0 || Number.isNaN(originalPrice) || originalPrice <= 0) {
        continue;
      }

      let discount = Number(row.discount) || 0;
      if (sellingPrice !== null && !Number.isNaN(sellingPrice) && sellingPrice >= 0 && sellingPrice <= originalPrice) {
        discount = Number((((originalPrice - sellingPrice) / originalPrice) * 100).toFixed(2));
      }
      discount = Math.min(100, Math.max(0, discount));

      // Reuse existing menu photo if similar item name exists, else shop image
      const matched = existingItems.find(
        (ex) => (ex.name || "").toLowerCase() === name.toLowerCase()
      );
      const imageUrl = matched?.image || shop.image;

      const doc = await Item.create({
        name,
        category: row.category || matched?.category || "Bakery",
        foodType: row.foodType === "non veg" ? "non veg" : "veg",
        price: originalPrice,
        discount,
        stock,
        image: imageUrl,
        images: [imageUrl],
        pickupAvailable: parseBool(pickupAvailable),
        deliveryAvailable: parseBool(deliveryAvailable),
        shop: shop._id,
        expiresAt,
        preparedAt: now,
        storageType: resolvedStorage,
        storageInstructions: String(storageInstructions || "").trim(),
        cutoffMinutesBeforeExpiry: cutoffMins,
        isAvailable: true,
        safetyChecks: {
          preparedFresh: true,
          properlyStored: true,
          sealedPackaging: true,
          withinUseBy: true,
          confirmedAt: now,
          confirmedBy: req.userId,
        },
        safetyStatus: "verified",
      });

      createdDocs.push(doc);
      shop.items.push(doc._id);
    }

    if (createdDocs.length === 0) {
      return res.status(400).json({ message: "No valid surplus items found (check name, price, and quantity)." });
    }

    await shop.save();
    await shop.populate({
      path: "items",
      options: { sort: { updatedAt: -1 } },
    });

    logActivity(req, {
      activityType: "Food",
      action: "Quick Surplus Batch Published",
      targetEntity: "Item",
      entityId: String(createdDocs.length),
      description: `Quick-published ${createdDocs.length} surplus item(s): ${createdDocs.map((d) => `${d.stock}× ${d.name}`).join(", ")}`,
      status: "success",
    });

    return res.status(201).json({
      count: createdDocs.length,
      shop,
    });
  } catch (error) {
    return res.status(500).json({ message: `Quick surplus upload error: ${error.message}` });
  }
};

export const updateDynamicDiscount = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { discount, dynamicDiscountEnabled, discountRules } = req.body;
    const numDiscount = Number(discount);
    if (Number.isNaN(numDiscount) || numDiscount < 0 || numDiscount > 90) {
      return res.status(400).json({ message: "Discount must be between 0 and 90%." });
    }

    const item = await Item.findById(itemId);
    if (!item) return res.status(404).json({ message: "Item not found." });

    const shop = await Shop.findOne({ _id: item.shop, owner: req.userId });
    if (!shop) {
      return res.status(403).json({ message: "Not authorized to update this item's discount." });
    }

    item.discount = numDiscount;
    if (dynamicDiscountEnabled !== undefined) {
      item.dynamicDiscountEnabled = Boolean(dynamicDiscountEnabled);
    }
    if (Array.isArray(discountRules)) {
      item.discountRules = discountRules.slice(0, 5);
    }
    await item.save();

    await shop.populate({
      path: "items",
      options: { sort: { updatedAt: -1 } },
    });

    logActivity(req, {
      activityType: "Food",
      action: "Dynamic Discount Updated",
      targetEntity: "Item",
      entityId: item._id,
      description: `Set ${numDiscount}% discount on "${item.name}" (${item.stock} units left)`,
      status: "info",
    });

    return res.status(200).json({ item, shop });
  } catch (error) {
    return res.status(500).json({ message: `Dynamic discount error: ${error.message}` });
  }
};
