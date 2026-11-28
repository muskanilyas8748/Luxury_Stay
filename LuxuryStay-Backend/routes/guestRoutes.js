const express = require("express");
const router = express.Router();

const {
  createGuest,
  getGuests,
  getGuestById,
  updateGuest,
  deleteGuest,
  blockGuest,
  unblockGuest
} = require("../controllers/guestController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");

router.use(protect);

router.post(
  "/",
  requirePermission("guests.manage"),
  createGuest
);

router.get(
  "/",
  requirePermission("guests.manage"),
  getGuests
);

router.get(
  "/:id",
  requirePermission("guests.manage"),
  getGuestById
);

router.put(
  "/:id",
  requirePermission("guests.manage"),
  updateGuest
);

router.patch(
  "/:id/block",
  requirePermission("guests.block"),
  blockGuest
);

router.patch(
  "/:id/unblock",
  requirePermission("guests.block"),
  unblockGuest
);

router.delete(
  "/:id",
  requirePermission("guests.delete"),
  deleteGuest
);

module.exports = router;