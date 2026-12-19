export const STORAGE_OPTIONS = [
  { value: "ambient", label: "Room Temp", hint: "Cool & dry place", badgeClass: "bg-amber-50 text-amber-700 border-amber-200" },
  { value: "refrigerated", label: "Refrigerated", hint: "Keep chilled (0–5°C)", badgeClass: "bg-sky-50 text-sky-700 border-sky-200" },
  { value: "frozen", label: "Frozen", hint: "Keep frozen (≤ -18°C)", badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { value: "hot_held", label: "Hot-Held", hint: "Serve warm (≥ 60°C)", badgeClass: "bg-rose-50 text-rose-700 border-rose-200" },
];

export const ALLERGEN_OPTIONS = [
  "Gluten",
  "Dairy",
  "Nuts",
  "Eggs",
  "Soy",
  "Shellfish",
];

export const SAFETY_CHECKLIST_ITEMS = [
  { key: "preparedFresh", label: "Prepared today / fresh batch with no spoilage signs" },
  { key: "properlyStored", label: "Stored at safe temperature matching the storage type above" },
  { key: "sealedPackaging", label: "Packed cleanly in sealed, food-grade packaging" },
  { key: "withinUseBy", label: "Confirmed within valid expiry / use-by deadline" },
];

export const getStorageMeta = (storageType) =>
  STORAGE_OPTIONS.find((opt) => opt.value === storageType) || STORAGE_OPTIONS[0];

export const formatClockTime = (dateLike) => {
  if (!dateLike) return "";
  return new Date(dateLike).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

/**
 * Formats the remaining safe sale window cleanly:
 * e.g. "Available for 2 hours 30 minutes"
 */
export const formatSafeWindow = (targetMs, nowMs = Date.now()) => {
  if (!targetMs) return "";
  const remainingMs = targetMs - nowMs;
  if (remainingMs <= 0) return "Sale window closed";

  const totalMinutes = Math.max(1, Math.floor(remainingMs / 60000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `Available for ${days} ${days === 1 ? "day" : "days"}${hours > 0 ? ` ${hours} ${hours === 1 ? "hour" : "hours"}` : ""}`;
  }
  if (hours > 0 && minutes > 0) {
    return `Available for ${hours} ${hours === 1 ? "hour" : "hours"} ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  }
  if (hours > 0) {
    return `Available for ${hours} ${hours === 1 ? "hour" : "hours"}`;
  }
  return `Available for ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
};

/**
 * Computes Haversine distance in kilometers between two { lat, lon } points.
 * Returns null if coordinates are missing or zeroed out.
 */
export const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  if (
    lat1 == null || lon1 == null || lat2 == null || lon2 == null ||
    (Number(lat1) === 0 && Number(lon1) === 0) ||
    (Number(lat2) === 0 && Number(lon2) === 0)
  ) {
    return null;
  }
  const toRad = (deg) => (Number(deg) * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLon = toRad(Number(lon2) - Number(lon1));
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
};
