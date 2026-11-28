const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Notification recipient is required"]
    },

    title: {
      type: String,
      required: [true, "Notification title is required"],
      trim: true,
      maxlength: [100, "Title cannot exceed 100 characters"]
    },

    message: {
      type: String,
      required: [true, "Notification message is required"],
      trim: true,
      maxlength: [500, "Message cannot exceed 500 characters"]
    },

    type: {
      type: String,
      enum: [
        "reservation",
        "payment",
        "housekeeping",
        "maintenance",
        "service",
        "feedback",
        "system",
        "other"
      ],
      default: "system"
    },

    priority: {
      type: String,
      enum: ["normal", "critical"],
      default: "normal"
    },

    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },

    relatedModel: {
      type: String,
      enum: [
        "Reservation",
        "Payment",
        "HousekeepingTask",
        "MaintenanceRequest",
        "ServiceRequest",
        "Feedback",
        "Stay",
        "RateSuggestion"
      ],
      default: null
    },

    isRead: {
      type: Boolean,
      default: false
    },

    readAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

notificationSchema.index({ recipient: 1, isRead: 1 });
notificationSchema.index({ recipient: 1, priority: 1 });
notificationSchema.index({ createdAt: -1 });

const Notification = mongoose.model(
  "Notification",
  notificationSchema
);

module.exports = Notification;