const mongoose = require("mongoose");

const maintenanceRequestSchema = new mongoose.Schema(
  {
    requestNumber: {
      type: String,
      required: [true, "Request number is required"],
      unique: true,
      trim: true
    },

    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      default: null
    },

    title: {
      type: String,
      required: [true, "Issue title is required"],
      trim: true,
      maxlength: [100, "Title cannot exceed 100 characters"]
    },

    description: {
      type: String,
      required: [true, "Issue description is required"],
      trim: true
    },

    category: {
      type: String,
      enum: [
        "electrical",
        "plumbing",
        "air_conditioning",
        "furniture",
        "appliance",
        "internet",
        "other"
      ],
      default: "other"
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

    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    reportedByRole: {
      type: String,
      enum: [
        "admin",
        "manager",
        "receptionist",
        "housekeeping",
        "maintenance",
        "guest"
      ],
      default: null
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    reportedAt: {
      type: Date,
      default: Date.now
    },

    acceptedAt: {
      type: Date,
      default: null
    },

    startedAt: {
      type: Date,
      default: null
    },

    completedAt: {
      type: Date,
      default: null
    },

    estimatedCost: {
      type: Number,
      default: 0,
      min: [0, "Estimated cost cannot be negative"]
    },

    actualCost: {
      type: Number,
      default: 0,
      min: [0, "Actual cost cannot be negative"]
    },

    notes: {
      type: String,
      trim: true,
      default: ""
    },

    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: [1000, "Resolution notes cannot exceed 1000 characters"],
      default: ""
    },

    // Filled when the request was triaged by the Groq AI dispatcher
    ai: {
      type: new mongoose.Schema(
        {
          triaged: { type: Boolean, default: true },
          source: { type: String, enum: ["ai", "rules"], default: "ai" },
          safetyRisk: { type: Boolean, default: false },
          estimatedHours: { type: Number, default: 1 },
          skills: { type: [String], default: [] },
          reasoning: { type: String, default: "" },
          confidence: { type: Number, default: 0 },
          autoAssigned: { type: Boolean, default: false }
        },
        { _id: false }
      ),
      default: null
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Display label for the UI. Stored values stay the same
// (pending, assigned, in_progress, completed, cancelled).
const STATUS_LABELS = {
  pending: "Pending",
  assigned: "Assigned",
  in_progress: "In Progress",
  completed: "Resolved",
  cancelled: "Cancelled"
};

maintenanceRequestSchema.virtual("statusLabel").get(function () {
  return STATUS_LABELS[this.status] || this.status;
});

maintenanceRequestSchema.index({ requestNumber: 1 }, { unique: true });
maintenanceRequestSchema.index({ room: 1 });
maintenanceRequestSchema.index({ assignedTo: 1 });
maintenanceRequestSchema.index({ status: 1 });
maintenanceRequestSchema.index({ priority: 1 });

const MaintenanceRequest = mongoose.model(
  "MaintenanceRequest",
  maintenanceRequestSchema
);

module.exports = MaintenanceRequest;