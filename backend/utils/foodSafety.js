import Item from "../models/item.model.js";
import PlatformSettings from "../models/settings.model.js";
import ActivityLog from "../models/activityLog.model.js";
import { createNotification } from "./notify.js";

export const ALLOWED_STORAGE_TYPES = ["ambient", "refrigerated", "frozen", "hot_held"];

export const ALLOWED_ALLERGENS = [
  "Gluten",
  "Dairy",
  "Nuts",
  "Eggs",
  "Soy",
  "Shellfish",
];

export const STORAGE_META = {
  ambient: { label: "Room Temp", temp: "Cool & dry place" },
  refrigerated: { label: "Refrigerated", temp: "Keep chilled (0–5°C)" },
  frozen: { label: "Frozen", temp: "Keep frozen (≤ -18°C)" },
  hot_held: { label: "Hot-Held", temp: "Serve warm (≥ 60°C)" },
};

export const getSafetySettings = async () => {
  try {
    const settings = await PlatformSettings.findOne({ key: "platform" })
      .select("defaultCutoffMinutes requireFoodSafetyChecklist minRemainingMinutesToList autoExpiryDiscountThreshold autoExpiryDiscountPercent")
      .lean();
    return {
      defaultCutoffMinutes: settings?.defaultCutoffMinutes ?? 30,
      requireFoodSafetyChecklist: settings?.requireFoodSafetyChecklist ?? true,
      minRemainingMinutesToList: settings?.minRemainingMinutesToList ?? 45,
      autoExpiryDiscountThreshold: settings?.autoExpiryDiscountThreshold ?? 0.2,
      autoExpiryDiscountPercent: settings?.autoExpiryDiscountPercent ?? 20,
    };
  } catch {
    return {
      defaultCutoffMinutes: 30,
      requireFoodSafetyChecklist: true,
      minRemainingMinutesToList: 45,
      autoExpiryDiscountThreshold: 0.2,
      autoExpiryDiscountPercent: 20,
    };
  }
};

export const evaluateFoodSafety = (item, options = {}) => {
  const nowMs = options.nowMs ?? Date.now();
  const globalCutoff = Number(options.defaultCutoffMinutes ?? 30);
  const autoDiscountThreshold = Number(options.autoExpiryDiscountThreshold ?? 0.2);
  const autoDiscountPercent = Number(options.autoExpiryDiscountPercent ?? 20);

  const rawCutoff =
    item.cutoffMinutesBeforeExpiry !== undefined && item.cutoffMinutesBeforeExpiry !== null
      ? Number(item.cutoffMinutesBeforeExpiry)
      : globalCutoff;
  const cutoffMinutes = Number.isFinite(rawCutoff) && rawCutoff >= 0 ? rawCutoff : globalCutoff;

  let isExpired = false;
  let isPastCutoff = false;
  let listingCutoffAt = null;
  let discount = Number(item.discount) || 0;

  if (item.expiresAt) {
    const expiresAtMs = new Date(item.expiresAt).getTime();
    const cutoffAtMs = expiresAtMs - cutoffMinutes * 60 * 1000;
    listingCutoffAt = new Date(cutoffAtMs);

    const baseTimeMs = new Date(item.preparedAt || item.createdAt || item.updatedAt || nowMs).getTime();
    const totalTime = expiresAtMs - baseTimeMs;
    const remaining = expiresAtMs - nowMs;

    if (remaining <= 0) {
      isExpired = true;
      isPastCutoff = true;
    } else if (nowMs >= cutoffAtMs) {
      isPastCutoff = true;
    } else if (totalTime > 0 && remaining / totalTime <= autoDiscountThreshold) {
      discount = Math.max(discount, autoDiscountPercent);
    }
  }

  const safetyStatus = item.safetyStatus || "verified";
  const isSafetyBlocked =
    safetyStatus === "flagged" ||
    safetyStatus === "auto_delisted" ||
    item.isAvailable === false;

  let safetyState = "safe";
  if (isExpired) safetyState = "expired";
  else if (safetyStatus === "flagged") safetyState = "flagged";
  else if (isPastCutoff || safetyStatus === "auto_delisted") safetyState = "cutoff_reached";
  else if (item.isAvailable === false) safetyState = "paused";

  const canOrder = !isExpired && !isPastCutoff && !isSafetyBlocked && Number(item.stock) > 0;

  discount = Math.min(100, Math.max(0, discount));
  const basePrice = Number(item.price) || 0;
  const finalPrice = Number((basePrice - (basePrice * discount) / 100).toFixed(2));

  return {
    isExpired,
    isPastCutoff,
    isSafetyBlocked,
    canOrder,
    safetyState,
    safetyStatus,
    cutoffMinutes,
    listingCutoffAt,
    discount,
    finalPrice,
  };
};

export const parseBool = (val) => {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") return val.toLowerCase() === "true" || val === "1" || val.toLowerCase() === "on";
  return Boolean(val);
};

export const parseAllergens = (raw) => {
  if (!raw) return [];
  let list = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      list = Array.isArray(parsed) ? parsed : raw.split(",");
    } catch {
      list = raw.split(",");
    }
  }
  const allowedSet = new Set(ALLOWED_ALLERGENS);
  return [...new Set(list.map((a) => String(a).trim()).filter((a) => allowedSet.has(a)))];
};

/**
 * Automatically marks surplus listings unavailable once they hit their
 * pre-expiry safety cutoff (or actual expiry deadline).
 */
export const autoDelistExpiredAndCutoffItems = async () => {
  try {
    const { defaultCutoffMinutes } = await getSafetySettings();
    const now = new Date();
    const nowMs = now.getTime();

    const activeItems = await Item.find({
      isAvailable: true,
      expiresAt: { $ne: null },
    })
      .select("_id name shop stock expiresAt cutoffMinutesBeforeExpiry safetyStatus isAvailable deadlineReminderSentAt")
      .populate("shop", "owner name")
      .lean();

    const idsToDelist = [];
    const idsToRemind = [];
    for (const item of activeItems) {
      const cutoff =
        item.cutoffMinutesBeforeExpiry !== undefined && item.cutoffMinutesBeforeExpiry !== null
          ? Number(item.cutoffMinutesBeforeExpiry)
          : defaultCutoffMinutes;
      const cutoffMs = new Date(item.expiresAt).getTime() - Math.max(0, cutoff) * 60 * 1000;
      const minsUntilCutoff = Math.floor((cutoffMs - nowMs) / 60000);
      if (nowMs >= cutoffMs) {
        idsToDelist.push(item._id);
      } else if (minsUntilCutoff > 0 && minsUntilCutoff <= 60 && !item.deadlineReminderSentAt && item.shop?.owner) {
        idsToRemind.push(item._id);
        createNotification({
          userId: item.shop.owner,
          title: "Listing Deadline Approaching",
          message: `"${item.name}" (${item.stock} left) hits its safety cutoff in ${minsUntilCutoff} min. Boost discount or donate to an NGO!`,
          type: "safety",
          link: "/owner",
        });
      }
    }

    if (idsToRemind.length > 0) {
      await Item.updateMany(
        { _id: { $in: idsToRemind } },
        { $set: { deadlineReminderSentAt: now } }
      );
    }

    if (idsToDelist.length > 0) {
      await Item.updateMany(
        { _id: { $in: idsToDelist } },
        {
          $set: {
            isAvailable: false,
            safetyStatus: "auto_delisted",
            autoListedOffAt: now,
          },
        }
      );

      await ActivityLog.create({
        activityType: "System",
        action: "Auto-Delisted Past Cutoff",
        userName: "ReBite Safety Engine",
        userRole: "system",
        targetEntity: "Item",
        entityId: String(idsToDelist.length),
        description: `Automatically delisted ${idsToDelist.length} surplus item(s) that reached their safety cutoff/expiry deadline`,
        status: "warning",
      });
    }

    return idsToDelist.length;
  } catch (error) {
    console.error("[foodSafety] Auto-delist sweep error:", error.message);
    return 0;
  }
};
