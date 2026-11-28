/*
|--------------------------------------------------------------------------
| SHIFT RULES
|--------------------------------------------------------------------------
| Pure helpers shared by the shift controller and the unit tests.
| Dates are plain "YYYY-MM-DD" strings so time zones can never move a shift
| to the wrong day.
*/

const SHIFT_TYPES = {
  morning: { label: "Morning", startTime: "07:00", endTime: "15:00" },
  evening: { label: "Evening", startTime: "15:00", endTime: "23:00" },
  night: { label: "Night", startTime: "23:00", endTime: "07:00" },
  off: { label: "Day off", startTime: "", endTime: "" },
  custom: { label: "Custom", startTime: "09:00", endTime: "17:00" }
};

const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RX = /^([01]\d|2[0-3]):[0-5]\d$/;

const isValidDateString = (value) => {
  if (typeof value !== "string" || !DATE_RX.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
};

const isValidTime = (value) => typeof value === "string" && TIME_RX.test(value);

const addDays = (dateString, days) => {
  const [y, m, d] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
};

const daysBetween = (from, to) => {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000
  );
};

// Returns the final { type, startTime, endTime } or { error }.
const resolveShift = ({ type, startTime, endTime }) => {
  if (!Object.prototype.hasOwnProperty.call(SHIFT_TYPES, type)) {
    return { error: "Invalid shift type." };
  }

  if (type === "off") return { type, startTime: "", endTime: "" };

  if (type !== "custom") {
    const preset = SHIFT_TYPES[type];
    return { type, startTime: preset.startTime, endTime: preset.endTime };
  }

  if (!isValidTime(startTime) || !isValidTime(endTime)) {
    return { error: "Please enter a valid start and end time (HH:MM)." };
  }

  if (startTime === endTime) {
    return { error: "Start and end time cannot be the same." };
  }

  return { type, startTime, endTime };
};

// Length of a shift in hours. A shift that ends "earlier" than it starts
// runs past midnight (e.g. 23:00 -> 07:00 = 8 hours).
const shiftHours = (startTime, endTime) => {
  if (!isValidTime(startTime) || !isValidTime(endTime)) return 0;
  const toMinutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  let diff = toMinutes(endTime) - toMinutes(startTime);
  if (diff <= 0) diff += 24 * 60;
  return Math.round((diff / 60) * 100) / 100;
};

module.exports = {
  SHIFT_TYPES,
  isValidDateString,
  isValidTime,
  addDays,
  daysBetween,
  resolveShift,
  shiftHours
};
