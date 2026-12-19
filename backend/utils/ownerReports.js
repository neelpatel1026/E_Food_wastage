import { calculateOrderAccounting } from "./accounting.js";

const PERIOD_DAYS = {
  daily: 1,
  weekly: 7,
  monthly: 30,
};

export const generateOwnerSalesReport = ({ shop, orders = [], period = "weekly" }) => {
  const safePeriod = PERIOD_DAYS[period] ? period : "weekly";
  const days = PERIOD_DAYS[safePeriod];
  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const commRate = shop?.subscription?.commissionRate ?? 10;

  let grossFood = 0;
  let totalCommission = 0;
  let totalCommissionGst = 0;
  let totalOwnerPayout = 0;
  let totalRefunds = 0;
  let ordersCount = 0;
  let unitsSold = 0;
  const topItemsMap = {};

  const rows = [];

  for (const order of orders) {
    if (new Date(order.createdAt) < startDate) continue;
    const so = (order.shopOrders || []).find((s) => String(s.shop) === String(shop._id));
    if (!so) continue;

    ordersCount += 1;
    const qty = (so.shopOrderItems || []).reduce((sum, it) => sum + Number(it.quantity || 0), 0);
    const isCancelled = so.status === "cancelled" || so.status === "rejected";

    const acct = calculateOrderAccounting({
      originalFoodTotal: (so.shopOrderItems || []).reduce(
        (sum, it) => sum + Number(it.originalPrice || it.price || 0) * Number(it.quantity || 0),
        0
      ),
      foodSubtotal: isCancelled ? 0 : Number(so.subtotal || 0),
      deliveryFee: 0,
      commissionRate: so.commissionRate ?? commRate,
      refundAmount: isCancelled && order.paymentStatus === "Refunded" ? Number(so.subtotal || 0) : 0,
    });

    if (isCancelled) {
      totalRefunds += acct.refundAmount;
    } else {
      grossFood += acct.foodSubtotal;
      totalCommission += acct.commissionAmount;
      totalCommissionGst += acct.commissionGst;
      totalOwnerPayout += acct.ownerPayout;
      unitsSold += qty;

      for (const line of so.shopOrderItems || []) {
        const key = line.name || "Item";
        if (!topItemsMap[key]) topItemsMap[key] = { name: key, quantity: 0, revenue: 0 };
        topItemsMap[key].quantity += Number(line.quantity || 0);
        topItemsMap[key].revenue = Number(
          (topItemsMap[key].revenue + Number(line.price || 0) * Number(line.quantity || 0)).toFixed(2)
        );
      }
    }

    rows.push({
      orderNumber: order.orderNumber || String(order._id).slice(-6).toUpperCase(),
      date: new Date(order.createdAt).toISOString().slice(0, 10),
      status: so.status,
      units: qty,
      grossAmount: acct.foodSubtotal,
      commissionRate: acct.commissionRate,
      commissionAmount: acct.commissionAmount,
      commissionGst: acct.commissionGst,
      ownerPayout: acct.ownerPayout,
      refundAmount: acct.refundAmount,
    });
  }

  const topItems = Object.values(topItemsMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const estWasteSavedKg = Number((unitsSold * 0.4).toFixed(1));
  const estCo2SavedKg = Number((estWasteSavedKg * 2.5).toFixed(1));

  return {
    period: safePeriod,
    shopName: shop.name,
    branchLabel: shop.branchLabel || "Main Branch",
    plan: shop.subscription?.plan || "starter",
    commissionRate: commRate,
    autoReportFrequency: shop.autoReportFrequency || "weekly",
    rangeStart: startDate.toISOString(),
    rangeEnd: new Date().toISOString(),
    summary: {
      ordersCount,
      unitsSold,
      grossFood: Number(grossFood.toFixed(2)),
      totalCommission: Number(totalCommission.toFixed(2)),
      totalCommissionGst: Number(totalCommissionGst.toFixed(2)),
      totalOwnerPayout: Number(totalOwnerPayout.toFixed(2)),
      totalRefunds: Number(totalRefunds.toFixed(2)),
      estWasteSavedKg,
      estCo2SavedKg,
    },
    topItems,
    rows,
  };
};
