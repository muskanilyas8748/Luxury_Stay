const mongoose = require("mongoose");

const housekeepingTaskSchema = new mongoose.Schema(
  {
    taskNumber: {
      type: String,
      required: [true, "Task number is required"],
      unique: true,
      trim: true
    },

    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: [true, "Room is required"]
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    taskType: {
      type: String,
      enum: [
        "room_cleaning",
        "deep_cleaning",
        "bed_sheet_change",
        "bathroom_cleaning",
        "maintenance_cleaning",
        "other"
      ],
      default: "room_cleaning"
    },

    description: {
      type: String,
      trim: true,
      default: ""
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
        "assigned",
        "in_progress",
        "completed",
        "cancelled"
      ],
      default: "pending"
    },

    scheduledDate: {
      type: Date,
      default: Date.now
    },

    startedAt: {
      type: Date,
      default: null
    },

    completedAt: {
      type: Date,
      default: null
    },

    createdBy: {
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

housekeepingTaskSchema.index({ taskNumber: 1 }, { unique: true });
housekeepingTaskSchema.index({ room: 1 });
housekeepingTaskSchema.index({ assignedTo: 1 });
housekeepingTaskSchema.index({ status: 1 });
housekeepingTaskSchema.index({ scheduledDate: 1 });

const HousekeepingTask = mongoose.model(
  "HousekeepingTask",
  housekeepingTaskSchema
);

module.exports = HousekeepingTask;