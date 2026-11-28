const mongoose = require("mongoose");

const staySchema = new mongoose.Schema(
  {
    reservation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Reservation",
      required: [true, "Reservation is required"],
      unique: true
    },

    guest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Guest",
      required: [true, "Guest is required"]
    },

    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: [true, "Room is required"]
    },

    actualCheckIn: {
      type: Date,
      default: null
    },

    actualCheckOut: {
      type: Date,
      default: null
    },

    numberOfGuests: {
      type: Number,
      required: [true, "Number of guests is required"],
      min: [1, "At least one guest is required"]
    },

    status: {
      type: String,
      enum: [
        "scheduled",
        "checked_in",
        "checked_out",
        "cancelled"
      ],
      default: "scheduled"
    },

    checkedInBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    checkedOutBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    keyNumber: {
      type: String,
      trim: true,
      maxlength: [50, "Key number cannot exceed 50 characters"],
      default: ""
    },

    keysIssued: {
      type: Number,
      min: [0, "Keys issued cannot be negative"],
      default: 0
    },

    keyIssuedAt: {
      type: Date,
      default: null
    },

    keyIssuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    keyReturnedAt: {
      type: Date,
      default: null
    },

    earlyCheckIn: {
      type: Boolean,
      default: false
    },

    lateCheckOut: {
      type: Boolean,
      default: false
    },

    notes: {
      type: String,
      trim: true,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

staySchema.index({ guest: 1 });
staySchema.index({ room: 1 });
staySchema.index({ status: 1 });
staySchema.index({ actualCheckIn: 1 });

const Stay = mongoose.model("Stay", staySchema);

module.exports = Stay;