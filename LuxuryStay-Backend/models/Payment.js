const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    paymentNumber: {
      type: String,
      required: [true, "Payment number is required"],
      unique: true,
      trim: true
    },

    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      required: [true, "Invoice is required"]
    },

    reservation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Reservation",
      required: [true, "Reservation is required"]
    },

    guest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Guest",
      required: [true, "Guest is required"]
    },

    amount: {
      type: Number,
      required: [true, "Payment amount is required"],
      min: [0.01, "Payment amount must be greater than zero"]
    },

    paymentMethod: {
      type: String,
      enum: [
        "cash",
        "card",
        "bank_transfer",
        "online",
        "other"
      ],
      required: [true, "Payment method is required"]
    },

    transactionId: {
      type: String,
      trim: true,
      default: ""
    },

    status: {
      type: String,
      enum: [
        "pending",
        "completed",
        "failed",
        "refunded"
      ],
      default: "completed"
    },

    paymentDate: {
      type: Date,
      default: Date.now
    },

    receivedBy: {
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

paymentSchema.index({ paymentNumber: 1 }, { unique: true });
paymentSchema.index({ invoice: 1 });
paymentSchema.index({ reservation: 1 });
paymentSchema.index({ guest: 1 });
paymentSchema.index({ status: 1 });
paymentSchema.index({ paymentDate: -1 });

const Payment = mongoose.model("Payment", paymentSchema);

module.exports = Payment;