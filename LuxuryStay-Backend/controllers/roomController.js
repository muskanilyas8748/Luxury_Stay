const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

const Room = require("../models/Room");
const RoomType = require("../models/RoomType");
const Reservation = require("../models/Reservation");
const Stay = require("../models/Stay");
const { attachLiveStatus, liveStatusFilter } = require("../utils/roomLiveStatus");

const deleteRoomImage = (imageUrl) => {
  if (!imageUrl) return;

  const filename = path.basename(imageUrl);

  const imagePath = path.join(
    __dirname,
    "../uploads/rooms",
    filename
  );

  if (fs.existsSync(imagePath)) {
    fs.unlinkSync(imagePath);
  }
};

const getImageUrl = (file) => {
  if (!file) return null;

  return `/uploads/rooms/${file.filename}`;
};

const parseAmenities = (amenities) => {
  if (amenities === undefined) {
    return undefined;
  }

  if (Array.isArray(amenities)) {
    return amenities;
  }

  if (typeof amenities === "string") {
    try {
      const parsed = JSON.parse(amenities);

      if (!Array.isArray(parsed)) {
        throw new Error();
      }

      return parsed;
    } catch {
      throw new Error(
        "Amenities must be a valid JSON array."
      );
    }
  }

  throw new Error(
    "Amenities must be a valid JSON array."
  );
};

const cleanupUploadedImage = (req) => {
  if (req.file && req.file.filename) {
    deleteRoomImage(
      `/uploads/rooms/${req.file.filename}`
    );
  }
};

const isAuthenticatedStaff = (user) => {
  if (!user) return false;

  const allowedRoles = [
    "admin",
    "manager",
    "receptionist",
    "housekeeping",
    "maintenance"
  ];

  return allowedRoles.includes(user.role);
};

const PUBLIC_ROOM_STATUSES = [
  "available",
  "reserved",
  "occupied",
  "cleaning"
];

const DELETE_BLOCKED_STATUSES = [
  "reserved",
  "occupied"
];

const createRoom = async (req, res, next) => {
  try {
    const {
      roomNumber,
      roomType,
      floor,
      capacity,
      pricePerNight,
      description,
      amenities
    } = req.body;

    if (
      !roomNumber ||
      !roomType ||
      floor === undefined ||
      capacity === undefined ||
      pricePerNight === undefined
    ) {
      cleanupUploadedImage(req);

      return res.status(400).json({
        success: false,
        message:
          "Room number, room type, floor, capacity and price per night are required."
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Room image is required."
      });
    }

    if (!mongoose.Types.ObjectId.isValid(roomType)) {
      cleanupUploadedImage(req);

      return res.status(400).json({
        success: false,
        message: "Invalid room type ID."
      });
    }

    const parsedFloor = Number(floor);
    const parsedCapacity = Number(capacity);
    const parsedPrice = Number(pricePerNight);

    if (!Number.isInteger(parsedFloor) || parsedFloor < 0) {
      cleanupUploadedImage(req);

      return res.status(400).json({
        success: false,
        message: "Floor must be a non-negative integer."
      });
    }

    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1) {
      cleanupUploadedImage(req);

      return res.status(400).json({
        success: false,
        message: "Capacity must be at least 1."
      });
    }

    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      cleanupUploadedImage(req);

      return res.status(400).json({
        success: false,
        message: "Invalid price per night."
      });
    }

    const existingRoomType = await RoomType.findOne({
      _id: roomType,
      isActive: true
    });

    if (!existingRoomType) {
      cleanupUploadedImage(req);

      return res.status(404).json({
        success: false,
        message: "Active room type not found."
      });
    }

    const duplicateRoom = await Room.findOne({
      roomNumber: roomNumber.trim()
    });

    if (duplicateRoom) {
      cleanupUploadedImage(req);

      return res.status(409).json({
        success: false,
        message: "Room number already exists."
      });
    }

    const parsedAmenities = parseAmenities(amenities);

    const imageUrl = getImageUrl(req.file);

    const room = await Room.create({
      roomNumber: roomNumber.trim(),
      roomType,
      floor: parsedFloor,
      capacity: parsedCapacity,
      pricePerNight: parsedPrice,
      description: description || "",
      amenities: parsedAmenities || [],
      imageUrl
    });

    const populatedRoom = await Room.findById(
      room._id
    ).populate(
      "roomType",
      "name basePrice bedType"
    );

    return res.status(201).json({
      success: true,
      message: "Room created successfully.",
      room: populatedRoom
    });

  } catch (error) {
    cleanupUploadedImage(req);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Room number already exists."
      });
    }

    if (error.message.includes("Amenities must")) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
};

const getRooms = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      status,
      roomType,
      floor,
      isActive
    } = req.query;

    const pageNumber = Math.max(
      1,
      Number(page) || 1
    );

    const limitNumber = Math.min(
      100,
      Math.max(1, Number(limit) || 10)
    );

    const isStaff = isAuthenticatedStaff(req.user);

    const filter = {};

    if (!isStaff) {
      filter.isActive = true;
      filter.status = { $in: PUBLIC_ROOM_STATUSES };
    }

    if (search) {
      filter.roomNumber = {
        $regex: search,
        $options: "i"
      };
    }

    if (status) {
      const allowedStatuses = [
        "available",
        "occupied",
        "reserved",
        "cleaning",
        "maintenance",
        "inactive"
      ];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid room status."
        });
      }

      if (
        !isStaff &&
        !PUBLIC_ROOM_STATUSES.includes(status)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid room status."
        });
      }

      Object.assign(filter, await liveStatusFilter(status));
    }

    if (roomType) {
      if (!mongoose.Types.ObjectId.isValid(roomType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid room type ID."
        });
      }

      filter.roomType = roomType;
    }

    if (floor !== undefined) {
      const parsedFloor = Number(floor);

      if (!Number.isInteger(parsedFloor) || parsedFloor < 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid floor value."
        });
      }

      filter.floor = parsedFloor;
    }

    if (isActive !== undefined && isStaff) {
      if (!["true", "false"].includes(isActive)) {
        return res.status(400).json({
          success: false,
          message: "isActive must be true or false."
        });
      }

      filter.isActive = isActive === "true";
    }

    const skip = (pageNumber - 1) * limitNumber;

    const selectFields = isStaff
      ? ""
      : "roomNumber roomType floor capacity pricePerNight description amenities status imageUrl";

    const [rooms, totalRooms] = await Promise.all([
      Room.find(filter)
        .select(selectFields)
        .populate(
          "roomType",
          "name basePrice bedType capacity amenities image"
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber),

      Room.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Rooms fetched successfully.",
      pagination: {
        totalRooms,
        currentPage: pageNumber,
        totalPages: Math.ceil(
          totalRooms / limitNumber
        ),
        limit: limitNumber
      },
      rooms: await attachLiveStatus(rooms)
    });

  } catch (error) {
    next(error);
  }
};

const getRoomById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid room ID."
      });
    }

    const isStaff = isAuthenticatedStaff(req.user);

    const room = await Room.findById(id).populate(
      "roomType",
      "name basePrice bedType amenities capacity image"
    );

    if (!room) {
      return res.status(404).json({
        success: false,
        message: "Room not found."
      });
    }

    if (!isStaff) {
      if (!room.isActive) {
        return res.status(404).json({
          success: false,
          message: "Room not found."
        });
      }

      if (!PUBLIC_ROOM_STATUSES.includes(room.status)) {
        return res.status(404).json({
          success: false,
          message: "Room not found."
        });
      }

      const safeRoom = {
        _id: room._id,
        roomNumber: room.roomNumber,
        roomType: room.roomType,
        floor: room.floor,
        capacity: room.capacity,
        pricePerNight: room.pricePerNight,
        description: room.description,
        amenities: room.amenities,
        status: room.status,
        liveStatus: (await attachLiveStatus([room]))[0].liveStatus,
        imageUrl: room.imageUrl
      };

      return res.status(200).json({
        success: true,
        message: "Room fetched successfully.",
        room: safeRoom
      });
    }

    const [liveRoom] = await attachLiveStatus([room]);

    return res.status(200).json({
      success: true,
      message: "Room fetched successfully.",
      room: liveRoom
    });

  } catch (error) {
    next(error);
  }
};

const updateRoom = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      cleanupUploadedImage(req);

      return res.status(400).json({
        success: false,
        message: "Invalid room ID."
      });
    }

    const room = await Room.findById(id);

    if (!room) {
      cleanupUploadedImage(req);

      return res.status(404).json({
        success: false,
        message: "Room not found."
      });
    }

    const oldImageUrl = room.imageUrl;

    const {
      roomNumber,
      roomType,
      floor,
      capacity,
      pricePerNight,
      status,
      description,
      amenities,
      isActive
    } = req.body;

    const updates = {};

    if (roomNumber !== undefined) {
      if (
        typeof roomNumber !== "string" ||
        !roomNumber.trim()
      ) {
        cleanupUploadedImage(req);

        return res.status(400).json({
          success: false,
          message: "Invalid room number."
        });
      }

      const duplicate = await Room.findOne({
        roomNumber: roomNumber.trim(),
        _id: { $ne: id }
      });

      if (duplicate) {
        cleanupUploadedImage(req);

        return res.status(409).json({
          success: false,
          message: "Room number already exists."
        });
      }

      updates.roomNumber = roomNumber.trim();
    }

    if (roomType !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(roomType)) {
        cleanupUploadedImage(req);

        return res.status(400).json({
          success: false,
          message: "Invalid room type ID."
        });
      }

      const typeExists = await RoomType.findOne({
        _id: roomType,
        isActive: true
      });

      if (!typeExists) {
        cleanupUploadedImage(req);

        return res.status(404).json({
          success: false,
          message: "Active room type not found."
        });
      }

      updates.roomType = roomType;
    }

    if (floor !== undefined) {
      const value = Number(floor);

      if (!Number.isInteger(value) || value < 0) {
        cleanupUploadedImage(req);

        return res.status(400).json({
          success: false,
          message: "Invalid floor."
        });
      }

      updates.floor = value;
    }

    if (capacity !== undefined) {
      const value = Number(capacity);

      if (!Number.isInteger(value) || value < 1) {
        cleanupUploadedImage(req);

        return res.status(400).json({
          success: false,
          message: "Invalid capacity."
        });
      }

      updates.capacity = value;
    }

    if (pricePerNight !== undefined) {
      const value = Number(pricePerNight);

      if (!Number.isFinite(value) || value < 0) {
        cleanupUploadedImage(req);

        return res.status(400).json({
          success: false,
          message: "Invalid price per night."
        });
      }

      updates.pricePerNight = value;
    }

    if (status !== undefined) {
      const allowedStatuses = [
        "available",
        "occupied",
        "reserved",
        "cleaning",
        "maintenance",
        "inactive"
      ];

      if (!allowedStatuses.includes(status)) {
        cleanupUploadedImage(req);

        return res.status(400).json({
          success: false,
          message: "Invalid room status."
        });
      }

      updates.status = status;
    }

    if (description !== undefined) {
      updates.description = description;
    }

    if (amenities !== undefined) {
      updates.amenities = parseAmenities(amenities);
    }

    if (isActive !== undefined) {
      if (!["true", "false", true, false].includes(isActive)) {
        cleanupUploadedImage(req);

        return res.status(400).json({
          success: false,
          message: "isActive must be true or false."
        });
      }

      updates.isActive =
        isActive === true || isActive === "true";
    }

    if (req.file) {
      updates.imageUrl = getImageUrl(req.file);
    }

    Object.assign(room, updates);

    await room.save();

    if (req.file && oldImageUrl) {
      deleteRoomImage(oldImageUrl);
    }

    const updatedRoom = await Room.findById(id).populate(
      "roomType",
      "name basePrice bedType"
    );

    return res.status(200).json({
      success: true,
      message: "Room updated successfully.",
      room: updatedRoom
    });

  } catch (error) {
    cleanupUploadedImage(req);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Room number already exists."
      });
    }

    if (error.message.includes("Amenities must")) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
};

const deleteRoom = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid room ID."
      });
    }

    const room = await Room.findById(id);

    if (!room) {
      return res.status(404).json({
        success: false,
        message: "Room not found."
      });
    }

    if (DELETE_BLOCKED_STATUSES.includes(room.status)) {
      return res.status(400).json({
        success: false,
        message:
          "Room cannot be deleted while it is reserved or occupied. Change its status first."
      });
    }

    const reservationExists = await Reservation.exists({
      room: id
    });

    if (reservationExists) {
      return res.status(400).json({
        success: false,
        message:
          "Room cannot be deleted because reservation records are linked to it."
      });
    }

    const stayExists = await Stay.exists({
      room: id
    });

    if (stayExists) {
      return res.status(400).json({
        success: false,
        message:
          "Room cannot be deleted because stay records are linked to it."
      });
    }

    const oldImageUrl = room.imageUrl;

    await Room.findByIdAndDelete(id);

    deleteRoomImage(oldImageUrl);

    return res.status(200).json({
      success: true,
      message: "Room deleted successfully."
    });

  } catch (error) {
    next(error);
  }
};

module.exports = {
  createRoom,
  getRooms,
  getRoomById,
  updateRoom,
  deleteRoom
};