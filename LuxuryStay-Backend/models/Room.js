const mongoose = require("mongoose");

const roomSchema = new mongoose.Schema(
  {
    roomNumber: {
      type: String,
      required: [true, "Room number is required"],
      unique: true,
      trim: true
    },

    roomType: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "RoomType",
      required: [true, "Room type is required"]
    },

    floor: {
      type: Number,
      required: [true, "Floor number is required"],
      min: [0, "Floor cannot be negative"]
    },

    capacity: {
      type: Number,
      required: [true, "Room capacity is required"],
      min: [1, "Room capacity must be at least 1"]
    },

    pricePerNight: {
      type: Number,
      required: [true, "Room price is required"],
      min: [0, "Room price cannot be negative"]
    },

    status: {
      type: String,
      enum: [
        "available",
        "occupied",
        "reserved",
        "cleaning",
        "maintenance",
        "inactive"
      ],
      default: "available"
    },

    description: {
      type: String,
      trim: true,
      default: ""
    },

    amenities: {
      type: [String],
      default: []
    },

    imageUrl: {
      type: String,
      required: [true, "Room image is required"],
      trim: true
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

roomSchema.index({ roomType: 1 });
roomSchema.index({ status: 1 });
roomSchema.index({ floor: 1 });

const Room = mongoose.model("Room", roomSchema);

module.exports = Room;