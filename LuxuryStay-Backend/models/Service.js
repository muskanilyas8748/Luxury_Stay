const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
    // Free-form key (slug) — admin can add any new service.
    // Examples: "spa", "gym_access", "car_rental", "kids_club"
    // Existing keys (room_service, food_order, laundry, airport_pickup,
    // spa, extra_bed, other) keep working exactly as before.
    serviceType: {
      type: String,
      required: [true, "Service type is required"],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [2, "Service type must be at least 2 characters"],
      maxlength: [50, "Service type cannot exceed 50 characters"],
      match: [
        /^[a-z0-9_]+$/,
        "Service type can only contain lowercase letters, numbers and underscores"
      ]
    },

    name: {
      type: String,
      required: [true, "Service name is required"],
      trim: true,
      maxlength: [100, "Service name cannot exceed 100 characters"]
    },

    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: [1000, "Description cannot exceed 1000 characters"]
    },

    // Price per ONE unit of this service (PKR). Copied onto each guest
    // request at the time it is created.
    price: {
      type: Number,
      default: 0,
      min: [0, "Price cannot be negative"]
    },

    imageUrl: {
      type: String,
      required: [true, "Service image is required"],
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

serviceSchema.index({ serviceType: 1 }, { unique: true });
serviceSchema.index({ isActive: 1 });

const Service = mongoose.model("Service", serviceSchema);

module.exports = Service;