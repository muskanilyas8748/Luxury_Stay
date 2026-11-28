const MaintenanceRequest = require("../models/MaintenanceRequest");

describe("maintenance status label", () => {
  const label = (status) =>
    new MaintenanceRequest({ status }).statusLabel;

  test("completed is shown as Resolved", () => {
    expect(label("completed")).toBe("Resolved");
  });

  test("in_progress is shown as In Progress", () => {
    expect(label("in_progress")).toBe("In Progress");
  });

  test("pending is shown as Pending", () => {
    expect(label("pending")).toBe("Pending");
  });
});