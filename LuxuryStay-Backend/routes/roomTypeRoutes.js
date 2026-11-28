const express = require("express");
const router = express.Router();

const {
  createRoomType,
  getRoomTypes,
  getRoomTypeById,
  updateRoomType,
  deleteRoomType
} = require("../controllers/roomTypeController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");
const { optionalAuth } = require("../middleware/optionalAuth");

const roomTypeImageUpload = require("../middleware/roomTypeImageUpload");

router.get(
  "/",
  optionalAuth,
  getRoomTypes
);

router.get(
  "/:id",
  optionalAuth,
  getRoomTypeById
);

router.post(
  "/",
  protect,
  requirePermission("room_types.manage"),
  roomTypeImageUpload.single("image"),
  createRoomType
);

router.put(
  "/:id",
  protect,
  requirePermission("room_types.manage"),
  roomTypeImageUpload.single("image"),
  updateRoomType
);

router.delete(
  "/:id",
  protect,
  requirePermission("room_types.delete"),
  deleteRoomType
);

module.exports = router;