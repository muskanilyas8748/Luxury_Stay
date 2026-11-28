const mongoose = require("mongoose");
const Coupon = require("../models/Coupon");
const Reservation = require("../models/Reservation");
const Guest = require("../models/Guest");
const {
  normalizeCode,
  couponStatus,
  validateCoupon
} = require("../utils/couponEngine");

const NUMBER_FIELDS = [
  "value",
  "maxDiscount",
  "minNights",
  "minAmount",
  "usageLimit",
  "perGuestLimit"
];

const toDate = (value) => (value === null || value === "" ? null : new Date(value));

const buildData = (body = {}) => {
  const data = {};

  if (body.code !== undefined) data.code = normalizeCode(body.code);
  if (body.title !== undefined) data.title = String(body.title).trim();
  if (body.description !== undefined) {
    data.description = String(body.description).trim();
  }
  if (body.discountType !== undefined) data.discountType = body.discountType;

  NUMBER_FIELDS.forEach((key) => {
    if (body[key] !== undefined && body[key] !== "") data[key] = Number(body[key]);
  });

  if (body.validFrom !== undefined) data.validFrom = toDate(body.validFrom);
  if (body.validTo !== undefined) data.validTo = toDate(body.validTo);

  if (body.isActive !== undefined) {
    data.isActive = body.isActive === true || body.isActive === "true";
  }

  if (body.showToGuests !== undefined) {
    data.showToGuests = body.showToGuests === true || body.showToGuests === "true";
  }

  return data;
};

const checkRules = (d) => {
  if (!["percent", "fixed"].includes(d.discountType)) {
    return "Discount type must be percent or fixed.";
  }

  if (!Number.isFinite(d.value) || d.value <= 0) {
    return "Discount value must be greater than zero.";
  }

  if (d.discountType === "percent" && d.value > 100) {
    return "Percentage discount cannot exceed 100.";
  }

  for (const key of NUMBER_FIELDS) {
    if (d[key] !== undefined && (!Number.isFinite(d[key]) || d[key] < 0)) {
      return "Numbers cannot be negative.";
    }
  }

  const from = d.validFrom ? new Date(d.validFrom) : null;
  const to = d.validTo ? new Date(d.validTo) : null;

  if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) {
    return "Please enter valid dates.";
  }

  if (from && to && to < from) {
    return "The end date must be after the start date.";
  }

  return null;
};

const withStatus = (coupon) => ({ ...coupon, status: couponStatus(coupon) });

// Bookings and total discount given per coupon code (cancelled / no-show
// bookings are not counted).
const usageByCode = async () => {
  const rows = await Reservation.aggregate([
    {
      $match: {
        couponCode: { $nin: ["", null] },
        status: { $nin: ["cancelled", "no_show"] }
      }
    },
    {
      $group: {
        _id: "$couponCode",
        bookings: { $sum: 1 },
        discountGiven: { $sum: "$discountAmount" },
        revenue: { $sum: "$totalAmount" }
      }
    }
  ]);

  return new Map(rows.map((row) => [row._id, row]));
};

const getCoupons = async (req, res, next) => {
  try {
    const [rows, usage] = await Promise.all([
      Coupon.find().sort({ createdAt: -1 }).lean(),
      usageByCode()
    ]);

    const coupons = rows.map((coupon) => {
      const used = usage.get(coupon.code);

      return {
        ...withStatus(coupon),
        bookings: used ? used.bookings : 0,
        discountGiven: used ? used.discountGiven : 0,
        revenue: used ? used.revenue : 0
      };
    });

    const stats = {
      total: coupons.length,
      active: coupons.filter((c) => c.status === "active").length,
      redemptions: coupons.reduce((sum, c) => sum + (c.usedCount || 0), 0),
      discountGiven: coupons.reduce((sum, c) => sum + (c.discountGiven || 0), 0),
      revenue: coupons.reduce((sum, c) => sum + (c.revenue || 0), 0),
      expiringSoon: coupons.filter((c) => {
        if (c.status !== "active" || !c.validTo) return false;
        const days = (new Date(c.validTo) - Date.now()) / 86400000;
        return days <= 7;
      }).length
    };

    res.json({ success: true, stats, coupons });
  } catch (error) {
    next(error);
  }
};

const createCoupon = async (req, res, next) => {
  try {
    const data = buildData(req.body);

    if (!data.code) {
      return res.status(400).json({ success: false, message: "Coupon code is required." });
    }

    const problem = checkRules(data);
    if (problem) return res.status(400).json({ success: false, message: problem });

    const coupon = await Coupon.create({
      ...data,
      createdBy: req.user.id,
      updatedBy: req.user.id
    });

    res.status(201).json({
      success: true,
      message: "Coupon created.",
      coupon: withStatus(coupon.toObject())
    });
  } catch (error) {
    next(error);
  }
};

const updateCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findById(req.params.id);

    if (!coupon) {
      return res.status(404).json({ success: false, message: "Coupon not found." });
    }

    const data = buildData(req.body);
    const problem = checkRules({ ...coupon.toObject(), ...data });

    if (problem) return res.status(400).json({ success: false, message: problem });

    coupon.set(data);
    coupon.updatedBy = req.user.id;
    await coupon.save();

    res.json({
      success: true,
      message: "Coupon updated.",
      coupon: withStatus(coupon.toObject())
    });
  } catch (error) {
    next(error);
  }
};

const deleteCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findByIdAndDelete(req.params.id);

    if (!coupon) {
      return res.status(404).json({ success: false, message: "Coupon not found." });
    }

    res.json({ success: true, message: "Coupon deleted." });
  } catch (error) {
    next(error);
  }
};

// Makes a copy of a coupon (disabled, with a new code) so the manager can
// quickly start a similar offer.
const duplicateCoupon = async (req, res, next) => {
  try {
    const source = await Coupon.findById(req.params.id).lean();

    if (!source) {
      return res.status(404).json({ success: false, message: "Coupon not found." });
    }

    const base = source.code.replace(/-COPY\d*$/, "").slice(0, 14);
    let code = `${base}-COPY`;
    let attempt = 1;

    while (await Coupon.exists({ code })) {
      attempt += 1;
      code = `${base}-COPY${attempt}`;
    }

    const copy = await Coupon.create({
      code,
      title: source.title,
      description: source.description,
      discountType: source.discountType,
      value: source.value,
      maxDiscount: source.maxDiscount,
      minNights: source.minNights,
      minAmount: source.minAmount,
      validFrom: source.validFrom,
      validTo: source.validTo,
      usageLimit: source.usageLimit,
      perGuestLimit: source.perGuestLimit,
      isActive: false,
      showToGuests: false,
      createdBy: req.user.id,
      updatedBy: req.user.id
    });

    res.status(201).json({
      success: true,
      message: `Coupon duplicated as ${copy.code} (disabled).`,
      coupon: withStatus(copy.toObject())
    });
  } catch (error) {
    next(error);
  }
};

// Enable, disable, publish, hide or delete many coupons in one request.
const BULK_ACTIONS = {
  enable: { $set: { isActive: true } },
  disable: { $set: { isActive: false } },
  publish: { $set: { showToGuests: true } },
  unpublish: { $set: { showToGuests: false } }
};

const bulkCoupons = async (req, res, next) => {
  try {
    const { action, ids } = req.body || {};

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "Select at least one coupon." });
    }

    if (ids.length > 200) {
      return res.status(400).json({ success: false, message: "Too many coupons selected." });
    }

    if (!ids.every((id) => mongoose.isValidObjectId(id))) {
      return res.status(400).json({ success: false, message: "Invalid coupon selection." });
    }

    if (action === "delete") {
      const result = await Coupon.deleteMany({ _id: { $in: ids } });

      return res.json({
        success: true,
        message: `${result.deletedCount} coupon(s) deleted.`,
        affected: result.deletedCount
      });
    }

    if (!BULK_ACTIONS[action]) {
      return res.status(400).json({ success: false, message: "Unknown bulk action." });
    }

    const result = await Coupon.updateMany(
      { _id: { $in: ids } },
      { ...BULK_ACTIONS[action], $set: { ...BULK_ACTIONS[action].$set, updatedBy: req.user.id } }
    );

    res.json({
      success: true,
      message: `${result.modifiedCount} coupon(s) updated.`,
      affected: result.modifiedCount
    });
  } catch (error) {
    next(error);
  }
};

// Recent bookings that used one coupon.
const getCouponUsage = async (req, res, next) => {
  try {
    const coupon = await Coupon.findById(req.params.id).lean();

    if (!coupon) {
      return res.status(404).json({ success: false, message: "Coupon not found." });
    }

    const reservations = await Reservation.find({ couponCode: coupon.code })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("guest", "name email")
      .populate("room", "roomNumber")
      .select(
        "reservationNumber guest room checkInDate checkOutDate status totalAmount discountAmount createdAt"
      )
      .lean();

    const counted = reservations.filter(
      (r) => !["cancelled", "no_show"].includes(r.status)
    );

    res.json({
      success: true,
      coupon: withStatus(coupon),
      summary: {
        bookings: counted.length,
        discountGiven: counted.reduce((sum, r) => sum + (r.discountAmount || 0), 0),
        revenue: counted.reduce((sum, r) => sum + (r.totalAmount || 0), 0)
      },
      reservations
    });
  } catch (error) {
    next(error);
  }
};

// Any logged-in user (guest or staff) can preview a discount.
const validateCouponCode = async (req, res, next) => {
  try {
    const subtotal = Number(req.body?.subtotal);
    const nights = Number(req.body?.nights) || 1;

    if (!Number.isFinite(subtotal) || subtotal < 0) {
      return res.status(400).json({ success: false, message: "A valid booking amount is required." });
    }

    // Guests are matched by email so the per-guest limit can be checked.
    let guestId = null;

    if (req.user?.role !== "guest" && mongoose.isValidObjectId(req.body?.guestId)) {
      // Staff pricing a booking for a guest.
      guestId = req.body.guestId;
    } else if (req.user?.email) {
      const guest = await Guest.findOne({
        email: String(req.user.email).toLowerCase()
      }).select("_id");

      guestId = guest ? guest._id : null;
    }

    const result = await validateCoupon(req.body?.code, {
      subtotal,
      nights,
      guestId
    });

    res.json({
      success: true,
      valid: result.valid,
      message: result.message,
      ...(result.valid && {
        code: result.coupon.code,
        title: result.coupon.title,
        discount: result.discount,
        finalTotal: result.finalTotal
      })
    });
  } catch (error) {
    next(error);
  }
};

// Public: coupons the admin chose to show. Active ones can be used now,
// "scheduled" ones start later (shown so guests can plan a future stay).
// Expired, disabled and used-up coupons are never returned. Usage counts and
// internal fields are hidden.
const getPublicOffers = async (req, res, next) => {
  try {
    const rows = await Coupon.find({ isActive: true, showToGuests: true })
      .sort({ createdAt: -1 })
      .lean();

    const offers = rows
      .map((c) => ({ coupon: c, status: couponStatus(c) }))
      .filter(({ status }) => status === "active" || status === "scheduled")
      .map(({ coupon: c, status }) => ({
        code: c.code,
        title: c.title || "",
        description: c.description || "",
        status,
        discountType: c.discountType,
        value: c.value,
        maxDiscount: c.maxDiscount || 0,
        minNights: c.minNights || 1,
        minAmount: c.minAmount || 0,
        validFrom: c.validFrom || null,
        validTo: c.validTo || null,
        spotsLeft: c.usageLimit > 0 ? Math.max(0, c.usageLimit - c.usedCount) : null
      }));

    res.json({ success: true, offers });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPublicOffers,
  getCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  duplicateCoupon,
  bulkCoupons,
  getCouponUsage,
  validateCouponCode
};