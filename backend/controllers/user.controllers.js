import User from "../models/user.model.js";
import { isSuperAdminEmail, sanitizeUser } from "../utils/superAdmin.js";
import { logActivity } from "../utils/activityLogger.js";

export const getCurrentUser = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(400).json({ message: "userId is not found" });
    }
    const user = await User.findById(userId);
    if (!user) {
      return res.status(400).json({ message: "user is not found" });
    }

    if (isSuperAdminEmail(user.email) && (user.role !== "superAdmin" || user.status !== "active")) {
      user.role = "superAdmin";
      user.status = "active";
      await user.save();
    }

    return res.status(200).json(sanitizeUser(user));
  } catch (error) {
    return res.status(500).json({ message: `get current user error ${error}` });
  }
};

export const updateUserLocation = async (req, res) => {
  try {
    const { lat, lon } = req.body;
    const user = await User.findByIdAndUpdate(
      req.userId,
      {
        location: {
          type: "Point",
          coordinates: [lon, lat],
        },
      },
      { new: true }
    );
    if (!user) {
      return res.status(400).json({ message: "user is not found" });
    }

    return res.status(200).json({ message: "location updated" });
  } catch (error) {
    return res.status(500).json({ message: `update location user error ${error}` });
  }
};

export const updateUserProfile = async (req, res) => {
  try {
    const { fullName, mobile } = req.body;
    if (!fullName?.trim() || fullName.trim().length < 2) {
      return res.status(400).json({ message: "Full name must be at least 2 characters." });
    }
    if (!mobile?.trim() || mobile.trim().length < 10) {
      return res.status(400).json({ message: "Please provide a valid mobile number (min 10 digits)." });
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      { $set: { fullName: fullName.trim(), mobile: mobile.trim() } },
      { new: true, runValidators: true }
    );
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    logActivity(req, {
      activityType: "Users",
      action: "Profile Updated",
      targetEntity: "User",
      entityId: user._id,
      description: `${user.fullName} updated profile details`,
      status: "info",
    });

    return res.status(200).json(sanitizeUser(user));
  } catch (error) {
    return res.status(500).json({ message: `Update profile error: ${error.message}` });
  }
};

export const addSavedAddress = async (req, res) => {
  try {
    const { label = "Home", addressLine, landmark = "", city = "", pincode = "", isDefault = false } = req.body;
    if (!addressLine?.trim()) {
      return res.status(400).json({ message: "Delivery address line is required." });
    }

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const validLabels = ["Home", "Work", "Other"];
    const resolvedLabel = validLabels.includes(label) ? label : "Home";

    if (isDefault || user.savedAddresses.length === 0) {
      user.savedAddresses.forEach((a) => {
        a.isDefault = false;
      });
    }

    user.savedAddresses.push({
      label: resolvedLabel,
      addressLine: addressLine.trim(),
      landmark: landmark.trim(),
      city: city.trim(),
      pincode: pincode.trim(),
      isDefault: Boolean(isDefault) || user.savedAddresses.length === 0,
    });

    await user.save();
    return res.status(201).json(sanitizeUser(user));
  } catch (error) {
    return res.status(500).json({ message: `Add address error: ${error.message}` });
  }
};

export const deleteSavedAddress = async (req, res) => {
  try {
    const { addressId } = req.params;
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    user.savedAddresses = user.savedAddresses.filter((a) => String(a._id) !== String(addressId));
    if (user.savedAddresses.length > 0 && !user.savedAddresses.some((a) => a.isDefault)) {
      user.savedAddresses[0].isDefault = true;
    }

    await user.save();
    return res.status(200).json(sanitizeUser(user));
  } catch (error) {
    return res.status(500).json({ message: `Delete address error: ${error.message}` });
  }
};

export const toggleFavoriteShop = async (req, res) => {
  try {
    const { shopId } = req.params;
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const exists = (user.favoriteShops || []).some((id) => String(id) === String(shopId));
    if (exists) {
      user.favoriteShops = user.favoriteShops.filter((id) => String(id) !== String(shopId));
    } else {
      user.favoriteShops = [...(user.favoriteShops || []), shopId];
    }
    await user.save();

    return res.status(200).json({
      isFavorite: !exists,
      favoriteShops: user.favoriteShops,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ message: `Favorite toggle error: ${error.message}` });
  }
};

export const updateDeliveryProfile = async (req, res) => {
  try {
    const { vehicleType, vehicleNumber, licenseNumber, idProofNumber } = req.body;
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    if (user.role !== "deliveryBoy") {
      return res.status(403).json({ message: "Only delivery partners can update vehicle/document details." });
    }

    const allowedVehicles = ["bike", "scooter", "bicycle", "ev"];
    user.deliveryProfile = {
      ...(user.deliveryProfile?.toObject?.() || user.deliveryProfile || {}),
      vehicleType: allowedVehicles.includes(vehicleType) ? vehicleType : "bike",
      vehicleNumber: String(vehicleNumber || "").trim().toUpperCase(),
      licenseNumber: String(licenseNumber || "").trim().toUpperCase(),
      idProofNumber: String(idProofNumber || "").trim().toUpperCase(),
      // Reset document status to pending review whenever documents are updated
      documentStatus: "pending",
    };
    await user.save();

    logActivity(req, {
      activityType: "Delivery",
      action: "Documents Submitted",
      targetEntity: "User",
      entityId: user._id,
      description: `${user.fullName} submitted delivery verification documents (${user.deliveryProfile.vehicleType})`,
      status: "info",
    });

    return res.status(200).json(sanitizeUser(user));
  } catch (error) {
    return res.status(500).json({ message: `Delivery profile update error: ${error.message}` });
  }
};

export const toggleOnlineStatus = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    const nextOnline = typeof req.body?.isOnline === "boolean" ? req.body.isOnline : !user.isOnline;
    user.isOnline = nextOnline;
    await user.save();

    return res.status(200).json({
      isOnline: user.isOnline,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ message: `Toggle online error: ${error.message}` });
  }
};
