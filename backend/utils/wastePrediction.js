/**
 * Deterministic Statistical AI Food Waste Prediction Engine
 * Analyses historical sales, weekday demand multipliers, item sell-through rate,
 * remaining stock, and hours remaining before the safety cutoff.
 */

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const buildWastePredictions = ({ items = [], orders = [], nowMs = Date.now() }) => {
  const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
  const itemSalesMap = {};
  const itemWeekdayMap = {};

  for (const order of orders) {
    const dayIdx = new Date(order.createdAt).getDay();
    for (const so of order.shopOrders || []) {
      if (so.status === "cancelled" || so.status === "rejected") continue;
      for (const line of so.shopOrderItems || []) {
        const key = String(line.item);
        const qty = Number(line.quantity || 0);
        weekdayTotals[dayIdx] += qty;
        itemSalesMap[key] = (itemSalesMap[key] || 0) + qty;
        if (!itemWeekdayMap[key]) itemWeekdayMap[key] = [0, 0, 0, 0, 0, 0, 0];
        itemWeekdayMap[key][dayIdx] += qty;
      }
    }
  }

  const avgWeekdayTotal =
    weekdayTotals.reduce((a, b) => a + b, 0) / Math.max(1, weekdayTotals.filter((v) => v > 0).length || 7);
  const todayIdx = new Date(nowMs).getDay();
  const todayDemandFactor =
    avgWeekdayTotal > 0 ? Math.min(1.6, Math.max(0.5, weekdayTotals[todayIdx] / avgWeekdayTotal)) : 0.9;

  const predictions = items
    .filter((it) => it.isAvailable !== false && Number(it.stock) > 0)
    .map((it) => {
      const id = String(it._id);
      const stock = Number(it.stock || 0);
      const soldCount = Math.max(Number(it.soldCount || 0), itemSalesMap[id] || 0);
      const totalProduced = Math.max(1, stock + soldCount);
      const historicalSellThrough = soldCount / totalProduced;

      const cutoffMins = Number(it.cutoffMinutesBeforeExpiry ?? 30);
      const expMs = it.expiresAt ? new Date(it.expiresAt).getTime() : nowMs + 6 * 3600000;
      const cutoffMs = expMs - cutoffMins * 60000;
      const hoursLeft = Math.max(0.1, (cutoffMs - nowMs) / 3600000);

      // Estimate units likely to sell before cutoff based on velocity + weekday demand
      const itemTodayHistory = itemWeekdayMap[id]?.[todayIdx] || 0;
      const baseHourlyRate = Math.max(0.35, (soldCount / 14) * todayDemandFactor + itemTodayHistory * 0.25);
      const expectedSalesBeforeCutoff = Math.min(stock, baseHourlyRate * Math.min(hoursLeft, 8));
      const predictedUnsold = Math.max(0, Math.round(stock - expectedSalesBeforeCutoff));

      // Combine unsold ratio, time urgency, and low historical sell-through into 0-100 risk score
      const unsoldRatio = predictedUnsold / Math.max(1, stock);
      const timeUrgency = hoursLeft <= 1.5 ? 35 : hoursLeft <= 3 ? 22 : hoursLeft <= 6 ? 10 : 3;
      const historyPenalty = historicalSellThrough < 0.35 ? 20 : historicalSellThrough < 0.6 ? 10 : 0;
      const riskScore = Math.min(99, Math.max(5, Math.round(unsoldRatio * 48 + timeUrgency + historyPenalty)));

      let riskLevel = "Low";
      let recommendedDiscount = Number(it.discount || 0);
      let actionLabel = "Keep current price";

      if (riskScore >= 75) {
        riskLevel = "Critical";
        recommendedDiscount = Math.max(Number(it.discount || 0), 50);
        actionLabel = "Flash discount 50% or donate to NGO";
      } else if (riskScore >= 55) {
        riskLevel = "High";
        recommendedDiscount = Math.max(Number(it.discount || 0), 30);
        actionLabel = "Boost discount to 30%+ immediately";
      } else if (riskScore >= 35) {
        riskLevel = "Medium";
        recommendedDiscount = Math.max(Number(it.discount || 0), 20);
        actionLabel = "Apply 20% nudge discount";
      }

      const reasonParts = [];
      if (hoursLeft <= 2) reasonParts.push(`Only ${hoursLeft.toFixed(1)}h left before cutoff`);
      else reasonParts.push(`${hoursLeft.toFixed(1)}h left`);
      if (soldCount === 0) reasonParts.push("no sales recorded yet");
      else reasonParts.push(`${Math.round(historicalSellThrough * 100)}% sell-through`);
      reasonParts.push(`${WEEKDAYS[todayIdx]} demand ${(todayDemandFactor * 100).toFixed(0)}%`);

      return {
        itemId: id,
        name: it.name,
        category: it.category,
        stock,
        soldCount,
        currentDiscount: Number(it.discount || 0),
        price: Number(it.price || 0),
        hoursLeft: Number(hoursLeft.toFixed(1)),
        predictedUnsold,
        riskScore,
        riskLevel,
        recommendedDiscount,
        actionLabel,
        reason: reasonParts.join(" • "),
      };
    })
    .sort((a, b) => b.riskScore - a.riskScore);

  const weekdayDemand = WEEKDAYS.map((day, idx) => ({
    day,
    unitsSold: weekdayTotals[idx],
    isToday: idx === todayIdx,
  }));

  const totalPredictedUnsold = predictions.reduce((s, p) => s + p.predictedUnsold, 0);
  const highRiskCount = predictions.filter((p) => p.riskLevel === "High" || p.riskLevel === "Critical").length;

  return {
    generatedAt: new Date(nowMs).toISOString(),
    today: WEEKDAYS[todayIdx],
    highRiskCount,
    totalPredictedUnsold,
    weekdayDemand,
    predictions,
  };
};
