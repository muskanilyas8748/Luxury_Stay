const { describeRequest } = require("../utils/auditDescribe");
const {
  isValidDateString,
  addDays,
  daysBetween,
  resolveShift,
  shiftHours
} = require("../utils/shiftRules");
const { buildDays, computeDailyOccupancy, toDayKey } = require("../utils/occupancy");
const {
  pointsFromAmount,
  tierForPoints,
  voucherValue,
  findReward,
  buildSummary
} = require("../utils/loyaltyRules");

describe("audit describeRequest", () => {
  test("describes a cancel action", () => {
    const r = describeRequest("PATCH", "/api/v1/reservations/64f1a2b3c4d5e6f708091a2b/cancel?x=1");
    expect(r.resource).toBe("reservations");
    expect(r.resourceId).toBe("64f1a2b3c4d5e6f708091a2b");
    expect(r.action).toBe("cancel");
    expect(r.summary).toBe("Cancelled reservation");
  });

  test("describes plain create, update and delete", () => {
    expect(describeRequest("POST", "/api/v1/rooms").summary).toBe("Created room");
    expect(describeRequest("PUT", "/api/v1/room-types/64f1a2b3c4d5e6f708091a2b").summary).toBe("Updated room type");
    expect(describeRequest("DELETE", "/api/v1/coupons/64f1a2b3c4d5e6f708091a2b").summary).toBe("Deleted promo code");
  });

  test("describes login without a resource label", () => {
    const r = describeRequest("POST", "/api/v1/auth/login");
    expect(r.action).toBe("login");
    expect(r.summary).toBe("Signed in");
  });
});

describe("shift rules", () => {
  test("validates dates", () => {
    expect(isValidDateString("2026-02-28")).toBe(true);
    expect(isValidDateString("2026-02-30")).toBe(false);
    expect(isValidDateString("26-01-01")).toBe(false);
    expect(isValidDateString(20260101)).toBe(false);
  });

  test("adds days across month and year ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-01-01", "2026-01-08")).toBe(7);
  });

  test("resolves presets and custom shifts", () => {
    expect(resolveShift({ type: "morning" })).toEqual({ type: "morning", startTime: "07:00", endTime: "15:00" });
    expect(resolveShift({ type: "off", startTime: "09:00" })).toEqual({ type: "off", startTime: "", endTime: "" });
    expect(resolveShift({ type: "custom", startTime: "10:00", endTime: "18:30" }).endTime).toBe("18:30");
    expect(resolveShift({ type: "custom", startTime: "10:00", endTime: "10:00" }).error).toBeTruthy();
    expect(resolveShift({ type: "custom", startTime: "25:00", endTime: "10:00" }).error).toBeTruthy();
    expect(resolveShift({ type: "bogus" }).error).toBeTruthy();
  });

  test("computes hours including overnight shifts", () => {
    expect(shiftHours("07:00", "15:00")).toBe(8);
    expect(shiftHours("23:00", "07:00")).toBe(8);
    expect(shiftHours("09:00", "17:30")).toBe(8.5);
  });
});

describe("occupancy", () => {
  test("builds consecutive days", () => {
    expect(buildDays("2026-12-30", 3)).toEqual(["2026-12-30", "2026-12-31", "2027-01-01"]);
  });

  test("counts occupied rooms per night (check-out day is free)", () => {
    const days = buildDays("2026-06-10", 4);
    const reservations = [
      { room: "a", checkInDate: new Date(2026, 5, 10), checkOutDate: new Date(2026, 5, 12) },
      { room: "b", checkInDate: new Date(2026, 5, 11), checkOutDate: new Date(2026, 5, 14) },
      { room: "a", checkInDate: new Date(2026, 5, 12), checkOutDate: new Date(2026, 5, 13) }
    ];
    const result = computeDailyOccupancy(days, 4, reservations);
    expect(result.map((d) => d.occupied)).toEqual([1, 2, 2, 1]);
    expect(result[1].percent).toBe(50);
    expect(toDayKey(new Date(2026, 5, 10))).toBe("2026-06-10");
  });

  test("handles zero rooms", () => {
    expect(computeDailyOccupancy(["2026-01-01"], 0, [])[0].percent).toBe(0);
  });
});

describe("loyalty rules", () => {
  test("converts money to points", () => {
    expect(pointsFromAmount(0)).toBe(0);
    expect(pointsFromAmount(99)).toBe(0);
    expect(pointsFromAmount(25050)).toBe(250);
    expect(pointsFromAmount(-5)).toBe(0);
  });

  test("picks tier by lifetime points", () => {
    expect(tierForPoints(0).key).toBe("silver");
    expect(tierForPoints(1499).key).toBe("silver");
    expect(tierForPoints(1500).key).toBe("gold");
    expect(tierForPoints(9000).key).toBe("platinum");
  });

  test("tier bonus raises voucher value", () => {
    const reward = findReward("voucher-1000");
    expect(voucherValue(reward, tierForPoints(0))).toBe(1000);
    expect(voucherValue(reward, tierForPoints(2000))).toBe(1100);
    expect(voucherValue(reward, tierForPoints(6000))).toBe(1250);
  });

  test("summary keeps tier after spending points", () => {
    const s = buildSummary({ earned: 2000, spent: 1800 });
    expect(s.balance).toBe(200);
    expect(s.tier.key).toBe("gold");
    expect(s.nextTier.key).toBe("platinum");
    expect(s.nextTier.pointsNeeded).toBe(3000);
    expect(s.rewards.every((r) => r.affordable === false)).toBe(true);
  });

  test("max tier has no next tier and full progress", () => {
    const s = buildSummary({ earned: 7000, spent: 0 });
    expect(s.nextTier).toBeNull();
    expect(s.progress).toBe(100);
    expect(findReward("nope")).toBeNull();
  });
});
