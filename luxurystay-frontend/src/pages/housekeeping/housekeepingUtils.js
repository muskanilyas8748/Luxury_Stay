import { useEffect } from "react";
import {
  AlarmClock,
  Armchair,
  ConciergeBell,
  Droplets,
  Package,
  Plane,
  Plug,
  Shirt,
  Sparkles,
  Utensils,
  Wifi,
  Wind,
  Wrench,
  Zap,
  BedDouble,
} from "lucide-react";

export const idOf = (row) => row?._id ?? row?.id ?? null;

export const userIdOf = (user) => user?.id ?? user?._id ?? null;

export const titleCase = (value) =>
  String(value ?? "")
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const toTime = (value) => {
  const time = new Date(value ?? 0).getTime();
  return Number.isFinite(time) ? time : 0;
};

export const formatDate = (value, withTime = false) => {
  if (!value) return "–";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "–";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : { year: "numeric" }),
  });
};

export const timeAgo = (value) => {
  const time = toTime(value);
  if (!time) return "–";
  const minutes = Math.round((Date.now() - time) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
};

export const startOfToday = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

export const isToday = (value) => {
  const time = toTime(value);
  return time >= startOfToday() && time < startOfToday() + 86400000;
};

export const greetingFor = (date = new Date()) => {
  const hour = date.getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
};

export const compareRoomNumbers = (a, b) =>
  String(a ?? "").localeCompare(String(b ?? ""), undefined, { numeric: true });

export function useAutoRefresh(refetch, ms = 30000) {
  useEffect(() => {
    if (!refetch) return undefined;
    const timer = window.setInterval(() => {
      if (!document.hidden) refetch();
    }, ms);
    return () => window.clearInterval(timer);
  }, [refetch, ms]);
}

export const TONES = {
  ok: { "--tone": "var(--success)", "--tone-bg": "var(--success-bg)" },
  warn: { "--tone": "var(--champagne-gold)", "--tone-bg": "var(--warning-bg)" },
  bad: { "--tone": "#d98a87", "--tone-bg": "var(--danger-bg)" },
  info: { "--tone": "#d9bf9c", "--tone-bg": "var(--info-bg)" },
  gold: { "--tone": "var(--gold-highlight)", "--tone-bg": "rgb(var(--gold-rgb) / 0.3)" },
  muted: { "--tone": "var(--text-muted)", "--tone-bg": "rgb(var(--champagne-rgb) / 0.08)" },
};

export const toneStyle = (tone) => TONES[tone] ?? TONES.muted;

export const PRIORITY_RANK = { urgent: 0, high: 1, medium: 2, low: 3 };

export const PRIORITY_META = {
  urgent: { label: "Urgent", tone: "bad" },
  high: { label: "High", tone: "warn" },
  medium: { label: "Medium", tone: "info" },
  low: { label: "Low", tone: "muted" },
};

export const PRIORITY_OPTIONS = ["low", "medium", "high", "urgent"].map((value) => ({
  value,
  label: PRIORITY_META[value].label,
}));

export const TASK_OPEN = ["pending", "assigned", "in_progress"];

export const TASK_STATUS_META = {
  pending: { label: "Waiting", tone: "warn" },
  assigned: { label: "Assigned", tone: "info" },
  in_progress: { label: "In progress", tone: "gold" },
  completed: { label: "Completed", tone: "ok" },
  cancelled: { label: "Cancelled", tone: "bad" },
};

export const TASK_TYPE_LABEL = {
  room_cleaning: "Room cleaning",
  deep_cleaning: "Deep cleaning",
  bed_sheet_change: "Bed sheet change",
  bathroom_cleaning: "Bathroom cleaning",
  maintenance_cleaning: "Post-maintenance cleaning",
  other: "Other",
};

export const ROOM_RELEASING_TASKS = [
  "room_cleaning",
  "deep_cleaning",
  "bed_sheet_change",
  "bathroom_cleaning",
  "maintenance_cleaning",
];

export const taskIsMine = (task, userId) => Boolean(userId) && String(idOf(task?.assignedTo) ?? "") === String(userId);

export const canStartTask = (task, userId) =>
  ["pending", "assigned"].includes(task?.status) && (!task?.assignedTo || taskIsMine(task, userId));

export const canCompleteTask = (task, userId) => task?.status === "in_progress" && taskIsMine(task, userId);

export const isOverdue = (task) => TASK_OPEN.includes(task?.status) && toTime(task?.scheduledDate) < startOfToday();

export const compareOpenTasks = (a, b) => {
  const running = Number(b.status === "in_progress") - Number(a.status === "in_progress");
  if (running) return running;
  const byPriority = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
  return byPriority || toTime(a.scheduledDate) - toTime(b.scheduledDate);
};

export const ROOM_STATUS_META = {
  available: { label: "Available", tone: "ok" },
  occupied: { label: "Occupied", tone: "info" },
  reserved: { label: "Reserved", tone: "gold" },
  cleaning: { label: "Cleaning", tone: "warn" },
  maintenance: { label: "Maintenance", tone: "bad" },
  inactive: { label: "Inactive", tone: "muted" },
};

export const ROOM_STATUS_ORDER = ["cleaning", "available", "reserved", "occupied", "maintenance", "inactive"];

export const SERVICE_OPEN = ["pending", "accepted", "in_progress"];

export const SERVICE_STATUS_META = {
  pending: { label: "Awaiting assignment", tone: "warn" },
  accepted: { label: "Ready to start", tone: "info" },
  in_progress: { label: "In progress", tone: "gold" },
  completed: { label: "Completed", tone: "ok" },
  cancelled: { label: "Cancelled", tone: "bad" },
};

export const SERVICE_TYPE_META = {
  room_service: { label: "Room service", icon: ConciergeBell },
  food_order: { label: "Food order", icon: Utensils },
  laundry: { label: "Laundry", icon: Shirt },
  airport_pickup: { label: "Airport pickup", icon: Plane },
  wake_up_call: { label: "Wake-up call", icon: AlarmClock },
  spa: { label: "Spa", icon: Sparkles },
  extra_bed: { label: "Extra bed", icon: BedDouble },
  other: { label: "Other", icon: Package },
};

export const serviceIsMine = (request, userId) =>
  Boolean(userId) && String(idOf(request?.assignedTo) ?? "") === String(userId);

export const canStartService = (request, userId) => request?.status === "accepted" && serviceIsMine(request, userId);

export const canCompleteService = (request, userId) =>
  request?.status === "in_progress" && serviceIsMine(request, userId);

export const compareOpenServices = (a, b) => {
  const running = Number(b.status === "in_progress") - Number(a.status === "in_progress");
  if (running) return running;
  const byPriority = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
  return byPriority || toTime(a.requestedAt) - toTime(b.requestedAt);
};

export const MAINTENANCE_OPEN = ["pending", "assigned", "in_progress"];

export const MAINTENANCE_STATUS_META = {
  pending: { label: "Reported", tone: "warn" },
  assigned: { label: "Assigned", tone: "info" },
  in_progress: { label: "Being fixed", tone: "gold" },
  completed: { label: "Resolved", tone: "ok" },
  cancelled: { label: "Cancelled", tone: "bad" },
};

export const MAINTENANCE_CATEGORY_META = {
  electrical: { label: "Electrical", icon: Zap },
  plumbing: { label: "Plumbing", icon: Droplets },
  air_conditioning: { label: "Air conditioning", icon: Wind },
  furniture: { label: "Furniture", icon: Armchair },
  appliance: { label: "Appliance", icon: Plug },
  internet: { label: "Internet", icon: Wifi },
  other: { label: "Other", icon: Wrench },
};