import {
  Armchair,
  Droplets,
  Plug,
  Snowflake,
  Wifi,
  Wrench,
  Zap,
} from "lucide-react";

import { formatCurrency, formatDate, formatDateTime } from "../../utils/formatters";

export const OPEN_STATUSES = ["pending", "assigned", "in_progress"];

export const STATUS_META = {
  pending: { label: "Pending", tone: "warn" },
  assigned: { label: "Assigned", tone: "info" },
  in_progress: { label: "In Progress", tone: "gold" },
  completed: { label: "Resolved", tone: "ok" },
  cancelled: { label: "Cancelled", tone: "bad" },
};

export const PRIORITY_META = {
  low: { label: "Low", tone: "muted" },
  medium: { label: "Medium", tone: "info" },
  high: { label: "High", tone: "warn" },
  urgent: { label: "Urgent", tone: "bad" },
};

export const CATEGORY_META = {
  electrical: { label: "Electrical", icon: Zap },
  plumbing: { label: "Plumbing", icon: Droplets },
  air_conditioning: { label: "Air conditioning", icon: Snowflake },
  furniture: { label: "Furniture", icon: Armchair },
  appliance: { label: "Appliance", icon: Plug },
  internet: { label: "Internet", icon: Wifi },
  other: { label: "Other", icon: Wrench },
};

export const STATUSES = Object.keys(STATUS_META);
export const PRIORITIES = Object.keys(PRIORITY_META);
export const CATEGORIES = Object.keys(CATEGORY_META);

const PRIORITY_RANK = { urgent: 0, high: 1, medium: 2, low: 3 };

export const statusLabel = (status) => STATUS_META[status]?.label ?? String(status ?? "–");
export const priorityLabel = (priority) => PRIORITY_META[priority]?.label ?? String(priority ?? "–");
export const categoryLabel = (category) => CATEGORY_META[category]?.label ?? String(category ?? "–");
export const categoryIcon = (category) => CATEGORY_META[category]?.icon ?? Wrench;

export const idOf = (item) => (item && (item._id ?? item.id)) ?? null;

export const refId = (ref) => (ref && typeof ref === "object" ? (ref._id ?? ref.id) : ref) ?? null;

export const isMine = (request, userId) =>
  Boolean(userId) && Boolean(request?.assignedTo) && String(refId(request.assignedTo)) === String(userId);

export const roomLabel = (request) =>
  request?.room?.roomNumber ? `Room ${request.room.roomNumber}` : "Public area";

export const timeOf = (value) => {
  const time = new Date(value ?? 0).getTime();
  return Number.isFinite(time) ? time : 0;
};

export const sameDay = (value, day) => {
  if (!value) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toDateString() === day.toDateString();
};

export const reportedTime = (request) => request?.reportedAt ?? request?.createdAt;

export const byUrgency = (a, b) => {
  const live = Number(b.status === "in_progress") - Number(a.status === "in_progress");
  if (live) return live;
  const priority = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
  return priority || timeOf(reportedTime(a)) - timeOf(reportedTime(b));
};

export const countBy = (rows, key) =>
  rows.reduce((acc, row) => {
    const value = row?.[key];
    if (value) acc[value] = (acc[value] ?? 0) + 1;
    return acc;
  }, {});

export const money = (value) => formatCurrency(Number(value) || 0);
export const dateOnly = (value) => formatDate(value);
export const dateTime = (value) => formatDateTime(value);

export const timeAgo = (value) => {
  const time = timeOf(value);
  if (!time) return "–";
  const minutes = Math.floor((Date.now() - time) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(value);
};

export const durationBetween = (from, to = Date.now()) => {
  const start = timeOf(from);
  const end = typeof to === "number" ? to : timeOf(to);
  if (!start || !end || end < start) return "–";
  const minutes = Math.max(1, Math.round((end - start) / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `${hours}h ${rest}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
};

export const stepOf = (status) =>
  ({ pending: 0, assigned: 1, in_progress: 2, completed: 3 })[status] ?? -1;

export const getActions = (request, userId) => {
  const status = request?.status;
  const assignee = refId(request?.assignedTo);
  const mine = isMine(request, userId);
  const free = !assignee;
  const open = OPEN_STATUSES.includes(status);

  return {
    mine,
    accept: status === "pending" && (free || mine),
    start: (status === "pending" && (free || mine)) || (status === "assigned" && mine),
    complete: status === "in_progress" && mine,
    lockedTo: open && assignee && !mine ? request?.assignedTo?.name || "another technician" : null,
  };
};

export const buildTimeline = (request) => {
  const step = stepOf(request?.status);
  return [
    { key: "reported", label: "Reported", at: reportedTime(request), done: true },
    { key: "assigned", label: "Accepted", at: request?.acceptedAt, done: step >= 1 || Boolean(request?.assignedTo) },
    { key: "started", label: "Work started", at: request?.startedAt, done: step >= 2 },
    { key: "resolved", label: "Resolved", at: request?.completedAt, done: step >= 3 },
  ];
};
