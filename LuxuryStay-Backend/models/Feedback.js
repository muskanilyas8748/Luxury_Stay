const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
  {
    guest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Guest",
      required: [true, "Guest is required"]
    },

    reservation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Reservation",
      default: null
    },

    rating: {
      type: Number,
      required: [true, "Rating is required"],
      min: [1, "Rating must be at least 1"],
      max: [5, "Rating cannot exceed 5"]
    },

    title: {
      type: String,
      trim: true,
      maxlength: [100, "Title cannot exceed 100 characters"],
      default: ""
    },

    comment: {
      type: String,
      required: [true, "Feedback comment is required"],
      trim: true,
      maxlength: [1000, "Comment cannot exceed 1000 characters"]
    },

    category: {
      type: String,
      enum: [
        "room",
        "staff",
        "cleanliness",
        "food",
        "service",
        "overall"
      ],
      default: "overall"
    },

    status: {
      type: String,
      enum: [
        "pending",
        "approved",
        "rejected"
      ],
      default: "pending"
    },

    response: {
      type: String,
      trim: true,
      default: ""
    },

    respondedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    respondedAt: {
      type: Date,
      default: null
    },

    // Result of the Groq AI sentiment analysis (see utils/feedbackAI.js)
    ai: {
      type: new mongoose.Schema(
        {
          sentiment: {
            type: String,
            enum: ["positive", "neutral", "negative", "mixed"]
          },
          score: { type: Number, min: -1, max: 1, default: 0 },
          topics: { type: [String], default: [] },
          summary: { type: String, default: "" },
          urgent: { type: Boolean, default: false },
          suggestedAction: { type: String, default: "" },
          language: { type: String, default: "en" },
          model: { type: String, default: "" },
          analyzedAt: { type: Date, default: null }
        },
        { _id: false }
      ),
      default: null
    }
  },
  {
    timestamps: true
  }
);

feedbackSchema.index({ guest: 1 });
feedbackSchema.index({ reservation: 1 });
feedbackSchema.index({ rating: 1 });
feedbackSchema.index({ status: 1 });
feedbackSchema.index({ createdAt: -1 });
feedbackSchema.index({ "ai.sentiment": 1 });

const Feedback = mongoose.model("Feedback", feedbackSchema);

module.exports = Feedback;