const express = require("express");
const router = express.Router();

const { getOccupancyCalendar } = require("../controllers/calendarController");
const { protect } = require("../middleware/authMiddleware");
const { requireAnyPermission } = require("../middleware/roleMiddleware");

router.use(protect);

router.get(
  "/",
  requireAnyPermission("reservations.view", "reservations.manage"),
  getOccupancyCalendar
);

module.exports = router;
