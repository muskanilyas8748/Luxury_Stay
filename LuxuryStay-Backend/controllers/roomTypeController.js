const mongoose = require("mongoose");

const RoomType = require("../models/RoomType");
const Room = require("../models/Room");

const saveRoomTypeImage = require("../utils/saveRoomTypeImage");
const deleteRoomTypeImage = require("../utils/deleteRoomTypeImage");

const allowedBedTypes = [
  "single",
  "double",
  "queen",
  "king",
  "twin",
  "multiple"
];

const parseAmenities = (amenities) => {
  if (amenities === undefined) {
    return [];
  }

  let parsedAmenities = amenities;

  if (typeof amenities === "string") {
    try {
      parsedAmenities = JSON.parse(amenities);
    } catch {
      throw new Error(
        "Amenities must be a valid JSON array."
      );
    }
  }

  if (!Array.isArray(parsedAmenities)) {
    throw new Error("Amenities must be an array.");
  }

  if (
    !parsedAmenities.every(
      (item) => typeof item === "string" && item.trim()
    )
  ) {
    throw new Error(
      "Every amenity must be a non-empty string."
    );
  }

  return [
    ...new Set(
      parsedAmenities.map((item) => item.trim())
    )
  ];
};

const parseBoolean = (value) => {
  if (value === true || value === "true") {
    return true;
  }

  if (value === false || value === "false") {
    return false;
  }

  return null;
};

const isValidNumber = (value) => {
  return (
    value !== "" &&
    value !== null &&
    value !== undefined &&
    Number.isFinite(Number(value))
  );
};

const cleanupImage = async (imageUrl) => {
  if (!imageUrl) return;

  try {
    await deleteRoomTypeImage(imageUrl);
  } catch (error) {
    console.error(
      "Room type image cleanup failed:",
      error.message
    );
  }
};

const validationError = (
  res,
  statusCode,
  message
) => {
  return res.status(statusCode).json({
    success: false,
    message
  });
};

const isAuthenticatedStaff = (user) => {
  if (!user) return false;

  const allowedRoles = [
    "admin",
    "manager",
    "receptionist"
  ];

  return allowedRoles.includes(user.role);
};

const PUBLIC_FIELDS =
  "name description basePrice capacity bedType amenities image";

const createRoomType = async (req, res, next) => {
  let newImageUrl = "";

  try {
    const {
      name,
      description,
      basePrice,
      capacity,
      bedType,
      amenities,
      isActive
    } = req.body;

    if (!req.file) {
      return validationError(
        res,
        400,
        "Room type image is required."
      );
    }

    if (
      !name ||
      basePrice === undefined ||
      capacity === undefined
    ) {
      return validationError(
        res,
        400,
        "Name, base price and capacity are required."
      );
    }

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 50
    ) {
      return validationError(
        res,
        400,
        "Name must contain 2 to 50 characters."
      );
    }

    if (
      !isValidNumber(basePrice) ||
      Number(basePrice) < 0
    ) {
      return validationError(
        res,
        400,
        "Base price must be a valid non-negative number."
      );
    }

    if (
      !isValidNumber(capacity) ||
      !Number.isInteger(Number(capacity)) ||
      Number(capacity) < 1
    ) {
      return validationError(
        res,
        400,
        "Capacity must be a positive integer."
      );
    }

    if (
      description !== undefined &&
      typeof description !== "string"
    ) {
      return validationError(
        res,
        400,
        "Description must be a string."
      );
    }

    const selectedBedType = bedType || "double";

    if (!allowedBedTypes.includes(selectedBedType)) {
      return validationError(
        res,
        400,
        "Invalid bed type."
      );
    }

    let parsedAmenities;

    try {
      parsedAmenities = parseAmenities(amenities);
    } catch (error) {
      return validationError(
        res,
        400,
        error.message
      );
    }

    let parsedIsActive = true;

    if (isActive !== undefined) {
      parsedIsActive = parseBoolean(isActive);

      if (parsedIsActive === null) {
        return validationError(
          res,
          400,
          "isActive must be true or false."
        );
      }
    }

    const existingRoomType = await RoomType.findOne({
      name: name.trim()
    });

    if (existingRoomType) {
      return validationError(
        res,
        409,
        "Room type name already exists."
      );
    }

    newImageUrl = await saveRoomTypeImage(req.file);

    const roomType = await RoomType.create({
      name: name.trim(),
      description: description || "",
      basePrice: Number(basePrice),
      capacity: Number(capacity),
      bedType: selectedBedType,
      amenities: parsedAmenities,
      image: newImageUrl,
      isActive: parsedIsActive
    });

    return res.status(201).json({
      success: true,
      message: "Room type created successfully.",
      roomType
    });

  } catch (error) {
    await cleanupImage(newImageUrl);

    if (error.code === 11000) {
      return validationError(
        res,
        409,
        "Room type name already exists."
      );
    }

    next(error);
  }
};

const getRoomTypes = async (req, res, next) => {
  try {
    const page = Math.max(
      1,
      parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        parseInt(req.query.limit, 10) || 10
      )
    );

    const skip = (page - 1) * limit;

    const isStaff = isAuthenticatedStaff(req.user);

    const filter = {};

    if (!isStaff) {
      filter.isActive = true;
    }

    if (req.query.search) {
      const escapedSearch = req.query.search
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.name = {
        $regex: escapedSearch,
        $options: "i"
      };
    }

    if (
      req.query.isActive !== undefined &&
      isStaff
    ) {
      if (!["true", "false"].includes(req.query.isActive)) {
        return validationError(
          res,
          400,
          "isActive must be true or false."
        );
      }

      filter.isActive = req.query.isActive === "true";
    }

    const selectFields = isStaff
      ? ""
      : PUBLIC_FIELDS;

    const [roomTypes, totalRoomTypes] = await Promise.all([
      RoomType.find(filter)
        .select(selectFields)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      RoomType.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Room types fetched successfully.",
      totalRoomTypes,
      currentPage: page,
      totalPages: Math.ceil(totalRoomTypes / limit),
      roomTypes
    });

  } catch (error) {
    next(error);
  }
};

const getRoomTypeById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return validationError(
        res,
        400,
        "Invalid room type ID."
      );
    }

    const isStaff = isAuthenticatedStaff(req.user);

    const roomType = await RoomType.findById(req.params.id);

    if (!roomType) {
      return validationError(
        res,
        404,
        "Room type not found."
      );
    }

    if (!isStaff && !roomType.isActive) {
      return validationError(
        res,
        404,
        "Room type not found."
      );
    }

    if (!isStaff) {
      const safeRoomType = {
        _id: roomType._id,
        name: roomType.name,
        description: roomType.description,
        basePrice: roomType.basePrice,
        capacity: roomType.capacity,
        bedType: roomType.bedType,
        amenities: roomType.amenities,
        image: roomType.image
      };

      return res.status(200).json({
        success: true,
        message: "Room type details fetched successfully.",
        roomType: safeRoomType
      });
    }

    return res.status(200).json({
      success: true,
      message: "Room type details fetched successfully.",
      roomType
    });

  } catch (error) {
    next(error);
  }
};

const updateRoomType = async (req, res, next) => {
  let newImageUrl = "";

  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return validationError(
        res,
        400,
        "Invalid room type ID."
      );
    }

    const roomType = await RoomType.findById(req.params.id);

    if (!roomType) {
      return validationError(
        res,
        404,
        "Room type not found."
      );
    }

    const {
      name,
      description,
      basePrice,
      capacity,
      bedType,
      amenities,
      isActive
    } = req.body;

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 50
      ) {
        return validationError(
          res,
          400,
          "Name must contain 2 to 50 characters."
        );
      }

      const duplicateRoomType = await RoomType.findOne({
        name: name.trim(),
        _id: { $ne: roomType._id }
      });

      if (duplicateRoomType) {
        return validationError(
          res,
          409,
          "Room type name already exists."
        );
      }

      roomType.name = name.trim();
    }

    if (description !== undefined) {
      if (typeof description !== "string") {
        return validationError(
          res,
          400,
          "Description must be a string."
        );
      }

      roomType.description = description;
    }

    if (basePrice !== undefined) {
      if (
        !isValidNumber(basePrice) ||
        Number(basePrice) < 0
      ) {
        return validationError(
          res,
          400,
          "Base price must be a valid non-negative number."
        );
      }

      roomType.basePrice = Number(basePrice);
    }

    if (capacity !== undefined) {
      if (
        !isValidNumber(capacity) ||
        !Number.isInteger(Number(capacity)) ||
        Number(capacity) < 1
      ) {
        return validationError(
          res,
          400,
          "Capacity must be a positive integer."
        );
      }

      roomType.capacity = Number(capacity);
    }

    if (bedType !== undefined) {
      if (!allowedBedTypes.includes(bedType)) {
        return validationError(
          res,
          400,
          "Invalid bed type."
        );
      }

      roomType.bedType = bedType;
    }

    if (amenities !== undefined) {
      try {
        roomType.amenities = parseAmenities(amenities);
      } catch (error) {
        return validationError(
          res,
          400,
          error.message
        );
      }
    }

    if (isActive !== undefined) {
      const parsedIsActive = parseBoolean(isActive);

      if (parsedIsActive === null) {
        return validationError(
          res,
          400,
          "isActive must be true or false."
        );
      }

      roomType.isActive = parsedIsActive;
    }

    const oldImageUrl = roomType.image;

    if (req.file) {
      newImageUrl = await saveRoomTypeImage(req.file);
      roomType.image = newImageUrl;
    }

    await roomType.save();

    if (newImageUrl && oldImageUrl) {
      await cleanupImage(oldImageUrl);
    }

    return res.status(200).json({
      success: true,
      message: "Room type updated successfully.",
      roomType
    });

  } catch (error) {
    await cleanupImage(newImageUrl);

    if (error.code === 11000) {
      return validationError(
        res,
        409,
        "Room type name already exists."
      );
    }

    next(error);
  }
};

const deleteRoomType = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return validationError(
        res,
        400,
        "Invalid room type ID."
      );
    }

    const roomType = await RoomType.findById(req.params.id);

    if (!roomType) {
      return validationError(
        res,
        404,
        "Room type not found."
      );
    }

    const associatedRooms = await Room.countDocuments({
      roomType: roomType._id
    });

    if (associatedRooms > 0) {
      return validationError(
        res,
        409,
        "Cannot delete this room type because rooms are associated with it."
      );
    }

    await RoomType.findByIdAndDelete(roomType._id);

    await cleanupImage(roomType.image);

    return res.status(200).json({
      success: true,
      message: "Room type deleted successfully."
    });

  } catch (error) {
    next(error);
  }
};

module.exports = {
  createRoomType,
  getRoomTypes,
  getRoomTypeById,
  updateRoomType,
  deleteRoomType
};