/*
|--------------------------------------------------------------------------
| AUDIT DESCRIBE
|--------------------------------------------------------------------------
| Turns "PATCH /api/v1/reservations/64f.../cancel" into
| { resource: "reservations", resourceId: "64f...", action: "cancel",
|   summary: "Cancelled reservation" }
| Pure function, no database access, so it is easy to unit test.
*/

const OBJECT_ID = /^[a-f\d]{24}$/i;

const RESOURCE_LABELS = {
  auth: "account",
  users: "user",
  guests: "guest",
  rooms: "room",
  "room-types": "room type",
  reservations: "reservation",
  stays: "stay",
  invoices: "invoice",
  payments: "payment",
  housekeeping: "housekeeping task",
  maintenance: "maintenance request",
  services: "service request",
  "service-catalog": "service",
  portal: "guest portal item",
  notifications: "notification",
  feedback: "feedback",
  reports: "report",
  analytics: "analytics item",
  settings: "setting",
  manager: "manager item",
  "front-desk": "front desk item",
  about: "about page",
  coupons: "promo code",
  "lost-found": "lost & found item",
  shifts: "shift",
  "guest-perks": "guest perk",
  "audit-logs": "audit log",
  calendar: "calendar"
};

const VERB_BY_SEGMENT = {
  login: ["login", "Signed in"],
  logout: ["logout", "Signed out"],
  register: ["register", "Registered"],
  "forgot-password": ["password_reset", "Requested password reset"],
  "reset-password": ["password_reset", "Reset password"],
  password: ["password_change", "Changed password"],
  confirm: ["confirm", "Confirmed"],
  cancel: ["cancel", "Cancelled"],
  "check-in": ["check_in", "Checked in"],
  "check-out": ["check_out", "Checked out"],
  assign: ["assign", "Assigned"],
  start: ["start", "Started"],
  complete: ["complete", "Completed"],
  approve: ["approve", "Approved"],
  reject: ["reject", "Rejected"],
  block: ["block", "Blocked"],
  unblock: ["unblock", "Unblocked"],
  refund: ["refund", "Refunded"],
  duplicate: ["duplicate", "Duplicated"],
  bulk: ["bulk", "Bulk updated"],
  broadcast: ["broadcast", "Broadcast"],
  status: ["status_change", "Changed status of"],
  redeem: ["redeem", "Redeemed"],
  email: ["email", "Emailed"],
  read: ["read", "Marked as read"],
  "read-all": ["read", "Marked all as read"]
};

const DEFAULT_VERBS = {
  POST: ["create", "Created"],
  PUT: ["update", "Updated"],
  PATCH: ["update", "Updated"],
  DELETE: ["delete", "Deleted"]
};

const describeRequest = (method, originalUrl) => {
  const cleanPath = String(originalUrl || "").split("?")[0];

  const segments = cleanPath
    .replace(/^\/api\/v\d+\//, "")
    .split("/")
    .filter(Boolean);

  const resource = segments[0] || "";
  const resourceId = segments.find((s) => OBJECT_ID.test(s)) || "";
  const named = segments.slice(1).filter((s) => !OBJECT_ID.test(s));

  let [action, verb] = DEFAULT_VERBS[method] || ["action", "Changed"];

  // The last named segment ("cancel", "check-in", ...) decides the verb.
  for (let i = named.length - 1; i >= 0; i -= 1) {
    const hit = VERB_BY_SEGMENT[named[i]];
    if (hit) {
      [action, verb] = hit;
      break;
    }
  }

  // /auth/login, /auth/logout ... use the first segment after "auth".
  if (resource === "auth" && named[0] && VERB_BY_SEGMENT[named[0]]) {
    [action, verb] = VERB_BY_SEGMENT[named[0]];
  }

  const label = RESOURCE_LABELS[resource] || resource.replace(/-/g, " ") || "item";

  const summary =
    resource === "auth" || ["login", "logout", "register", "password_reset", "password_change"].includes(action)
      ? verb
      : `${verb} ${label}`;

  return { resource, resourceId, action, summary };
};

module.exports = { describeRequest, RETENTION_DEFAULT_DAYS: 180 };
