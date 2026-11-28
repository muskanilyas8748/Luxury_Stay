const crypto = require("crypto");
const mongoose = require("mongoose");

const Guest = require("../models/Guest");
const Invoice = require("../models/Invoice");
const Coupon = require("../models/Coupon");
const Room = require("../models/Room");
const Wishlist = require("../models/Wishlist");
const LoyaltyRedemption = require("../models/LoyaltyRedemption");

const {
  pointsFromAmount,
  tierForPoints,
  voucherValue,
  findReward,
  buildSummary
} = require("../utils/loyaltyRules");
const { notifyUser } = require("../utils/notify");

const VOUCHER_VALID_DAYS = 60;

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

// One redemption at a time per guest. A double click can then never spend the
// same points twice (the app runs as a single process).
const busyUsers = new Set();

const loadPoints = async (user) => {
  const guests = await Guest.find({
    email: String(user.email).toLowerCase()
  }).select("_id");

  const [paid, redemptions] = await Promise.all([
    guests.length
      ? Invoice.aggregate([
          {
            $match: {
              guest: { $in: guests.map((g) => g._id) },
              status: "paid"
            }
          },
          { $group: { _id: null, total: { $sum: "$paidAmount" }, count: { $sum: 1 } } }
        ])
      : [],
    LoyaltyRedemption.find({ user: user.id }).sort({ createdAt: -1 }).lean()
  ]);

  const earned = pointsFromAmount(paid[0]?.total || 0);
  const spent = redemptions.reduce((sum, r) => sum + r.points, 0);

  return {
    earned,
    spent,
    paidStays: paid[0]?.count || 0,
    totalPaid: paid[0]?.total || 0,
    redemptions
  };
};

// GET /api/v1/guest-perks/rewards
const getRewards = async (req, res, next) => {
  try {
    const data = await loadPoints(req.user);
    const summary = buildSummary(data);
    const now = Date.now();

    return res.status(200).json({
      success: true,
      summary: { ...summary, paidStays: data.paidStays, totalPaid: data.totalPaid },
      redemptions: data.redemptions.map((r) => ({
        _id: r._id,
        title: r.title,
        points: r.points,
        voucherValue: r.voucherValue,
        couponCode: r.couponCode,
        expiresAt: r.expiresAt,
        createdAt: r.createdAt,
        expired: new Date(r.expiresAt).getTime() < now
      }))
    });
  } catch (error) {
    next(error);
  }
};

const makeCode = () => `RWD-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

// POST /api/v1/guest-perks/rewards/redeem   body: { rewardId }
const redeemReward = async (req, res, next) => {
  const userKey = String(req.user.id);

  try {
    const reward = findReward(req.body?.rewardId);
    if (!reward) return fail(res, 400, "Please choose a valid reward.");

    if (busyUsers.has(userKey)) {
      return fail(res, 429, "Your last request is still being processed.");
    }
    busyUsers.add(userKey);

    const data = await loadPoints(req.user);
    const balance = data.earned - data.spent;

    if (balance < reward.cost) {
      return fail(
        res,
        400,
        `You need ${reward.cost - balance} more points for this reward.`
      );
    }

    const tier = tierForPoints(data.earned);
    const value = voucherValue(reward, tier);
    const expiresAt = new Date(Date.now() + VOUCHER_VALID_DAYS * 86400000);

    let coupon = null;

    for (let attempt = 0; attempt < 5 && !coupon; attempt += 1) {
      try {
        coupon = await Coupon.create({
          code: makeCode(),
          title: `Loyalty reward - ${reward.title}`,
          description: `Reward voucher for ${req.user.name}.`,
          discountType: "fixed",
          value,
          minNights: 1,
          minAmount: value * 5,
          validFrom: new Date(),
          validTo: expiresAt,
          usageLimit: 1,
          perGuestLimit: 1,
          isActive: true,
          showToGuests: false,
          createdBy: req.user.id
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }

    if (!coupon) return fail(res, 500, "Could not create your voucher. Please try again.");

    const redemption = await LoyaltyRedemption.create({
      user: req.user.id,
      rewardId: reward.id,
      title: reward.title,
      points: reward.cost,
      voucherValue: value,
      couponCode: coupon.code,
      coupon: coupon._id,
      expiresAt
    });

    await notifyUser(req.user.id, {
      title: "Reward unlocked",
      message: `Your voucher ${coupon.code} (PKR ${value}) is ready to use at booking.`,
      type: "system"
    });

    return res.status(201).json({
      success: true,
      message: "Reward redeemed successfully.",
      redemption: {
        _id: redemption._id,
        title: redemption.title,
        points: redemption.points,
        voucherValue: redemption.voucherValue,
        couponCode: redemption.couponCode,
        expiresAt: redemption.expiresAt
      },
      balance: balance - reward.cost
    });
  } catch (error) {
    next(error);
  } finally {
    busyUsers.delete(userKey);
  }
};

const roomCard = (room) => ({
  _id: room._id,
  roomNumber: room.roomNumber,
  floor: room.floor,
  capacity: room.capacity,
  pricePerNight: room.pricePerNight,
  status: room.status,
  imageUrl: room.imageUrl,
  description: room.description,
  amenities: room.amenities,
  roomType: room.roomType
    ? { _id: room.roomType._id, name: room.roomType.name, bedType: room.roomType.bedType }
    : null
});

// GET /api/v1/guest-perks/wishlist
const getWishlist = async (req, res, next) => {
  try {
    const items = await Wishlist.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .populate({
        path: "room",
        match: { isActive: true },
        populate: { path: "roomType", select: "name bedType" }
      })
      .lean();

    const rooms = items
      .filter((item) => item.room)
      .map((item) => ({ ...roomCard(item.room), savedAt: item.createdAt }));

    return res.status(200).json({
      success: true,
      rooms,
      roomIds: rooms.map((room) => String(room._id))
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/guest-perks/wishlist/:roomId  - saves the room, or removes it if already saved
const toggleWishlist = async (req, res, next) => {
  try {
    const { roomId } = req.params;
    if (!isValidId(roomId)) return fail(res, 400, "Invalid room.");

    const existing = await Wishlist.findOneAndDelete({
      user: req.user.id,
      room: roomId
    });

    if (existing) {
      return res.status(200).json({
        success: true,
        saved: false,
        message: "Removed from saved rooms."
      });
    }

    const room = await Room.findOne({ _id: roomId, isActive: true }).select("_id");
    if (!room) return fail(res, 404, "Room not found.");

    const count = await Wishlist.countDocuments({ user: req.user.id });
    if (count >= 50) return fail(res, 400, "You can save up to 50 rooms.");

    try {
      await Wishlist.create({ user: req.user.id, room: roomId });
    } catch (error) {
      if (error.code !== 11000) throw error; // saved twice by a double click: fine
    }

    return res.status(201).json({
      success: true,
      saved: true,
      message: "Saved to your list."
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getRewards, redeemReward, getWishlist, toggleWishlist };
