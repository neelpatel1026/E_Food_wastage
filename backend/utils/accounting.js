/**
 * ReBite Payment, Commission & GST Accounting Engine
 * Clearly separates food subtotal, discounts, platform commission,
 * owner payout, delivery fees, GST on services, and refunds.
 */

export const GST_RATE_ON_SERVICE = 0.18; // 18% GST on platform commission & delivery service fees
export const FEATURED_PROMO_FEE_MONTHLY = 499;

export const SUBSCRIPTION_PLANS = {
  starter: {
    id: "starter",
    name: "Starter",
    priceMonthly: 0,
    commissionRate: 10,
    maxBranches: 1,
    featuredIncluded: false,
    badge: "Free Forever",
    features: [
      "Up to 1 restaurant branch",
      "10% commission per completed order",
      "Smart food countdown & auto-cutoff",
      "Quick surplus upload & NGO donations",
    ],
  },
  growth: {
    id: "growth",
    name: "Growth",
    priceMonthly: 999,
    commissionRate: 8,
    maxBranches: 3,
    featuredIncluded: false,
    badge: "Most Popular",
    features: [
      "Up to 3 restaurant branches",
      "Reduced 8% commission per order",
      "AI-based food waste predictions",
      "Automated weekly sales & GST reports",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro Enterprise",
    priceMonthly: 2499,
    commissionRate: 5,
    maxBranches: 10,
    featuredIncluded: true,
    badge: "Best Value",
    features: [
      "Up to 10 branches under one owner",
      "Lowest 5% commission per order",
      "Featured restaurant placement included",
      "Daily auto-reports & priority support",
    ],
  },
};

const round2 = (n) => Number((Number(n) || 0).toFixed(2));

/**
 * Example:
 * Original ₹100, Discounted ₹50, Commission 10%
 * -> commissionAmount: ₹5, ownerPayout: ₹45
 * -> commissionGst (18% of ₹5): ₹0.90 (clearly separated from food)
 */
export const calculateOrderAccounting = ({
  originalFoodTotal = 0,
  foodSubtotal = 0,
  deliveryFee = 0,
  commissionRate = 10,
  refundAmount = 0,
}) => {
  const safeOriginal = Math.max(0, round2(originalFoodTotal));
  const safeFood = Math.max(0, round2(foodSubtotal));
  const safeDelivery = Math.max(0, round2(deliveryFee));
  const safeRate = Math.min(50, Math.max(0, Number(commissionRate ?? 10)));
  const safeRefund = Math.max(0, round2(refundAmount));

  const discountSavings = round2(Math.max(0, safeOriginal - safeFood));
  const commissionAmount = round2((safeFood * safeRate) / 100);
  const ownerPayout = round2(Math.max(0, safeFood - commissionAmount));

  // GST calculated strictly on ReBite service fees (commission + delivery), kept separate
  const commissionGst = round2(commissionAmount * GST_RATE_ON_SERVICE);
  const deliveryGst = round2(safeDelivery * GST_RATE_ON_SERVICE);

  const netPlatformRevenue = round2(commissionAmount + safeDelivery - safeRefund);

  return {
    originalFoodTotal: safeOriginal,
    foodSubtotal: safeFood,
    discountSavings,
    deliveryFee: safeDelivery,
    commissionRate: safeRate,
    commissionAmount,
    commissionGst,
    deliveryGst,
    ownerPayout,
    refundAmount: safeRefund,
    netPlatformRevenue,
    settlementStatus: safeRefund > 0 ? "refunded" : "pending",
  };
};
