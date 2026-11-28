const {
  buildOccupancyHistory,
  forecastOccupancy,
  recommendPrice
} = require("../utils/forecast");

const DAY_MS = 24 * 60 * 60 * 1000;

describe("Demand forecast helpers", () => {
  const start = new Date("2026-10-01T00:00:00Z");

  test("occupancy history counts each room once per day", () => {
    const reservations = [
      {
        room: "room-1",
        checkInDate: start,
        checkOutDate: new Date(start.getTime() + 2 * DAY_MS)
      },
      {
        room: "room-1",
        checkInDate: start,
        checkOutDate: new Date(start.getTime() + DAY_MS)
      }
    ];

    const history = buildOccupancyHistory(reservations, 4, start, 3);

    expect(history).toHaveLength(3);
    expect(history[0].occupiedRooms).toBe(1);
    expect(history[0].occupancyRate).toBe(25);
    expect(history[2].occupiedRooms).toBe(0);
  });

  test("occupancy is zero when the hotel has no rooms", () => {
    const history = buildOccupancyHistory([], 0, start, 2);

    expect(history.every((day) => day.occupancyRate === 0)).toBe(true);
  });

  test("forecast returns one entry per requested day within 0-100", () => {
    const history = buildOccupancyHistory([], 10, start, 30);
    const result = forecastOccupancy(history, 7, new Date("2026-11-01"));

    expect(result.forecast).toHaveLength(7);
    result.forecast.forEach((day) => {
      expect(day.expectedOccupancy).toBeGreaterThanOrEqual(0);
      expect(day.expectedOccupancy).toBeLessThanOrEqual(100);
    });
  });

  test("pricing recommendation follows demand", () => {
    expect(recommendPrice(90, 10000).suggestedPrice).toBe(11000);
    expect(recommendPrice(75, 10000).suggestedPrice).toBe(10500);
    expect(recommendPrice(60, 10000).suggestedPrice).toBe(10000);
    expect(recommendPrice(40, 10000).suggestedPrice).toBe(9500);
    expect(recommendPrice(10, 10000).suggestedPrice).toBe(9000);
  });
});