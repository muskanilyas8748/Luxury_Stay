const DAY_MS = 24 * 60 * 60 * 1000;

const startOfUtcDay = (date) => {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

const addDays = (date, days) => new Date(date.getTime() + days * DAY_MS);

const average = (values) =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;

const round1 = (value) => Math.round(value * 10) / 10;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const buildOccupancyHistory = (reservations, totalRooms, start, days) => {
  const result = [];

  for (let i = 0; i < days; i += 1) {
    const dayStart = addDays(startOfUtcDay(start), i);
    const dayEnd = addDays(dayStart, 1);

    const occupied = new Set();

    reservations.forEach((reservation) => {
      if (
        new Date(reservation.checkInDate) < dayEnd &&
        new Date(reservation.checkOutDate) > dayStart
      ) {
        occupied.add(String(reservation.room));
      }
    });

    result.push({
      date: dayStart.toISOString().slice(0, 10),
      weekday: dayStart.getUTCDay(),
      occupiedRooms: occupied.size,
      occupancyRate: totalRooms
        ? round1(clamp((occupied.size / totalRooms) * 100, 0, 100))
        : 0
    });
  }

  return result;
};

const forecastOccupancy = (history, horizonDays, fromDate) => {
  const rates = history.map((day) => day.occupancyRate);
  const overall = average(rates);

  const byWeekday = new Map();

  history.forEach((day) => {
    if (!byWeekday.has(day.weekday)) byWeekday.set(day.weekday, []);
    byWeekday.get(day.weekday).push(day.occupancyRate);
  });

  const recent = average(rates.slice(-14));
  const previous = average(rates.slice(-28, -14));

  const trendFactor = previous > 0 ? clamp(recent / previous, 0.8, 1.2) : 1;

  const forecast = [];
  const firstDay = startOfUtcDay(fromDate);

  for (let i = 0; i < horizonDays; i += 1) {
    const day = addDays(firstDay, i);
    const weekdayRates = byWeekday.get(day.getUTCDay());
    const baseline = weekdayRates ? average(weekdayRates) : overall;

    forecast.push({
      date: day.toISOString().slice(0, 10),
      expectedOccupancy: round1(clamp(baseline * trendFactor, 0, 100))
    });
  }

  return {
    trendFactor: Math.round(trendFactor * 100) / 100,
    averageExpectedOccupancy: round1(
      average(forecast.map((day) => day.expectedOccupancy))
    ),
    forecast
  };
};

const recommendPrice = (expectedOccupancy, currentPrice) => {
  let changePercent = 0;
  let reason = "Demand is balanced. Keep the current rate.";

  if (expectedOccupancy >= 85) {
    changePercent = 10;
    reason = "Very high expected demand. A rate increase is recommended.";
  } else if (expectedOccupancy >= 70) {
    changePercent = 5;
    reason = "Strong expected demand. A small rate increase is recommended.";
  } else if (expectedOccupancy < 30) {
    changePercent = -10;
    reason = "Very low expected demand. A rate reduction can attract bookings.";
  } else if (expectedOccupancy < 45) {
    changePercent = -5;
    reason = "Weak expected demand. A small rate reduction is suggested.";
  }

  return {
    changePercent,
    suggestedPrice: Math.round(currentPrice * (1 + changePercent / 100)),
    reason
  };
};

module.exports = {
  DAY_MS,
  startOfUtcDay,
  addDays,
  buildOccupancyHistory,
  forecastOccupancy,
  recommendPrice
};