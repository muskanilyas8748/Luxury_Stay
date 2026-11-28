const mongoose = require("mongoose");

const guestSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Guest name is required"],
      trim: true,
      minlength: [2, "Name must contain at least 2 characters"],
      maxlength: [100, "Name cannot exceed 100 characters"]
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: undefined,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please enter a valid email address"
      ]
    },

    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true
    },

    address: {
      type: String,
      trim: true,
      default: ""
    },

    nationality: {
      type: String,
      trim: true,
      default: ""
    },

    preferences: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },

    notes: {
      type: String,
      trim: true,
      maxlength: [1000, "Notes cannot exceed 1000 characters"],
      default: ""
    },

    isBlocked: {
      type: Boolean,
      default: false
    },

    blockReason: {
      type: String,
      trim: true,
      maxlength: [300, "Block reason cannot exceed 300 characters"],
      default: ""
    },

    blockedAt: {
      type: Date,
      default: null
    },

    blockedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  {
    timestamps: true
  }
);

guestSchema.index(
  { email: 1 },
  {
    unique: true,
    sparse: true
  }
);

guestSchema.index({ name: 1 });
guestSchema.index({ phone: 1 });
guestSchema.index({ isBlocked: 1 });

const Guest = mongoose.model("Guest", guestSchema);

module.exports = Guest;