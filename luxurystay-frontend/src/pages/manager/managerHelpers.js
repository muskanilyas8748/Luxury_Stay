import { useCallback, useState } from "react";
import { getErrorMessage } from "../../api/axiosInstance";
import { useAuth } from "../../hooks/useAuth";
import { useDebounce } from "../../hooks/useDebounce";
import { hasPermission } from "../../utils/permissions";

export function usePermissions() {
  const { user } = useAuth();

  const can = useCallback((permission) => hasPermission(user, permission), [user]);
  return { can };
}

export const idOf = (row) => row?._id ?? row?.id ?? undefined;

export const money = (value) => {
  if (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))) return "–";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(Number(value));
  } catch {
    return `PKR ${Number(value).toLocaleString("en-US")}`;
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

export const errorText = (error) => (typeof error === "string" ? error : getErrorMessage(error));

export const initialOf = (name) => String(name ?? "?").trim().charAt(0).toUpperCase() || "?";

export const isoDay = (date = new Date()) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export const addDaysIso = (iso, days) => {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + days);
  return isoDay(date);
};

export const nightsBetween = (from, to) => {
  if (!from || !to) return null;
  const nights = Math.round((new Date(to) - new Date(from)) / 86400000);
  return Number.isFinite(nights) && nights > 0 ? nights : null;
};

export const hoursUntil = (value) => {
  const diff = new Date(value).getTime() - Date.now();
  return Number.isFinite(diff) ? Math.round((diff / 3600000) * 10) / 10 : null;
};

const TONE_BY_STATUS = {
  ok: ["available", "approved", "confirmed", "paid", "active", "completed", "success", "checked_out", "accepted"],
  warn: ["pending", "cleaning", "reserved", "in_progress", "unpaid", "partially_paid", "assigned"],
  bad: ["cancelled", "canceled", "rejected", "maintenance", "inactive", "failed", "no_show", "refunded"],
  info: ["occupied", "checked_in", "scheduled"],
};

export const statusTone = (value) => {
  const key = String(value ?? "").toLowerCase().replace(/[\s-]+/g, "_");
  return Object.keys(TONE_BY_STATUS).find((tone) => TONE_BY_STATUS[tone].includes(key)) ?? "muted";
};

export const priorityTone = (value) => ({ urgent: "bad", high: "warn", medium: "info", low: "muted" })[value] ?? "muted";

export const maintenanceLabel = (request) =>
  request?.statusLabel || (request?.status === "completed" ? "Resolved" : titleCase(request?.status));

export const filterOptions = (allLabel, values) => [
  { value: "all", label: allLabel },
  ...values.map((value) => ({ value, label: titleCase(value) })),
];

export const ASSIGNEE_ROLES = {
  housekeeping: ["housekeeping"],
  maintenance: ["maintenance"],
  services: ["housekeeping"],
};

export function useListQuery(initialFilters = {}) {
  const [search, setSearchValue] = useState("");
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search.trim(), 400);

  return {
    page,
    setPage,
    search,
    debouncedSearch,
    filters,
    setSearch: (value) => {
      setSearchValue(value);
      setPage(1);
    },
    setFilter: (key) => (value) => {
      setFilters((previous) => ({ ...previous, [key]: value }));
      setPage(1);
    },
  };
}
