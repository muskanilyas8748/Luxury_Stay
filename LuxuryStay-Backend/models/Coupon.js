const mongoose = require("mongoose");

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, "Coupon code is required"],
      unique: true,
      trim: true,
      uppercase: true,
      match: [
        /^[A-Z0-9_-]{3,20}$/,
        "Code must be 3-20 characters: letters, numbers, - or _"
      ]
    },

    title: { type: String, trim: true, maxlength: 100, default: "" },

    discountType: {
      type: String,
      enum: ["percent", "fixed"],
      required: [true, "Discount type is required"]
    },

    value: {
      type: Number,
      required: [true, "Discount value is required"],
      min: [1, "Discount value must be at least 1"]
    },

    // Only used for percent coupons. 0 means "no cap".
    maxDiscount: { type: Number, default: 0, min: 0 },

    // Short text shown to guests on the offer card.
    description: { type: String, trim: true, maxlength: 300, default: "" },

    // Max times ONE guest can use this code. 0 means unlimited.
    perGuestLimit: { type: Number, default: 0, min: 0 },

    minNights: { type: Number, default: 1, min: 1 },
    minAmount: { type: Number, default: 0, min: 0 },

    validFrom: { type: Date, default: null },
    validTo: { type: Date, default: null },

    // 0 means unlimited.
    usageLimit: { type: Number, default: 0, min: 0 },
    usedCount: { type: Number, default: 0, min: 0 },

    isActive: { type: Boolean, default: true },

    // true = shown to guests as a public offer. false = private code.
    showToGuests: { type: Boolean, default: false },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Coupon", couponSchema);
