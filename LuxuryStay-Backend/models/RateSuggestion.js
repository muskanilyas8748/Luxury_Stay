const mongoose = require("mongoose");

const rateSuggestionSchema = new mongoose.Schema(
  {
    roomType: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "RoomType",
      required: [true, "Room type is required"]
    },

    currentPrice: {
      type: Number,
      required: [true, "Current price is required"],
      min: [0, "Current price cannot be negative"]
    },

    suggestedPrice: {
      type: Number,
      required: [true, "Suggested price is required"],
      min: [1, "Suggested price must be greater than zero"]
    },

    reason: {
      type: String,
      required: [true, "A reason is required"],
      trim: true,
      minlength: [5, "Reason must contain at least 5 characters"],
      maxlength: [500, "Reason cannot exceed 500 characters"]
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending"
    },

    suggestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    reviewedAt: {
      type: Date,
      default: null
    },

    reviewNote: {
      type: String,
      trim: true,
      maxlength: [500, "Review note cannot exceed 500 characters"],
      default: ""
    }
  },
  {
    timestamps: true
  }
);

rateSuggestionSchema.index({ status: 1, createdAt: -1 });
rateSuggestionSchema.index({ roomType: 1, status: 1 });

module.exports = mongoose.model("RateSuggestion", rateSuggestionSchema);