const {
  normalizeRules,
  validateRulesInput,
  isTypeEnabled,
  filterRoles
} = require("../utils/notificationRules");

describe("Notification rules", () => {
  test("defaults deliver everything as before", () => {
    const rules = normalizeRules(undefined);
    expect(isTypeEnabled(rules, "maintenance")).toBe(true);
    expect(filterRoles(rules, "maintenance", ["receptionist", "manager"]))
      .toEqual(["receptionist", "manager"]);
  });

  test("disabled type is switched off, other types are not", () => {
    const rules = normalizeRules({ feedback: { enabled: false } });
    expect(isTypeEnabled(rules, "feedback")).toBe(false);
    expect(isTypeEnabled(rules, "payment")).toBe(true);
  });

  test("roles can be restricted per type", () => {
    const rules = normalizeRules({
      maintenance: { enabled: true, roles: ["maintenance", "manager"] }
    });
    expect(
      filterRoles(rules, "maintenance", ["maintenance", "receptionist", "manager"])
    ).toEqual(["maintenance", "manager"]);
  });

  test("system notifications cannot be disabled", () => {
    const rules = normalizeRules({ system: { enabled: false, roles: [] } });
    expect(isTypeEnabled(rules, "system")).toBe(true);
    expect(validateRulesInput({ system: { enabled: false } }).error).toBeTruthy();
  });

  test("invalid input is rejected", () => {
    expect(validateRulesInput({ bogus: { enabled: true } }).error).toBeTruthy();
    expect(validateRulesInput({ payment: { roles: ["guest"] } }).error).toBeTruthy();
    expect(validateRulesInput({ payment: { enabled: "yes" } }).error).toBeTruthy();
    expect(validateRulesInput({ payment: { enabled: false } }).rules)
      .toEqual({ payment: { enabled: false } });
  });
});