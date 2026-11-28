// Path: controllers/rateController.js  (mounted under /api/v1/settings/rates)
// Admin room-rate management from the Settings area.
// Existing reservations keep the price they were booked at.
const mongoose = require("mongoose");
const Room = require("../models/Room");
const RoomType = require("../models/RoomType");

const MAX_RATE = 100000000;

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const parseRate = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const rate = Number(value);
  if (!Number.isFinite(rate) || rate < 0 || rate > MAX_RATE) return null;
  return Math.round(rate * 100) / 100;
};

const getRates = async (req, res, next) => {
  try {
    const roomTypes = await RoomType.find().sort({ name: 1 }).lean();

    const stats = await Room.aggregate([
      {
        $group: {
          _id: "$roomType",
          roomCount: { $sum: 1 },
          minPrice: { $min: "$pricePerNight" },
          maxPrice: { $max: "$pricePerNight" }
        }
      }
    ]);

    const statsByType = new Map(stats.map((s) => [String(s._id), s]));

    const rates = roomTypes.map((type) => {
      const stat = statsByType.get(String(type._id));

      return {
        _id: type._id,
        name: type.name,
        isActive: type.isActive,
        basePrice: type.basePrice,
        roomCount: stat ? stat.roomCount : 0,
        minRoomPrice: stat ? stat.minPrice : null,
        maxRoomPrice: stat ? stat.maxPrice : null
      };
    });

    return res.status(200).json({
      success: true,
      message: "Room rates fetched successfully.",
      totalRoomTypes: rates.length,
      rates
    });
  } catch (error) {
    next(error);
  }
};

// PUT /settings/rates/room-types/:id
// body: { basePrice, applyToRooms?: boolean }
const updateRoomTypeRate = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Room type not found."
      });
    }

    const basePrice = parseRate((req.body || {}).basePrice);

    if (basePrice === null) {
      return res.status(400).json({
        success: false,
        message: `Base price must be a number between 0 and ${MAX_RATE}.`
      });
    }

    const applyToRooms = (req.body || {}).applyToRooms;

    if (applyToRooms !== undefined && typeof applyToRooms !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "applyToRooms must be true or false."
      });
    }

    const roomType = await RoomType.findById(req.params.id);

    if (!roomType) {
      return res.status(404).json({
        success: false,
        message: "Room type not found."
      });
    }

    roomType.basePrice = basePrice;
    await roomType.save();

    let roomsUpdated = 0;

    if (applyToRooms === true) {
      const result = await Room.updateMany(
        { roomType: roomType._id },
        { $set: { pricePerNight: basePrice } }
      );
      roomsUpdated = result.modifiedCount || 0;
    }

    return res.status(200).json({
      success: true,
      message:
        applyToRooms === true
          ? `Room type rate updated and applied to ${roomsUpdated} room(s).`
          : "Room type rate updated successfully.",
      roomType,
      roomsUpdated
    });
  } catch (error) {
    next(error);
  }
};

// PUT /settings/rates/rooms/:id    body: { pricePerNight }
const updateRoomRate = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Room not found."
      });
    }

    const pricePerNight = parseRate((req.body || {}).pricePerNight);

    if (pricePerNight === null) {
      return res.status(400).json({
        success: false,
        message: `Price per night must be a number between 0 and ${MAX_RATE}.`
      });
    }

    const room = await Room.findById(req.params.id);

    if (!room) {
      return res.status(404).json({
        success: false,
        message: "Room not found."
      });
    }

    room.pricePerNight = pricePerNight;
    await room.save();

    return res.status(200).json({
      success: true,
      message: "Room rate updated successfully.",
      room
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getRates, updateRoomTypeRate, updateRoomRate };