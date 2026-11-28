// const PERMISSIONS = {
//   "reports.view": "View dashboard and all reports",
//   "settings.manage": "View and change hotel settings",
//   "notifications.broadcast": "Send system notifications to users",

//   "rooms.manage": "Create and update rooms",
//   "rooms.delete": "Delete rooms",
//   "room_types.manage": "Create and update room types",
//   "room_types.delete": "Delete room types",

//   "feedback.view": "View guest feedback",
//   "feedback.create": "Add feedback on behalf of a guest",
//   "feedback.manage": "Approve, reject and respond to guest feedback",

//   "guests.manage": "View, create and update guest profiles",
//   "guests.delete": "Delete guest profiles",
//   "guests.block": "Block and unblock guest accounts",

//   "reservations.view": "View reservations and availability (read-only)",
//   "reservations.manage": "View, create, update, confirm and cancel reservations",
//   "reservations.waive_fee": "Waive the cancellation fee when cancelling a reservation",
//   "stays.manage": "Check guests in and out and manage stays",
//   "stays.override_time": "Allow check-in before the hotel's check-in time",

//   "invoices.view": "View invoices (read-only)",
//   "invoices.manage": "View and create invoices",
//   "invoices.edit": "Update and cancel invoices",
//   "payments.view": "View payments (read-only)",
//   "payments.manage": "View and record payments",
//   "payments.refund": "Refund payments",

//   "housekeeping.view": "View housekeeping tasks",
//   "housekeeping.create": "Create housekeeping tasks",
//   "housekeeping.assign": "Assign and cancel housekeeping tasks",
//   "housekeeping.work": "Start and complete housekeeping tasks",

//   "maintenance.view": "View maintenance requests",
//   "maintenance.create": "Report maintenance issues",
//   "maintenance.assign": "Assign and cancel maintenance requests",
//   "maintenance.work": "Start and complete maintenance requests",

//   "rates.suggest": "Suggest room rate changes to the admin",
//   "rates.review": "Approve or reject suggested room rate changes",

//   "services.view": "View guest service requests",
//   "services.create": "Create guest service requests",
//   "services.assign": "Assign guest service requests",
//   "services.work": "Start and complete guest service requests",
//   "services.cancel": "Cancel guest service requests",

//   "service_catalog.manage": "Create, update and delete services in the catalog"
// };

// const ALL_PERMISSIONS = Object.keys(PERMISSIONS);

// // Manager is a view / review role. Booking, billing, room and staff work is
// // done by the receptionist, housekeeping and maintenance roles. The admin can
// // still give a manager extra permissions from the permissions screen.

// // const MANAGER_PERMISSIONS = [
// //   "reports.view",
// //   "rates.suggest",
// //   "reservations.view",
// //   "invoices.view",
// //   "payments.view",
// //   "feedback.view",
// //   "feedback.manage",
// //   "housekeeping.view",
// //   "maintenance.view",
// //   "services.view"
// // ];



// const MANAGER_PERMISSIONS = [
//   "reports.view",
//   "rates.suggest",
//   "reservations.view",
//   "reservations.manage",
//   "stays.manage",
//   "invoices.view",
//   "payments.view",
//   "feedback.view",
//   "feedback.manage",
//   "housekeeping.view",
//   "housekeeping.create",
//   "housekeeping.assign",
//   "maintenance.view",
//   "maintenance.assign",
//   "services.view",

// ];


// const ROLE_PERMISSIONS = {
//   admin: ALL_PERMISSIONS,

//   manager: MANAGER_PERMISSIONS,

//   receptionist: [
//     "feedback.view",
//     "feedback.create",
//     "guests.manage",
//     "reservations.manage",
//     "stays.manage",
//     "invoices.manage",
//     "payments.manage",
//     "housekeeping.view",
//     "housekeeping.create",
//     "maintenance.view",
//     "maintenance.create",
//     "services.view",
//     "services.create",
//     "services.cancel"
//   ],

//   housekeeping: [
//     "housekeeping.view",
//     "housekeeping.work",
//     "maintenance.view",
//     "maintenance.create",
//     "services.view",
//     "services.work"
//   ],

//   maintenance: [
//     "maintenance.view",
//     "maintenance.create",
//     "maintenance.work"
//   ],

//   guest: []
// };

// const isValidPermission = (permission) =>
//   Object.prototype.hasOwnProperty.call(PERMISSIONS, permission);

// const getEffectivePermissions = (user) => {
//   if (!user || !user.role || user.role === "guest") {
//     return [];
//   }

//   if (user.role === "admin") {
//     return [...ALL_PERMISSIONS];
//   }

//   const roleDefaults = ROLE_PERMISSIONS[user.role] || [];
//   const extras = Array.isArray(user.permissions)
//     ? user.permissions.filter(isValidPermission)
//     : [];

//   return [...new Set([...roleDefaults, ...extras])];
// };

// const hasPermission = (user, permission) =>
//   getEffectivePermissions(user).includes(permission);

// const hasAnyPermission = (user, permissions) => {
//   const effective = getEffectivePermissions(user);
//   return permissions.some((permission) => effective.includes(permission));
// };

// module.exports = {
//   PERMISSIONS,
//   ALL_PERMISSIONS,
//   ROLE_PERMISSIONS,
//   isValidPermission,
//   getEffectivePermissions,
//   hasPermission,
//   hasAnyPermission
// };










const PERMISSIONS = {
  "reports.view": "View dashboard and all reports",
  "settings.manage": "View and change hotel settings",
  "notifications.broadcast": "Send system notifications to users",

  // Rooms
  "rooms.manage": "Create and update rooms",
  "rooms.delete": "Delete rooms",
  "room_types.manage": "Create and update room types",
  "room_types.delete": "Delete room types",

  // Feedback
  "feedback.view": "View guest feedback",
  "feedback.create": "Add feedback on behalf of a guest",
  "feedback.manage": "Approve, reject and respond to guest feedback",

  // Guests
  "guests.manage": "View, create and update guest profiles",
  "guests.delete": "Delete guest profiles",
  "guests.block": "Block and unblock guest accounts",

  // Reservations
  "reservations.view": "View reservations and availability",
  "reservations.manage": "View, create, update, confirm and cancel reservations",
  "reservations.waive_fee": "Waive reservation cancellation fees",

  // Stays
  "stays.manage": "Check guests in and out and manage stays",
  "stays.override_time": "Allow early check-in",

  // Invoices
  "invoices.view": "View invoices",
  "invoices.manage": "View and create invoices",
  "invoices.edit": "Update and cancel invoices",

  // Payments
  "payments.view": "View payments",
  "payments.manage": "View and record payments",
  "payments.refund": "Refund payments",

  // Housekeeping
  "housekeeping.view": "View housekeeping tasks",
  "housekeeping.create": "Create housekeeping tasks",
  "housekeeping.assign": "Assign and cancel housekeeping tasks",
  "housekeeping.work": "Start and complete housekeeping tasks",

  // Maintenance
  "maintenance.view": "View maintenance requests",
  "maintenance.create": "Report maintenance issues",
  "maintenance.assign": "Assign and cancel maintenance requests",
  "maintenance.work": "Start and complete maintenance requests",

  // Rates
  "rates.suggest": "Suggest room rate changes to admin",
  "rates.review": "Approve or reject rate suggestions",

  // Guest services
  "services.view": "View guest service requests",
  "services.create": "Create guest service requests",
  "services.assign": "Assign guest service requests",
  "services.work": "Start and complete guest service requests",
  "services.cancel": "Cancel guest service requests",

  // Service catalog
  "service_catalog.manage": "Manage service catalog",

  "coupons.manage": "Create and manage promo codes"
};

const ALL_PERMISSIONS = Object.keys(PERMISSIONS);

/*
  MANAGER:
  Full operational management, without system administration.

  Manager can:
  - Manage guest profiles.
  - Manage reservations.
  - Handle check-in/check-out.
  - View rooms and room availability.
  - Create and assign housekeeping tasks.
  - Assign maintenance requests.
  - View invoices and payments.
  - Manage guest feedback.
  - View reports and analytics.

  Manager cannot:
  - Manage staff roles and permissions.
  - Change system settings.
  - Create/delete room inventory.
  - Record payments or generate invoices.
  - Complete staff-assigned housekeeping/maintenance work.
*/

const MANAGER_PERMISSIONS = [
  // Dashboard and reports
  "reports.view",

  // Rate suggestions
  "rates.suggest",

  // Guest management
  "guests.manage",

  // Reservations
  "reservations.view",
  "reservations.manage",

  // Check-in and check-out
  "stays.manage",

  // Billing overview
  "invoices.view",
  "payments.view",

  // Feedback
  "feedback.view",
  "feedback.manage",

  // Housekeeping management
  "housekeeping.view",
  "housekeeping.create",
  "housekeeping.assign",

  // Maintenance management
  "maintenance.view",
  "maintenance.assign",

  // Guest services overview
  "services.view",

  // Promo codes and offers (create, edit, enable/disable, delete)
  "coupons.manage"
];

const ROLE_PERMISSIONS = {
  admin: ALL_PERMISSIONS,

  manager: MANAGER_PERMISSIONS,

  receptionist: [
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
    "services.cancel"
  ],

  housekeeping: [
    "housekeeping.view",
    "housekeeping.work",
    "maintenance.view",
    "maintenance.create",
    "services.view",
    "services.work"
  ],

  maintenance: [
    "maintenance.view",
    "maintenance.create",
    "maintenance.work"
  ],

  guest: []
};

const isValidPermission = (permission) =>
  Object.prototype.hasOwnProperty.call(PERMISSIONS, permission);

const getEffectivePermissions = (user) => {
  if (!user || !user.role || user.role === "guest") {
    return [];
  }

  if (user.role === "admin") {
    return [...ALL_PERMISSIONS];
  }

  const roleDefaults = ROLE_PERMISSIONS[user.role] || [];

  const extras = Array.isArray(user.permissions)
    ? user.permissions.filter(isValidPermission)
    : [];

  return [...new Set([...roleDefaults, ...extras])];
};

const hasPermission = (user, permission) =>
  getEffectivePermissions(user).includes(permission);

const hasAnyPermission = (user, permissions) => {
  const effective = getEffectivePermissions(user);

  return permissions.some((permission) =>
    effective.includes(permission)
  );
};

module.exports = {
  PERMISSIONS,
  ALL_PERMISSIONS,
  ROLE_PERMISSIONS,
  isValidPermission,
  getEffectivePermissions,
  hasPermission,
  hasAnyPermission
};
