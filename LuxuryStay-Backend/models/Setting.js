const mongoose = require("mongoose");
const {
  NOTIFICATION_TYPES,
  RULE_ROLES,
  DEFAULT_NOTIFICATION_RULES
} = require("../utils/notificationRules");

const notificationRuleShape = {};
NOTIFICATION_TYPES.forEach((type) => {
  notificationRuleShape[type] = {
    enabled: { type: Boolean, default: true },
    roles: {
      type: [{ type: String, enum: RULE_ROLES }],
      default: DEFAULT_NOTIFICATION_RULES[type].roles
    }
  };
});

const taxSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Tax name is required"],
      trim: true,
      maxlength: [50, "Tax name cannot exceed 50 characters"]
    },
    percentage: {
      type: Number,
      required: [true, "Tax percentage is required"],
      min: [0, "Tax cannot be negative"],
      max: [100, "Tax cannot exceed 100 percent"]
    },
    isActive: { type: Boolean, default: true }
  },
  { _id: true }
);

const settingSchema = new mongoose.Schema(
  {
    hotelName: {
      type: String,
      required: [true, "Hotel name is required"],
      trim: true,
      default: "LuxuryStay Hospitality"
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: ""
    },

    phone: {
      type: String,
      trim: true,
      default: ""
    },

    address: {
      type: String,
      trim: true,
      default: ""
    },

    currency: {
      type: String,
      default: "PKR",
      uppercase: true,
      trim: true
    },

    taxPercentage: {
      type: Number,
      default: 0,
      min: [0, "Tax cannot be negative"],
      max: [100, "Tax cannot exceed 100 percent"]
    },

    // Individual taxes (GST, service charge, ...). taxPercentage above is kept
    // equal to the sum of the active taxes, so billing code keeps working.
    taxes: {
      type: [taxSchema],
      default: []
    },

    // Admin controlled notification rules (see utils/notificationRules.js)
    notificationRules: notificationRuleShape,

    checkInTime: {
      type: String,
      default: "14:00"
    },

    checkOutTime: {
      type: String,
      default: "12:00"
    },

    cancellationPolicy: {
      type: String,
      trim: true,
      default: ""
    },
    bookingPolicy: {
      type: String,
      trim: true,
      default: ""
    },
    minNights: {
      type: Number,
      default: 1,
      min: [1, "Minimum nights must be at least 1"],
      max: [365, "Minimum nights cannot exceed 365"]
    },
    maxNights: {
      type: Number,
      default: 60,
      min: [1, "Maximum nights must be at least 1"],
      max: [365, "Maximum nights cannot exceed 365"]
    },
    maxAdvanceBookingDays: {
      type: Number,
      default: 365,
      min: [1, "Advance booking days must be at least 1"],
      max: [1095, "Advance booking days cannot exceed 1095"]
    },
    allowSameDayBooking: {
      type: Boolean,
      default: true
    },
    freeCancellationHours: {
      type: Number,
      default: 24,
      min: [0, "Free cancellation hours cannot be negative"],
      max: [8760, "Free cancellation hours cannot exceed 8760"]
    },
    cancellationFeePercentage: {
      type: Number,
      default: 0,
      min: [0, "Cancellation fee cannot be negative"],
      max: [100, "Cancellation fee cannot exceed 100 percent"]
    },
    allowLateCancellation: {
      type: Boolean,
      default: true
    },

    // true  = online (website) bookings are confirmed immediately and the
    //         guest gets the confirmation email + notification at once.
    // false = online bookings stay "pending" until a receptionist confirms.
    autoConfirmOnlineBookings: {
      type: Boolean,
      default: true
    },

    website: {
      type: String,
      trim: true,
      default: ""
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  {
    timestamps: true
  }
);

const Setting = mongoose.model("Setting", settingSchema);

module.exports = Setting;