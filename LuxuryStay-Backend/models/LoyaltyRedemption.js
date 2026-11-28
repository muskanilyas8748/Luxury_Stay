const mongoose = require("mongoose");

const loyaltyRedemptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    rewardId: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    points: { type: Number, required: true, min: 1 },
    voucherValue: { type: Number, required: true, min: 1 },

    couponCode: { type: String, required: true, trim: true, uppercase: true },
    coupon: { type: mongoose.Schema.Types.ObjectId, ref: "Coupon", default: null },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true }
);

loyaltyRedemptionSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("LoyaltyRedemption", loyaltyRedemptionSchema);
