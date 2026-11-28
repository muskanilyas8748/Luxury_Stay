/*
|--------------------------------------------------------------------------
| OCCUPANCY HELPERS
|--------------------------------------------------------------------------
| Pure functions used by the calendar controller (and unit tests).
| A guest occupies the night of every day from check-in up to, but not
| including, the check-out day.
*/

const DAY_MS = 24 * 60 * 60 * 1000;

const toDayKey = (value) => {
  const date = new Date(value);
  return new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  )
    .toISOString()
    .slice(0, 10);
};

const buildDays = (startKey, count) => {
  const [y, m, d] = startKey.split("-").map(Number);
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10)
  );
};

// reservations: [{ room, checkInDate, checkOutDate }]
// Returns [{ date, occupied, total, percent }]
const computeDailyOccupancy = (days, totalRooms, reservations) =>
  days.map((date) => {
    const occupiedRooms = new Set();

    reservations.forEach((reservation) => {
      const inKey = toDayKey(reservation.checkInDate);
      const outKey = toDayKey(reservation.checkOutDate);

      if (inKey <= date && date < outKey) {
        occupiedRooms.add(String(reservation.room));
      }
    });

    const occupied = occupiedRooms.size;

    return {
      date,
      occupied,
      total: totalRooms,
      percent: totalRooms > 0 ? Math.round((occupied / totalRooms) * 100) : 0
    };
  });

module.exports = { DAY_MS, toDayKey, buildDays, computeDailyOccupancy };
