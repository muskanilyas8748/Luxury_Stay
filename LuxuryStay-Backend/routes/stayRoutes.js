const express = require("express");
const router = express.Router();

const {
  checkInGuest,
  checkOutGuest,
  getStays,
  getStayById,
  updateStay,
  issueKey,
  returnKey
} = require("../controllers/stayController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");

router.use(protect);

router.post(
  "/check-in",
  requirePermission("stays.manage"),
  checkInGuest
);

router.post(
  "/check-out/:id",
  requirePermission("stays.manage"),
  checkOutGuest
);

router.get(
  "/",
  requirePermission("stays.manage"),
  getStays
);

router.patch(
  "/:id/key",
  requirePermission("stays.manage"),
  issueKey
);

router.patch(
  "/:id/key/return",
  requirePermission("stays.manage"),
  returnKey
);

router.get(
  "/:id",
  requirePermission("stays.manage"),
  getStayById
);

router.put(
  "/:id",
  requirePermission("stays.manage"),
  updateStay
);

module.exports = router;