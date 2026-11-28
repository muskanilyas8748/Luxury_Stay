const mongoose = require("mongoose");

const reservationSchema = new mongoose.Schema(
  {
    reservationNumber: {
      type: String,
      required: [true, "Reservation number is required"],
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
      required: [true, "Room is required"]
    },

    checkInDate: {
      type: Date,
      required: [true, "Check-in date is required"]
    },

    checkOutDate: {
      type: Date,
      required: [true, "Check-out date is required"]
    },

    numberOfGuests: {
      type: Number,
      required: [true, "Number of guests is required"],
      min: [1, "At least one guest is required"]
    },

    numberOfNights: {
      type: Number,
      required: [true, "Number of nights is required"],
      min: [1, "Reservation must be at least one night"]
    },

    pricePerNight: {
      type: Number,
      required: [true, "Room price is required"],
      min: [0, "Price cannot be negative"]
    },

    totalAmount: {
      type: Number,
      required: [true, "Total amount is required"],
      min: [0, "Total amount cannot be negative"]
    },

    specialRequests: {
      type: String,
      trim: true,
      default: ""
    },

    status: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "checked_in",
        "checked_out",
        "cancelled",
        "no_show"
      ],
      default: "pending"
    },

    paymentStatus: {
      type: String,
      enum: [
        "unpaid",
        "partially_paid",
        "paid",
        "refunded"
      ],
      default: "unpaid"
    },

    bookingSource: {
      type: String,
      enum: [
        "website",
        "walk_in",
        "phone",
        "admin"
      ],
      default: "admin"
    },

    couponCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: ""
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: [0, "Discount cannot be negative"]
    },

    cancelledAt: {
      type: Date,
      default: null
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    cancellationFee: {
      type: Number,
      default: 0,
      min: [0, "Cancellation fee cannot be negative"]
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  {
    timestamps: true
  }
);

reservationSchema.index({ reservationNumber: 1 }, { unique: true });
reservationSchema.index({ guest: 1 });
reservationSchema.index({ room: 1, checkInDate: 1, checkOutDate: 1 });
reservationSchema.index({ status: 1 });
reservationSchema.index({ checkInDate: 1, checkOutDate: 1 });

const Reservation = mongoose.model("Reservation", reservationSchema);

module.exports = Reservation;