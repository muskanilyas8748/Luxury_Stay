const HOUR_MS = 60 * 60 * 1000;

const getOffsetMinutes = () => {
  const offset = Number(process.env.HOTEL_UTC_OFFSET_MINUTES);
  return Number.isFinite(offset) ? offset : 0;
};

const timeToMinutes = (time, fallback) => {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(time || ""));

  if (!match) return fallback;

  return Number(match[1]) * 60 + Number(match[2]);
};

const getScheduledMoment = (date, time, fallbackTime) => {
  const d = new Date(date);

  const minutes = timeToMinutes(
    time,
    timeToMinutes(fallbackTime, 0)
  );

  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) +
      minutes * 60 * 1000 -
      getOffsetMinutes() * 60 * 1000
  );
};

const getScheduledCheckIn = (reservation, policy) =>
  getScheduledMoment(reservation.checkInDate, policy.checkInTime, "14:00");

const getScheduledCheckOut = (reservation, policy) =>
  getScheduledMoment(reservation.checkOutDate, policy.checkOutTime, "12:00");

const hoursBetween = (later, earlier) =>
  Number(((later.getTime() - earlier.getTime()) / HOUR_MS).toFixed(2));

module.exports = {
  getScheduledCheckIn,
  getScheduledCheckOut,
  hoursBetween
};