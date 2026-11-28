const express = require("express");
const router = express.Router();

const {
  createRoom,
  getRooms,
  getRoomById,
  updateRoom,
  deleteRoom
} = require("../controllers/roomController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");
const { optionalAuth } = require("../middleware/optionalAuth");

const uploadRoomImage = require("../middleware/roomImageUpload");

router.get(
  "/",
  optionalAuth,
  getRooms
);

router.get(
  "/:id",
  optionalAuth,
  getRoomById
);

router.post(
  "/",
  protect,
  requirePermission("rooms.manage"),
  uploadRoomImage.single("image"),
  createRoom
);

router.put(
  "/:id",
  protect,
  requirePermission("rooms.manage"),
  uploadRoomImage.single("image"),
  updateRoom
);

router.delete(
  "/:id",
  protect,
  requirePermission("rooms.delete"),
  deleteRoom
);

module.exports = router;