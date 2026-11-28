const mongoose = require("mongoose");

const serviceRequestSchema = new mongoose.Schema(
  {
    requestNumber: {
      type: String,
      required: [true, "Request number is required"],
      unique: true,
      trim: true
    },

    guest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Guest",
      required: [true, "Guest is required"]
    },

    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      default: null
    },

    stay: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Stay",
      default: null
    },

    serviceType: {
      type: String,
      enum: [
        "room_service",
        "food_order",
        "laundry",
        "airport_pickup",
        "wake_up_call",
        "spa",
        "extra_bed",
        "other"
      ],
      required: [true, "Service type is required"]
    },

    description: {
      type: String,
      trim: true,
      default: ""
    },

    quantity: {
      type: Number,
      default: 1,
      min: [1, "Quantity must be at least 1"]
    },

    price: {
      type: Number,
      default: 0,
      min: [0, "Price cannot be negative"]
    },

    totalAmount: {
      type: Number,
      default: 0,
      min: [0, "Total amount cannot be negative"]
    },

    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium"
    },

    status: {
      type: String,
      enum: [
        "pending",
        "accepted",
        "in_progress",
        "completed",
        "cancelled"
      ],
      default: "pending"
    },

    requestedAt: {
      type: Date,
      default: Date.now
    },

    completedAt: {
      type: Date,
      default: null
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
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

serviceRequestSchema.index({ requestNumber: 1 }, { unique: true });
serviceRequestSchema.index({ guest: 1 });
serviceRequestSchema.index({ room: 1 });
serviceRequestSchema.index({ stay: 1 });
serviceRequestSchema.index({ status: 1 });
serviceRequestSchema.index({ serviceType: 1 });

const ServiceRequest = mongoose.model(
  "ServiceRequest",
  serviceRequestSchema
);

module.exports = ServiceRequest;