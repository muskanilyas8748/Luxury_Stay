// Path: routes/settingRoutes.js  (mounted at /api/v1/settings)
const express = require("express");
const router = express.Router();

const {
  getSettings,
  updateSettings,
  resetSettings,
  getTaxes,
  updateTaxes,
  getNotificationRules,
  updateNotificationRules
} = require("../controllers/settingController");

const {
  getRates,
  updateRoomTypeRate,
  updateRoomRate
} = require("../controllers/rateController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");

router.use(protect);

router.use(requirePermission("settings.manage"));

router.get("/", getSettings);

router.put("/", updateSettings);

router.patch("/reset", resetSettings);

// Multiple taxes (GST, service charge, ...)
router.get("/taxes", getTaxes);
router.put("/taxes", updateTaxes);

// Room rates (room type base price + per-room price)
router.get("/rates", getRates);
router.put("/rates/room-types/:id", updateRoomTypeRate);
router.put("/rates/rooms/:id", updateRoomRate);

// Admin notification rules (on/off + which roles receive each type)
router.get("/notification-rules", getNotificationRules);
router.put("/notification-rules", updateNotificationRules);

module.exports = router;