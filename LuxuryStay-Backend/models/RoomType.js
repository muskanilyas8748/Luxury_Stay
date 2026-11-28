
const mongoose = require("mongoose");

const roomTypeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Room type name is required."],
      unique: true,
      trim: true,
      minlength: [2, "Name must contain at least 2 characters."],
      maxlength: [50, "Name cannot exceed 50 characters."]
    },

    description: {
      type: String,
      trim: true,
      default: ""
    },

    basePrice: {
      type: Number,
      required: [true, "Base price is required."],
      min: [0, "Base price cannot be negative."]
    },

    capacity: {
      type: Number,
      required: [true, "Capacity is required."],
      min: [1, "Capacity must be at least 1."]
    },

    bedType: {
      type: String,
      enum: [
        "single",
        "double",
        "queen",
        "king",
        "twin",
        "multiple"
      ],
      default: "double"
    },

    amenities: {
      type: [String],
      default: []
    },

    image: {
      type: String,
      default: ""
    },

    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

roomTypeSchema.index({ isActive: 1 });

module.exports = mongoose.model("RoomType", roomTypeSchema);
