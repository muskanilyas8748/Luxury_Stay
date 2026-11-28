
const MANAGER = [
  "reports.view",
  "rates.suggest",
  "guests.manage",
  "reservations.view",
  "reservations.manage",
  "stays.manage",
  "invoices.view",
  "payments.view",
  "feedback.view",
  "feedback.manage",
  "housekeeping.view",
  "housekeeping.create",
  "housekeeping.assign",
  "maintenance.view",
  "maintenance.assign",
  "services.view",
];

const RECEPTIONIST = [
  "feedback.view",
  "feedback.create",
  "guests.manage",
  "reservations.manage",
  "stays.manage",
  "invoices.manage",
  "payments.manage",
  "housekeeping.view",
  "housekeeping.create",
  "housekeeping.assign",
  "maintenance.view",
  "maintenance.create",
  "maintenance.assign",
  "services.view",
  "services.create",
  "services.assign",
  "services.cancel",
];

const HOUSEKEEPING = [
  "housekeeping.view",
  "housekeeping.work",
  "maintenance.view",
  "maintenance.create",
  "services.view",
  "services.work",
];

const MAINTENANCE = ["maintenance.view", "maintenance.create", "maintenance.work"];

export const ROLE_PERMISSIONS = {
  manager: MANAGER,
  receptionist: RECEPTIONIST,
  housekeeping: HOUSEKEEPING,
  maintenance: MAINTENANCE,
  guest: [],
};

export const getEffectivePermissions = (user) => {
  if (!user?.role || user.role === "guest") return [];
  if (user.role === "admin") return ["*"];

  const defaults = ROLE_PERMISSIONS[user.role] ?? [];
  const extras = Array.isArray(user.permissions) ? user.permissions : [];
  return [...new Set([...defaults, ...extras])];
};

export const hasPermission = (user, permission) => {
  if (!user?.role || user.role === "guest") return false;
  if (user.role === "admin") return true;
  return getEffectivePermissions(user).includes(permission);
};

export const hasAnyPermission = (user, permissions = []) =>
  permissions.some((permission) => hasPermission(user, permission));