const express = require("express");
const router = express.Router();

const {
  getDashboard,
  getRevenueReport,
  getReservationReport,
  getOccupancyReport,
  getOperationsReport,
  getStaffPerformanceReport,
  getFeedbackReport
} = require("../controllers/reportController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");

router.use(protect);

router.use(requirePermission("reports.view"));

router.get("/dashboard", getDashboard);

router.get("/revenue", getRevenueReport);

router.get("/reservations", getReservationReport);

router.get("/occupancy", getOccupancyReport);

router.get("/operations", getOperationsReport);

router.get("/staff-performance", getStaffPerformanceReport);

router.get("/feedback", getFeedbackReport);

module.exports = router;