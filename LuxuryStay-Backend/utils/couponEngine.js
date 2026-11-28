const Coupon = require("../models/Coupon");

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const normalizeCode = (code) => String(code || "").trim().toUpperCase();

const couponStatus = (coupon, now = new Date()) => {
  if (!coupon.isActive) return "disabled";

  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return "exhausted";
  }

  if (coupon.validTo && new Date(coupon.validTo) < now) return "expired";
  if (coupon.validFrom && new Date(coupon.validFrom) > now) return "scheduled";

  return "active";
};

const computeDiscount = (coupon, subtotal) => {
  let discount =
    coupon.discountType === "percent"
      ? (subtotal * coupon.value) / 100
      : coupon.value;

  if (coupon.discountType === "percent" && coupon.maxDiscount > 0) {
    discount = Math.min(discount, coupon.maxDiscount);
  }

  return round2(Math.max(0, Math.min(discount, subtotal)));
};

const STATUS_MESSAGES = {
  disabled: "This promo code is not active.",
  exhausted: "This promo code has reached its usage limit.",
  expired: "This promo code has expired.",
  scheduled: "This promo code is not valid yet."
};

// Checks a code against a booking. Never throws for a "bad code" - it returns
// { valid: false, message } so the screen can show the reason.
const validateCoupon = async (rawCode, { subtotal, nights, guestId = null }) => {
  const code = normalizeCode(rawCode);

  if (!code) return { valid: false, message: "Please enter a promo code." };

  const coupon = await Coupon.findOne({ code });

  if (!coupon) return { valid: false, message: "This promo code is not valid." };

  const status = couponStatus(coupon);

  if (status !== "active") {
    return { valid: false, message: STATUS_MESSAGES[status] };
  }

  if (nights < coupon.minNights) {
    return {
      valid: false,
      message: `This code needs a stay of at least ${coupon.minNights} night(s).`
    };
  }

  if (subtotal < coupon.minAmount) {
    return {
      valid: false,
      message: `This code needs a booking of at least ${coupon.minAmount}.`
    };
  }

  // Per-guest limit: counts this guest's earlier (not cancelled) bookings.
  if (coupon.perGuestLimit > 0 && guestId) {
    const Reservation = require("../models/Reservation");

    const usedByGuest = await Reservation.countDocuments({
      guest: guestId,
      couponCode: coupon.code,
      status: { $nin: ["cancelled", "no_show"] }
    });

    if (usedByGuest >= coupon.perGuestLimit) {
      return {
        valid: false,
        message:
          coupon.perGuestLimit === 1
            ? "You have already used this promo code."
            : `This promo code can be used only ${coupon.perGuestLimit} times per guest.`
      };
    }
  }

  const discount = computeDiscount(coupon, subtotal);

  return {
    valid: true,
    coupon,
    discount,
    finalTotal: round2(subtotal - discount),
    message: "Promo code applied."
  };
};

// Atomically uses one redemption. Returns null if the limit was just reached.
const redeemCoupon = (id) =>
  Coupon.findOneAndUpdate(
    {
      _id: id,
      isActive: true,
      $or: [
        { usageLimit: 0 },
        { $expr: { $lt: ["$usedCount", "$usageLimit"] } }
      ]
    },
    { $inc: { usedCount: 1 } },
    { new: true }
  );

// Gives the redemption back when the booking could not be saved.
const releaseCoupon = (id) =>
  Coupon.updateOne({ _id: id, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });

module.exports = {
  normalizeCode,
  couponStatus,
  computeDiscount,
  validateCoupon,
  redeemCoupon,
  releaseCoupon
};
