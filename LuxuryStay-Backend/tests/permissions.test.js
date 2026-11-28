// const { hasPermission, hasAnyPermission, getEffectivePermissions } = require("../utils/permissions");

// describe("Role permissions", () => {
//   test("admin has every permission", () => {
//     expect(hasPermission({ role: "admin" }, "guests.block")).toBe(true);
//     expect(hasPermission({ role: "admin" }, "rates.review")).toBe(true);
//   });

//   test("manager can suggest rates but not review them or block guests", () => {
//     const manager = { role: "manager" };

//     expect(hasPermission(manager, "rates.suggest")).toBe(true);
//     expect(hasPermission(manager, "rates.review")).toBe(false);
//     expect(hasPermission(manager, "guests.block")).toBe(false);
//   });

//   test("manager is read-only: views reports and reviews feedback only", () => {
//     const manager = { role: "manager" };

//     ["reports.view", "feedback.view", "feedback.manage", "housekeeping.view", "maintenance.view", "services.view"]
//       .forEach((permission) => expect(hasPermission(manager, permission)).toBe(true));

//     ["rooms.manage", "reservations.manage", "stays.manage", "invoices.manage",
//       "invoices.edit", "payments.manage", "payments.refund", "housekeeping.assign",
//       "maintenance.assign", "settings.manage"]
//       .forEach((permission) => expect(hasPermission(manager, permission)).toBe(false));
//   });

//   test("manager can view bookings, invoices and payments but cannot change them", () => {
//     const manager = { role: "manager" };

//     ["reservations.view", "invoices.view", "payments.view"]
//       .forEach((permission) => expect(hasPermission(manager, permission)).toBe(true));

//     expect(hasAnyPermission(manager, ["reservations.view", "reservations.manage"])).toBe(true);
//     expect(hasAnyPermission(manager, ["reservations.manage"])).toBe(false);
//   });

//   test("receptionist handles bookings, stays and billing", () => {
//     const receptionist = { role: "receptionist" };

//     expect(hasPermission(receptionist, "reservations.manage")).toBe(true);
//     expect(hasPermission(receptionist, "stays.manage")).toBe(true);
//     expect(hasPermission(receptionist, "invoices.manage")).toBe(true);
//     expect(hasPermission(receptionist, "settings.manage")).toBe(false);
//   });

//   test("housekeeping and maintenance can work and report issues", () => {
//     expect(hasPermission({ role: "housekeeping" }, "housekeeping.work")).toBe(true);
//     expect(hasPermission({ role: "housekeeping" }, "maintenance.create")).toBe(true);
//     expect(hasPermission({ role: "maintenance" }, "maintenance.work")).toBe(true);
//     expect(hasPermission({ role: "maintenance" }, "maintenance.assign")).toBe(false);
//   });

//   test("guest has no staff permissions", () => {
//     expect(getEffectivePermissions({ role: "guest" })).toEqual([]);
//   });

//   test("admin can grant extra permissions to a staff member", () => {
//     const staff = { role: "receptionist", permissions: ["reports.view", "not.real"] };

//     expect(hasPermission(staff, "reports.view")).toBe(true);
//     expect(hasPermission(staff, "not.real")).toBe(false);
//   });
// });






const {
  hasPermission,
  hasAnyPermission,
  getEffectivePermissions,
  ROLE_PERMISSIONS,
  ALL_PERMISSIONS
} = require("../utils/permissions");

describe("Role permissions", () => {

  test("admin has every available permission", () => {
    const admin = { role: "admin" };

    ALL_PERMISSIONS.forEach((permission) => {
      expect(hasPermission(admin, permission)).toBe(true);
    });
  });

  test("manager has complete operational permissions", () => {
    const manager = { role: "manager" };

    const allowedPermissions = [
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
      "services.view"
    ];

    allowedPermissions.forEach((permission) => {
      expect(hasPermission(manager, permission)).toBe(true);
    });
  });

  test("manager cannot access system administration", () => {
    const manager = { role: "manager" };

    const deniedPermissions = [
      "settings.manage",
      "notifications.broadcast",
      "rooms.manage",
      "rooms.delete",
      "room_types.manage",
      "room_types.delete",
      "rates.review"
    ];

    deniedPermissions.forEach((permission) => {
      expect(hasPermission(manager, permission)).toBe(false);
    });
  });

  test("manager can manage reservations and stays", () => {
    const manager = { role: "manager" };

    expect(hasPermission(manager, "reservations.view")).toBe(true);
    expect(hasPermission(manager, "reservations.manage")).toBe(true);
    expect(hasPermission(manager, "stays.manage")).toBe(true);
  });

  test("manager can manage guest profiles", () => {
    const manager = { role: "manager" };

    expect(hasPermission(manager, "guests.manage")).toBe(true);

    // Guest deletion and blocking remain admin-only.
    expect(hasPermission(manager, "guests.delete")).toBe(false);
    expect(hasPermission(manager, "guests.block")).toBe(false);
  });

  test("manager can assign but cannot complete housekeeping work", () => {
    const manager = { role: "manager" };

    expect(hasPermission(manager, "housekeeping.view")).toBe(true);
    expect(hasPermission(manager, "housekeeping.create")).toBe(true);
    expect(hasPermission(manager, "housekeeping.assign")).toBe(true);

    expect(hasPermission(manager, "housekeeping.work")).toBe(false);
  });

  test("manager can assign but cannot complete maintenance work", () => {
    const manager = { role: "manager" };

    expect(hasPermission(manager, "maintenance.view")).toBe(true);
    expect(hasPermission(manager, "maintenance.assign")).toBe(true);

    expect(hasPermission(manager, "maintenance.work")).toBe(false);
  });

  test("manager can view billing but cannot process payments", () => {
    const manager = { role: "manager" };

    expect(hasPermission(manager, "invoices.view")).toBe(true);
    expect(hasPermission(manager, "payments.view")).toBe(true);

    expect(hasPermission(manager, "invoices.manage")).toBe(false);
    expect(hasPermission(manager, "invoices.edit")).toBe(false);
    expect(hasPermission(manager, "payments.manage")).toBe(false);
    expect(hasPermission(manager, "payments.refund")).toBe(false);
  });

  test("manager can view reservations through either permission", () => {
    const manager = { role: "manager" };

    expect(
      hasAnyPermission(manager, [
        "reservations.view",
        "reservations.manage"
      ])
    ).toBe(true);
  });

  test("receptionist can handle bookings, stays and billing", () => {
    const receptionist = { role: "receptionist" };

    expect(hasPermission(receptionist, "guests.manage")).toBe(true);
    expect(hasPermission(receptionist, "reservations.manage")).toBe(true);
    expect(hasPermission(receptionist, "stays.manage")).toBe(true);
    expect(hasPermission(receptionist, "invoices.manage")).toBe(true);
    expect(hasPermission(receptionist, "payments.manage")).toBe(true);

    expect(hasPermission(receptionist, "settings.manage")).toBe(false);
  });

  test("receptionist can assign housekeeping, maintenance and service work", () => {
    const receptionist = { role: "receptionist" };

    expect(hasPermission(receptionist, "housekeeping.assign")).toBe(true);
    expect(hasPermission(receptionist, "maintenance.assign")).toBe(true);
    expect(hasPermission(receptionist, "services.assign")).toBe(true);

    // Doing the work itself stays with the housekeeping and maintenance staff.
    expect(hasPermission(receptionist, "housekeeping.work")).toBe(false);
    expect(hasPermission(receptionist, "maintenance.work")).toBe(false);
    expect(hasPermission(receptionist, "services.work")).toBe(false);
  });

  test("housekeeping can perform assigned cleaning work", () => {
    const housekeeping = { role: "housekeeping" };

    expect(hasPermission(housekeeping, "housekeeping.view")).toBe(true);
    expect(hasPermission(housekeeping, "housekeeping.work")).toBe(true);
    expect(hasPermission(housekeeping, "maintenance.create")).toBe(true);

    expect(hasPermission(housekeeping, "housekeeping.assign")).toBe(false);
    expect(hasPermission(housekeeping, "payments.manage")).toBe(false);
  });

  test("maintenance staff can perform assigned repair work", () => {
    const maintenance = { role: "maintenance" };

    expect(hasPermission(maintenance, "maintenance.view")).toBe(true);
    expect(hasPermission(maintenance, "maintenance.create")).toBe(true);
    expect(hasPermission(maintenance, "maintenance.work")).toBe(true);

    expect(hasPermission(maintenance, "maintenance.assign")).toBe(false);
    expect(hasPermission(maintenance, "settings.manage")).toBe(false);
  });

  test("guest has no staff permissions", () => {
    const guest = { role: "guest" };

    expect(getEffectivePermissions(guest)).toEqual([]);
  });

  test("admin can grant extra valid permissions to staff", () => {
    const staff = {
      role: "receptionist",
      permissions: [
        "reports.view",
        "not.real"
      ]
    };

    expect(hasPermission(staff, "reports.view")).toBe(true);
    expect(hasPermission(staff, "not.real")).toBe(false);
  });

  test("invalid permissions are ignored", () => {
    const staff = {
      role: "manager",
      permissions: [
        "invalid.permission",
        "settings.manage"
      ]
    };

    expect(hasPermission(staff, "invalid.permission")).toBe(false);
    expect(hasPermission(staff, "settings.manage")).toBe(true);
  });

  test("role defaults remain defined for all six roles", () => {
    const roles = [
      "admin",
      "manager",
      "receptionist",
      "housekeeping",
      "maintenance",
      "guest"
    ];

    roles.forEach((role) => {
      expect(Array.isArray(ROLE_PERMISSIONS[role])).toBe(true);
    });
  });

});
