const mongoose = require("mongoose");

const Room = require("../models/Room");
const RoomType = require("../models/RoomType");
const Reservation = require("../models/Reservation");
const RateSuggestion = require("../models/RateSuggestion");
const { notifyRoles, notifyUser } = require("../utils/notify");
const {
  startOfUtcDay,
  addDays,
  buildOccupancyHistory,
  forecastOccupancy,
  recommendPrice
} = require("../utils/forecast");

const HISTORY_DAYS = 60;
const OCCUPYING_STATUSES = ["confirmed", "checked_in", "checked_out"];

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

const parseHorizon = (value, fallback) => {
  if (value === undefined) return fallback;

  const days = Number(value);

  if (!Number.isInteger(days) || days < 1 || days > 90) return null;

  return days;
};

const loadHistory = async (roomIds) => {
  const today = startOfUtcDay(new Date());
  const start = addDays(today, -HISTORY_DAYS);

  const reservations = await Reservation.find({
    room: { $in: roomIds },
    status: { $in: OCCUPYING_STATUSES },
    checkInDate: { $lt: today },
    checkOutDate: { $gt: start }
  })
    .select("room checkInDate checkOutDate")
    .lean();

  return {
    today,
    history: buildOccupancyHistory(
      reservations,
      roomIds.length,
      start,
      HISTORY_DAYS
    )
  };
};

const getDemandForecast = async (req, res, next) => {
  try {
    const horizon = parseHorizon(req.query.days, 14);

    if (!horizon) {
      return fail(res, 400, "days must be a whole number from 1 to 90.");
    }

    const rooms = await Room.find({ isActive: true }).select("_id").lean();

    if (!rooms.length) {
      return fail(res, 400, "There are no active rooms to analyse.");
    }

    const roomIds = rooms.map((room) => room._id);
    const { today, history } = await loadHistory(roomIds);
    const result = forecastOccupancy(history, horizon, today);

    const averageHistory =
      history.reduce((sum, day) => sum + day.occupancyRate, 0) /
      history.length;

    return res.status(200).json({
      success: true,
      message: "Demand forecast generated successfully.",
      totalRooms: roomIds.length,
      historyDays: HISTORY_DAYS,
      averageHistoricalOccupancy: Math.round(averageHistory * 10) / 10,
      trendFactor: result.trendFactor,
      averageExpectedOccupancy: result.averageExpectedOccupancy,
      forecast: result.forecast
    });
  } catch (error) {
    next(error);
  }
};

const getPricingInsights = async (req, res, next) => {
  try {
    const horizon = parseHorizon(req.query.days, 14);

    if (!horizon) {
      return fail(res, 400, "days must be a whole number from 1 to 90.");
    }

    const roomTypes = await RoomType.find({ isActive: { $ne: false } }).select("name basePrice").lean();

    const insights = [];

    for (const roomType of roomTypes) {
      const rooms = await Room.find({
        roomType: roomType._id,
        isActive: true
      })
        .select("_id")
        .lean();

      if (!rooms.length) continue;

      const { today, history } = await loadHistory(rooms.map((r) => r._id));
      const result = forecastOccupancy(history, horizon, today);

      const recommendation = recommendPrice(
        result.averageExpectedOccupancy,
        roomType.basePrice
      );

      insights.push({
        roomType: roomType._id,
        name: roomType.name,
        totalRooms: rooms.length,
        currentBasePrice: roomType.basePrice,
        expectedOccupancy: result.averageExpectedOccupancy,
        recommendation
      });
    }

    return res.status(200).json({
      success: true,
      message: "Pricing insights generated successfully.",
      horizonDays: horizon,
      insights
    });
  } catch (error) {
    next(error);
  }
};

const createRateSuggestion = async (req, res, next) => {
  try {
    const { roomType, suggestedPrice, reason } = req.body || {};

    if (!roomType || !mongoose.Types.ObjectId.isValid(String(roomType))) {
      return fail(res, 400, "A valid room type is required.");
    }

    const price = Number(suggestedPrice);

    if (!Number.isFinite(price) || price <= 0) {
      return fail(res, 400, "Suggested price must be greater than zero.");
    }

    if (
      typeof reason !== "string" ||
      reason.trim().length < 5 ||
      reason.length > 500
    ) {
      return fail(res, 400, "Please give a reason of 5 to 500 characters.");
    }

    const type = await RoomType.findById(roomType);

    if (!type) {
      return fail(res, 404, "Room type not found.");
    }

    if (price === type.basePrice) {
      return fail(res, 400, "Suggested price is the same as the current price.");
    }

    const existing = await RateSuggestion.findOne({
      roomType: type._id,
      status: "pending"
    });

    if (existing) {
      return fail(
        res,
        409,
        "A rate suggestion for this room type is already waiting for review."
      );
    }

    const suggestion = await RateSuggestion.create({
      roomType: type._id,
      currentPrice: type.basePrice,
      suggestedPrice: price,
      reason: reason.trim(),
      suggestedBy: req.user.id
    });

    await notifyRoles(["admin"], {
      title: "Rate change suggested",
      message: `${req.user.name} suggests ${type.name}: ${type.basePrice} to ${price}.`,
      type: "system",
      relatedId: suggestion._id,
      relatedModel: "RateSuggestion"
    });

    return res.status(201).json({
      success: true,
      message: "Rate suggestion sent to the admin.",
      suggestion
    });
  } catch (error) {
    next(error);
  }
};

const getRateSuggestions = async (req, res, next) => {
  try {
    const filter = {};

    if (req.query.status) {
      if (!["pending", "approved", "rejected"].includes(req.query.status)) {
        return fail(res, 400, "Invalid suggestion status.");
      }

      filter.status = req.query.status;
    }

    const suggestions = await RateSuggestion.find(filter)
      .populate("roomType", "name basePrice")
      .populate("suggestedBy", "name email")
      .populate("reviewedBy", "name email")
      .sort({ createdAt: -1 })
      .limit(200);

    return res.status(200).json({
      success: true,
      message: "Rate suggestions fetched successfully.",
      totalSuggestions: suggestions.length,
      suggestions
    });
  } catch (error) {
    next(error);
  }
};

const reviewSuggestion = async (req, res, next, approve) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return fail(res, 404, "Rate suggestion not found.");
    }

    const suggestion = await RateSuggestion.findById(req.params.id);

    if (!suggestion) {
      return fail(res, 404, "Rate suggestion not found.");
    }

    if (suggestion.status !== "pending") {
      return fail(res, 400, "This suggestion has already been reviewed.");
    }

    const note =
      typeof req.body.reviewNote === "string"
        ? req.body.reviewNote.trim().slice(0, 500)
        : "";

    let roomsUpdated = 0;

    if (approve) {
      const type = await RoomType.findById(suggestion.roomType);

      if (!type) {
        return fail(res, 404, "Room type no longer exists.");
      }

      type.basePrice = suggestion.suggestedPrice;
      await type.save();

      if (req.body.applyToRooms === true) {
        const result = await Room.updateMany(
          { roomType: type._id, isActive: true },
          { $set: { pricePerNight: suggestion.suggestedPrice } }
        );

        roomsUpdated = result.modifiedCount || 0;
      }
    }

    suggestion.status = approve ? "approved" : "rejected";
    suggestion.reviewedBy = req.user.id;
    suggestion.reviewedAt = new Date();
    suggestion.reviewNote = note;

    await suggestion.save();

    await notifyUser(suggestion.suggestedBy, {
      title: approve ? "Rate suggestion approved" : "Rate suggestion rejected",
      message: note || `Your rate suggestion was ${suggestion.status}.`,
      type: "system",
      relatedId: suggestion._id,
      relatedModel: "RateSuggestion"
    });

    return res.status(200).json({
      success: true,
      message: approve
        ? "Rate suggestion approved and the room type price was updated."
        : "Rate suggestion rejected.",
      roomsUpdated,
      suggestion
    });
  } catch (error) {
    next(error);
  }
};

const approveRateSuggestion = (req, res, next) =>
  reviewSuggestion(req, res, next, true);

const rejectRateSuggestion = (req, res, next) =>
  reviewSuggestion(req, res, next, false);

module.exports = {
  getDemandForecast,
  getPricingInsights,
  createRateSuggestion,
  getRateSuggestions,
  approveRateSuggestion,
  rejectRateSuggestion
};