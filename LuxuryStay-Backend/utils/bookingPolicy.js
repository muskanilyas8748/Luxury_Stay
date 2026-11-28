const Setting = require("../models/Setting");

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const DEFAULT_POLICY = {
  minNights: 1,
  maxNights: 60,
  maxAdvanceBookingDays: 365,
  allowSameDayBooking: true,
  freeCancellationHours: 24,
  cancellationFeePercentage: 0,
  allowLateCancellation: true,
  autoConfirmOnlineBookings: true,
  checkInTime: "14:00",
  checkOutTime: "12:00",
  currency: "PKR",
  bookingPolicy: "",
  cancellationPolicy: ""
};

const getBookingPolicy = async () => {
  const settings = await Setting.findOne().lean();

  const policy = { ...DEFAULT_POLICY };

  if (settings) {
    Object.keys(DEFAULT_POLICY).forEach((key) => {
      if (settings[key] !== undefined && settings[key] !== null) {
        policy[key] = settings[key];
      }
    });
  }

  return policy;
};

const validateBookingAgainstPolicy = ({
  checkIn,
  nights,
  policy,
  isGuestBooking = false,
  now = new Date()
}) => {
  if (nights < policy.minNights) {
    return `Minimum stay is ${policy.minNights} night(s).`;
  }

  if (nights > policy.maxNights) {
    return `You can book a maximum of ${policy.maxNights} nights at a time.`;
  }

  if (!isGuestBooking) {
    return null;
  }

  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );

  if (!policy.allowSameDayBooking && checkIn.getTime() < todayUtc + DAY_MS) {
    return "Same-day bookings are not allowed. Please choose a later check-in date.";
  }

  if (checkIn.getTime() > now.getTime() + policy.maxAdvanceBookingDays * DAY_MS) {
    return `Bookings can only be made up to ${policy.maxAdvanceBookingDays} days in advance.`;
  }

  return null;
};

const calculateCancellationTerms = (
  reservation,
  policy,
  now = new Date()
) => {
  const hoursBeforeCheckIn = Number(
    ((new Date(reservation.checkInDate).getTime() - now.getTime()) / HOUR_MS).toFixed(2)
  );

  const isLate = hoursBeforeCheckIn < policy.freeCancellationHours;

  const fee = isLate
    ? Number(
        ((Number(reservation.totalAmount) * policy.cancellationFeePercentage) / 100).toFixed(2)
      )
    : 0;

  return {
    hoursBeforeCheckIn,
    freeCancellationHours: policy.freeCancellationHours,
    isLateCancellation: isLate,
    cancellationFeePercentage: isLate ? policy.cancellationFeePercentage : 0,
    cancellationFee: fee,
    canCancelOnline: !(isLate && !policy.allowLateCancellation),
    currency: policy.currency
  };
};

module.exports = {
  DEFAULT_POLICY,
  getBookingPolicy,
  validateBookingAgainstPolicy,
  calculateCancellationTerms
};