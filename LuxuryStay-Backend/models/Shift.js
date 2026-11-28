const mongoose = require("mongoose");

const shiftSchema = new mongoose.Schema(
  {
    staff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Staff member is required"]
    },

    // "YYYY-MM-DD" in hotel time. A string keeps the day fixed in every time zone.
    date: {
      type: String,
      required: [true, "Shift date is required"],
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must look like YYYY-MM-DD"]
    },

    type: {
      type: String,
      enum: ["morning", "evening", "night", "off", "custom"],
      required: [true, "Shift type is required"]
    },

    startTime: { type: String, default: "" },
    endTime: { type: String, default: "" },

    note: { type: String, trim: true, maxlength: 200, default: "" },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  { timestamps: true }
);

// One shift per person per day.
shiftSchema.index({ staff: 1, date: 1 }, { unique: true });
shiftSchema.index({ date: 1 });

module.exports = mongoose.model("Shift", shiftSchema);
