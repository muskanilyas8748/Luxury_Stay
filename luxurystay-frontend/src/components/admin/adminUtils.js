export const CURRENCY = "PKR";

export const idOf = (row) => row?._id ?? row?.id ?? undefined;

export const money = (value) => {
  if (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))) return "–";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: CURRENCY,
      maximumFractionDigits: 0,
    }).format(Number(value));
  } catch {
    return `${CURRENCY} ${Number(value).toLocaleString("en-US")}`;
  }
};

export const formatDate = (value, withTime = false) => {
  if (!value) return "–";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "–";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
};

export const titleCase = (value) =>
  String(value ?? "")
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const num = (value) =>
  value === "" || value === null || value === undefined || Number.isNaN(Number(value))
    ? undefined
    : Number(value);

export const splitList = (value, separator = /[\n,]+/) =>
  String(value ?? "")
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean);

export const compact = (object) =>
  Object.fromEntries(Object.entries(object).filter(([, v]) => v !== undefined && v !== null && v !== ""));

export const asUrl = (value) => (typeof value === "string" ? value : (value?.url ?? value?.src ?? ""));

export const toNames = (list) =>
  (Array.isArray(list) ? list : []).map((item) => (typeof item === "string" ? item : (item?.name ?? ""))).filter(Boolean);

export const toUrls = (list) => (Array.isArray(list) ? list : []).map(asUrl).filter(Boolean);

const TONE_BY_STATUS = {
  ok: ["available", "approved", "confirmed", "paid", "active", "completed", "success", "checked_out"],
  warn: ["pending", "cleaning", "reserved", "in_progress"],
  bad: ["cancelled", "canceled", "rejected", "maintenance", "inactive", "failed", "no_show"],
  info: ["occupied", "checked_in"],
};

export const statusTone = (value) => {
  const key = String(value ?? "").toLowerCase().replace(/[\s-]+/g, "_");
  return Object.keys(TONE_BY_STATUS).find((tone) => TONE_BY_STATUS[tone].includes(key)) ?? "muted";
};