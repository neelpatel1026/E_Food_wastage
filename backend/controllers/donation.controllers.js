import Donation from "../models/donation.model.js";
import Ngo from "../models/ngo.model.js";
import Shop from "../models/shop.model.js";
import { logActivity } from "../utils/activityLogger.js";
import { createNotification } from "../utils/notify.js";
import { escapeRegex } from "../utils/superAdmin.js";

/* ================= NGOs ================= */

export const getVerifiedNgos = async (req, res) => {
  try {
    const filter = { status: "verified" };
    if (req.query.city?.trim()) {
      filter.city = { $regex: new RegExp(`^${escapeRegex(req.query.city.trim())}$`, "i") };
    }
    const ngos = await Ngo.find(filter).sort({ name: 1 }).lean();
    return res.status(200).json(ngos);
  } catch (error) {
    return res.status(500).json({ message: `getVerifiedNgos error: ${error.message}` });
  }
};

export const applyNgo = async (req, res) => {
  try {
    const { name, registrationNumber, contactName, phone, email, city, address } = req.body;
    if (!name?.trim() || !registrationNumber?.trim() || !contactName?.trim() || !phone?.trim() || !city?.trim() || !address?.trim()) {
      return res.status(400).json({ message: "All NGO details are required." });
    }
    const ngo = await Ngo.create({
      name: name.trim(),
      registrationNumber: registrationNumber.trim(),
      contactName: contactName.trim(),
      phone: phone.trim(),
      email: email?.trim() || "",
      city: city.trim(),
      address: address.trim(),
      status: "pending",
      registeredBy: req.userId,
    });
    logActivity(req, {
      activityType: "Admin",
      action: "NGO Registration Submitted",
      targetEntity: "Ngo",
      entityId: ngo._id,
      description: `NGO "${ngo.name}" applied for verification in ${ngo.city}`,
      status: "info",
    });
    return res.status(201).json(ngo);
  } catch (error) {
    return res.status(500).json({ message: `applyNgo error: ${error.message}` });
  }
};

export const getAdminNgos = async (req, res) => {
  try {
    const ngos = await Ngo.find().sort({ createdAt: -1 }).lean();
    return res.status(200).json(ngos);
  } catch (error) {
    return res.status(500).json({ message: `getAdminNgos error: ${error.message}` });
  }
};

export const updateAdminNgoStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!["verified", "rejected", "pending"].includes(status)) {
      return res.status(400).json({ message: "Invalid NGO status." });
    }
    const ngo = await Ngo.findByIdAndUpdate(
      req.params.id,
      {
        status,
        verifiedBy: status === "verified" ? req.userId : null,
        verifiedAt: status === "verified" ? new Date() : null,
      },
      { new: true }
    );
    if (!ngo) return res.status(404).json({ message: "NGO not found." });

    logActivity(req, {
      activityType: "Admin",
      action: `NGO ${status}`,
      targetEntity: "Ngo",
      entityId: ngo._id,
      description: `NGO "${ngo.name}" marked as ${status}`,
      status: status === "verified" ? "success" : "warning",
    });
    return res.status(200).json(ngo);
  } catch (error) {
    return res.status(500).json({ message: `updateAdminNgoStatus error: ${error.message}` });
  }
};

/* ================= DONATIONS ================= */

export const createDonation = async (req, res) => {
  try {
    const {
      shopId,
      itemName,
      category = "Meals",
      quantity,
      estimatedWeightKg,
      foodType = "veg",
      storageType = "ambient",
      expiryHours,
      safetyConfirmed,
      notes = "",
    } = req.body;

    if (!itemName?.trim() || !quantity || Number(quantity) < 1 || !expiryHours || Number(expiryHours) <= 0) {
      return res.status(400).json({ message: "Item name, valid quantity, and remaining safe hours are required." });
    }
    if (safetyConfirmed !== true && safetyConfirmed !== "true") {
      return res.status(400).json({
        message: "Please confirm the food is fresh, sealed, properly stored, and within its safe use-by window.",
      });
    }

    const shopFilter = shopId ? { _id: shopId, owner: req.userId } : { owner: req.userId };
    const shop = await Shop.findOne(shopFilter);
    if (!shop) {
      return res.status(404).json({ message: "Restaurant shop not found." });
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + Number(expiryHours) * 3600000);
    const pickupWindowEnd = new Date(Math.max(now.getTime() + 30 * 60000, expiresAt.getTime() - 30 * 60000));
    const qty = Math.round(Number(quantity));
    const weight = Number(estimatedWeightKg) > 0 ? Number(estimatedWeightKg) : Number((qty * 0.4).toFixed(1));

    const donation = await Donation.create({
      shop: shop._id,
      owner: req.userId,
      itemName: itemName.trim(),
      category,
      quantity: qty,
      estimatedWeightKg: weight,
      foodType: foodType === "non veg" ? "non veg" : "veg",
      storageType,
      preparedAt: now,
      expiresAt,
      pickupWindowEnd,
      pickupAddress: `${shop.address}, ${shop.city}`,
      city: shop.city,
      safetyConfirmed: true,
      notes: String(notes || "").trim(),
      status: "available",
    });

    logActivity(req, {
      activityType: "Food",
      action: "Surplus Food Listed for Donation",
      targetEntity: "Donation",
      entityId: donation._id,
      description: `${shop.name} listed ${qty}x "${donation.itemName}" (~${weight} kg) for NGO donation`,
      status: "success",
    });

    await donation.populate("shop", "name city");
    return res.status(201).json(donation);
  } catch (error) {
    return res.status(500).json({ message: `createDonation error: ${error.message}` });
  }
};

export const getMyDonations = async (req, res) => {
  try {
    const donations = await Donation.find({ owner: req.userId })
      .populate("shop", "name branchLabel city")
      .populate("claimedByNgo", "name phone city")
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json(donations);
  } catch (error) {
    return res.status(500).json({ message: `getMyDonations error: ${error.message}` });
  }
};

export const getAdminDonations = async (req, res) => {
  try {
    const donations = await Donation.find()
      .populate("shop", "name city")
      .populate("owner", "fullName email")
      .populate("claimedByNgo", "name phone city")
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json(donations);
  } catch (error) {
    return res.status(500).json({ message: `getAdminDonations error: ${error.message}` });
  }
};

export const updateDonationStatus = async (req, res) => {
  try {
    const { status, ngoId } = req.body;
    const donation = await Donation.findById(req.params.id);
    if (!donation) return res.status(404).json({ message: "Donation not found." });

    const isOwner = String(donation.owner) === String(req.userId);
    if (!isOwner && req.userRole !== "superAdmin") {
      return res.status(403).json({ message: "Not authorized to update this donation." });
    }

    if (status === "claimed") {
      if (ngoId) {
        const ngo = await Ngo.findOne({ _id: ngoId, status: "verified" });
        if (!ngo) return res.status(400).json({ message: "Selected NGO must be verified." });
        donation.claimedByNgo = ngo._id;
      }
      donation.status = "claimed";
      donation.claimedAt = new Date();
    } else if (status === "picked_up") {
      donation.status = "picked_up";
      donation.pickedUpAt = new Date();
      createNotification({
        userId: donation.owner,
        title: "Donation Picked Up!",
        message: `Thank you! ${donation.quantity}x ${donation.itemName} (~${donation.estimatedWeightKg} kg) rescued by partner NGO.`,
        type: "system",
        link: "/owner",
        io: req.app.get("io"),
      });
    } else if (status === "cancelled") {
      donation.status = "cancelled";
    } else {
      return res.status(400).json({ message: "Invalid donation status." });
    }

    await donation.save();
    await donation.populate("claimedByNgo", "name phone city");
    await donation.populate("shop", "name city");
    return res.status(200).json(donation);
  } catch (error) {
    return res.status(500).json({ message: `updateDonationStatus error: ${error.message}` });
  }
};
