import Coupon from "../models/coupon.model.js";

const ensureDefaultCoupons = async () => {
  const count = await Coupon.countDocuments();
  if (count === 0) {
    await Coupon.insertMany([
      {
        code: "REBITE20",
        description: "20% off your surplus rescue order (up to ₹80)",
        discountType: "percent",
        discountValue: 20,
        minOrderAmount: 99,
        maxDiscount: 80,
        isActive: true,
      },
      {
        code: "SAVE50",
        description: "Flat ₹50 off on orders above ₹199",
        discountType: "flat",
        discountValue: 50,
        minOrderAmount: 199,
        maxDiscount: 50,
        isActive: true,
      },
    ]);
  }
};

export const calculateCouponDiscount = async (codeRaw, subtotal) => {
  const code = String(codeRaw || "").trim().toUpperCase();
  if (!code) return { valid: false, discount: 0, message: "Enter a coupon code." };

  await ensureDefaultCoupons();
  const coupon = await Coupon.findOne({ code, isActive: true });
  if (!coupon) {
    return { valid: false, discount: 0, message: "Invalid or inactive coupon code." };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now()) {
    return { valid: false, discount: 0, message: "This coupon has expired." };
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discount: 0, message: "Coupon usage limit reached." };
  }
  if (subtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      discount: 0,
      message: `Minimum order of ₹${coupon.minOrderAmount} required for ${coupon.code}.`,
    };
  }

  let discount = 0;
  if (coupon.discountType === "percent") {
    discount = (subtotal * coupon.discountValue) / 100;
    if (coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  } else {
    discount = coupon.discountValue;
  }
  discount = Number(Math.min(discount, subtotal).toFixed(2));

  return {
    valid: true,
    coupon,
    code: coupon.code,
    discount,
    message: `Applied ${coupon.code} — you save ₹${discount}!`,
  };
};

export const getAvailableCoupons = async (req, res) => {
  try {
    await ensureDefaultCoupons();
    const now = new Date();
    const coupons = await Coupon.find({
      isActive: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    })
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json(coupons);
  } catch (error) {
    return res.status(500).json({ message: `Failed to fetch coupons: ${error.message}` });
  }
};

export const applyCoupon = async (req, res) => {
  try {
    const { code, subtotal } = req.body;
    const numSubtotal = Number(subtotal) || 0;
    if (numSubtotal <= 0) {
      return res.status(400).json({ message: "Cart subtotal must be greater than ₹0." });
    }
    const result = await calculateCouponDiscount(code, numSubtotal);
    if (!result.valid) {
      return res.status(400).json({ message: result.message });
    }
    return res.status(200).json({
      code: result.code,
      discount: result.discount,
      message: result.message,
    });
  } catch (error) {
    return res.status(500).json({ message: `Failed to apply coupon: ${error.message}` });
  }
};
