const mongoose = require("mongoose");
const Setting = require("../models/Setting");
const {
  DEFAULT_NOTIFICATION_RULES,
  normalizeRules,
  validateRulesInput,
  invalidateRulesCache
} = require("../utils/notificationRules");

const round2 = (n) => Math.round(n * 100) / 100;

const sumActiveTaxes = (taxes) =>
  round2(
    taxes
      .filter((t) => t.isActive !== false)
      .reduce((total, t) => total + Number(t.percentage || 0), 0)
  );

const getDefaultSettings = () => ({
  hotelName: process.env.HOTEL_NAME || "LuxuryStay Hospitality",
  email: "",
  phone: "",
  address: "",
  currency: process.env.HOTEL_CURRENCY || "PKR",
  taxPercentage: 0,
  taxes: [],
  notificationRules: JSON.parse(JSON.stringify(DEFAULT_NOTIFICATION_RULES)),
  checkInTime: "14:00",
  checkOutTime: "12:00",
  cancellationPolicy: "",
  bookingPolicy: "",
  minNights: 1,
  maxNights: 60,
  maxAdvanceBookingDays: 365,
  allowSameDayBooking: true,
  freeCancellationHours: 24,
  cancellationFeePercentage: 0,
  allowLateCancellation: true,
  autoConfirmOnlineBookings: true,
  website: ""
});

const getSettings = async (req, res, next) => {
  try {
    let settings = await Setting.findOne();

    if (!settings) {
      settings = await Setting.create(
        getDefaultSettings()
      );
    }

    return res.status(200).json({
      success: true,
      message: "Hotel settings fetched successfully.",
      settings
    });

  } catch (error) {
    next(error);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const {
      hotelName,
      email,
      phone,
      address,
      currency,
      taxPercentage,
      checkInTime,
      checkOutTime,
      cancellationPolicy,
      bookingPolicy,
      allowSameDayBooking,
      allowLateCancellation,
      autoConfirmOnlineBookings,
      website
    } = req.body || {};

    const updates = {};

    if (hotelName !== undefined) {
      if (
        typeof hotelName !== "string" ||
        hotelName.trim().length < 2 ||
        hotelName.trim().length > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Hotel name must contain 2 to 100 characters."
        });
      }

      updates.hotelName = hotelName.trim();
    }

    if (email !== undefined) {
      if (
        typeof email !== "string" ||
        (
          email.trim() !== "" &&
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid hotel email."
        });
      }

      updates.email = email.trim().toLowerCase();
    }

    if (phone !== undefined) {
      if (
        typeof phone !== "string" ||
        phone.trim().length > 30
      ) {
        return res.status(400).json({
          success: false,
          message: "Phone must be a valid string of maximum 30 characters."
        });
      }

      updates.phone = phone.trim();
    }

    if (address !== undefined) {
      if (
        typeof address !== "string" ||
        address.trim().length > 500
      ) {
        return res.status(400).json({
          success: false,
          message: "Address must be a string of maximum 500 characters."
        });
      }

      updates.address = address.trim();
    }

    if (currency !== undefined) {
      if (
        typeof currency !== "string" ||
        !/^[A-Za-z]{3}$/.test(currency.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Currency must be a valid three-letter code, e.g. PKR or USD."
        });
      }

      updates.currency = currency.trim().toUpperCase();
    }

    if (taxPercentage !== undefined) {
      const tax = Number(taxPercentage);

      if (
        !Number.isFinite(tax) ||
        tax < 0 ||
        tax > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Tax percentage must be between 0 and 100."
        });
      }

      updates.taxPercentage = tax;
      updates.taxes = tax > 0 ? [{ name: "Tax", percentage: tax, isActive: true }] : [];
    }

    if (checkInTime !== undefined) {
      if (
        typeof checkInTime !== "string" ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(checkInTime)
      ) {
        return res.status(400).json({
          success: false,
          message: "Check-in time must use HH:MM format."
        });
      }

      updates.checkInTime = checkInTime;
    }

    if (checkOutTime !== undefined) {
      if (
        typeof checkOutTime !== "string" ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(checkOutTime)
      ) {
        return res.status(400).json({
          success: false,
          message: "Check-out time must use HH:MM format."
        });
      }

      updates.checkOutTime = checkOutTime;
    }

    if (cancellationPolicy !== undefined) {
      if (
        typeof cancellationPolicy !== "string" ||
        cancellationPolicy.trim().length > 2000
      ) {
        return res.status(400).json({
          success: false,
          message: "Cancellation policy cannot exceed 2000 characters."
        });
      }

      updates.cancellationPolicy = cancellationPolicy.trim();
    }

    if (website !== undefined) {
      if (
        typeof website !== "string" ||
        (
          website.trim() !== "" &&
          !/^https?:\/\/.+/i.test(website.trim())
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Website must be a valid HTTP or HTTPS URL."
        });
      }

      updates.website = website.trim();
    }

    if (bookingPolicy !== undefined) {
      if (
        typeof bookingPolicy !== "string" ||
        bookingPolicy.trim().length > 2000
      ) {
        return res.status(400).json({
          success: false,
          message: "Booking policy cannot exceed 2000 characters."
        });
      }

      updates.bookingPolicy = bookingPolicy.trim();
    }

    const numberRules = {
      minNights: {
        label: "Minimum nights",
        min: 1,
        max: 365,
        integer: true
      },
      maxNights: {
        label: "Maximum nights",
        min: 1,
        max: 365,
        integer: true
      },
      maxAdvanceBookingDays: {
        label: "Advance booking days",
        min: 1,
        max: 1095,
        integer: true
      },
      freeCancellationHours: {
        label: "Free cancellation hours",
        min: 0,
        max: 8760,
        integer: true
      },
      cancellationFeePercentage: {
        label: "Cancellation fee percentage",
        min: 0,
        max: 100,
        integer: false
      }
    };

    const body = req.body || {};

    for (const [field, rule] of Object.entries(numberRules)) {
      if (body[field] === undefined) {
        continue;
      }

      const value = Number(body[field]);

      if (
        !Number.isFinite(value) ||
        value < rule.min ||
        value > rule.max ||
        (rule.integer && !Number.isInteger(value))
      ) {
        return res.status(400).json({
          success: false,
          message: `${rule.label} must be ${
            rule.integer ? "a whole number" : "a number"
          } between ${rule.min} and ${rule.max}.`
        });
      }

      updates[field] = value;
    }

    if (allowSameDayBooking !== undefined) {
      if (typeof allowSameDayBooking !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "allowSameDayBooking must be true or false."
        });
      }

      updates.allowSameDayBooking = allowSameDayBooking;
    }

    if (allowLateCancellation !== undefined) {
      if (typeof allowLateCancellation !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "allowLateCancellation must be true or false."
        });
      }

      updates.allowLateCancellation = allowLateCancellation;
    }

    if (autoConfirmOnlineBookings !== undefined) {
      if (typeof autoConfirmOnlineBookings !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "autoConfirmOnlineBookings must be true or false."
        });
      }

      updates.autoConfirmOnlineBookings = autoConfirmOnlineBookings;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide at least one setting to update."
      });
    }

    let settings = await Setting.findOne();

    const finalMinNights =
      updates.minNights ?? settings?.minNights ?? 1;
    const finalMaxNights =
      updates.maxNights ?? settings?.maxNights ?? 60;

    if (finalMinNights > finalMaxNights) {
      return res.status(400).json({
        success: false,
        message: "Minimum nights cannot be more than maximum nights."
      });
    }

    if (!settings) {
      settings = await Setting.create({
        ...getDefaultSettings(),
        ...updates,
        updatedBy: req.user.id
      });

    } else {
      Object.assign(settings, updates);

      settings.updatedBy = req.user.id;

      await settings.save();
    }

    invalidateRulesCache();

    return res.status(200).json({
      success: true,
      message: "Hotel settings updated successfully.",
      settings
    });

  } catch (error) {
    next(error);
  }
};

const resetSettings = async (req, res, next) => {
  try {
    let settings = await Setting.findOne();

    if (!settings) {
      settings = await Setting.create({
        ...getDefaultSettings(),
        updatedBy: req.user.id
      });

    } else {
      Object.assign(
        settings,
        getDefaultSettings()
      );

      settings.updatedBy = req.user.id;

      await settings.save();
    }

    invalidateRulesCache();

    return res.status(200).json({
      success: true,
      message: "Hotel settings reset successfully.",
      settings
    });

  } catch (error) {
    next(error);
  }
};

// ---------- Taxes ----------
const getTaxes = async (req, res, next) => {
  try {
    const settings = await Setting.findOne().select("taxes taxPercentage").lean();

    return res.status(200).json({
      success: true,
      message: "Taxes fetched successfully.",
      taxes: (settings && settings.taxes) || [],
      totalTaxPercentage: (settings && settings.taxPercentage) || 0
    });
  } catch (error) {
    next(error);
  }
};

// Replaces the whole tax list: { taxes: [{ name, percentage, isActive }] }
const updateTaxes = async (req, res, next) => {
  try {
    const { taxes } = req.body || {};

    if (!Array.isArray(taxes) || taxes.length > 10) {
      return res.status(400).json({
        success: false,
        message: "taxes must be a list of at most 10 items."
      });
    }

    const clean = [];
    const names = new Set();

    for (const item of taxes) {
      const name = typeof item?.name === "string" ? item.name.trim() : "";
      const percentage = Number(item?.percentage);

      if (name.length < 2 || name.length > 50) {
        return res.status(400).json({
          success: false,
          message: "Each tax needs a name of 2 to 50 characters."
        });
      }

      if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
        return res.status(400).json({
          success: false,
          message: `Tax "${name}" must have a percentage between 0 and 100.`
        });
      }

      if (item.isActive !== undefined && typeof item.isActive !== "boolean") {
        return res.status(400).json({
          success: false,
          message: `Tax "${name}": isActive must be true or false.`
        });
      }

      if (names.has(name.toLowerCase())) {
        return res.status(400).json({
          success: false,
          message: `Tax "${name}" is listed more than once.`
        });
      }

      names.add(name.toLowerCase());
      clean.push({
        name,
        percentage: round2(percentage),
        isActive: item.isActive !== false
      });
    }

    const total = sumActiveTaxes(clean);

    if (total > 100) {
      return res.status(400).json({
        success: false,
        message: "Active taxes cannot add up to more than 100 percent."
      });
    }

    let settings = await Setting.findOne();

    if (!settings) {
      settings = new Setting(getDefaultSettings());
    }

    settings.taxes = clean;
    settings.taxPercentage = total;
    settings.updatedBy = req.user.id;
    await settings.save();

    return res.status(200).json({
      success: true,
      message: "Taxes updated successfully.",
      taxes: settings.taxes,
      totalTaxPercentage: settings.taxPercentage
    });
  } catch (error) {
    next(error);
  }
};

// ---------- Notification rules ----------
const getNotificationRules = async (req, res, next) => {
  try {
    const settings = await Setting.findOne().select("notificationRules").lean();

    return res.status(200).json({
      success: true,
      message: "Notification rules fetched successfully.",
      notificationRules: normalizeRules(settings && settings.notificationRules)
    });
  } catch (error) {
    next(error);
  }
};

// Body: { notificationRules: { maintenance: { enabled: true, roles: ["maintenance","manager"] } } }
const updateNotificationRules = async (req, res, next) => {
  try {
    const { error, rules } = validateRulesInput(req.body?.notificationRules);

    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    let settings = await Setting.findOne();

    if (!settings) {
      settings = new Setting(getDefaultSettings());
    }

    const current = normalizeRules(
      settings.notificationRules && settings.notificationRules.toObject
        ? settings.notificationRules.toObject()
        : settings.notificationRules
    );

    for (const [type, rule] of Object.entries(rules)) {
      Object.assign(current[type], rule);
    }

    settings.notificationRules = current;
    settings.markModified("notificationRules");
    settings.updatedBy = req.user.id;
    await settings.save();

    invalidateRulesCache();

    return res.status(200).json({
      success: true,
      message: "Notification rules updated successfully.",
      notificationRules: normalizeRules(current)
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSettings,
  updateSettings,
  resetSettings,
  getTaxes,
  updateTaxes,
  getNotificationRules,
  updateNotificationRules
};