const express = require("express");
const router = express.Router();

const {
  createRequest,
  getRequests,
  getRequestById,
  assignRequest,
  acceptRequest,
  startRequest,
  completeRequest,
  cancelRequest
} = require("../controllers/maintenanceController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");

router.use(protect);

router.post(
  "/",
  requirePermission("maintenance.create"),
  createRequest
);

router.get(
  "/",
  requirePermission("maintenance.view"),
  getRequests
);

router.get(
  "/:id",
  requirePermission("maintenance.view"),
  getRequestById
);

router.patch(
  "/:id/assign",
  requirePermission("maintenance.assign"),
  assignRequest
);

router.patch(
  "/:id/accept",
  requirePermission("maintenance.work"),
  acceptRequest
);

router.patch(
  "/:id/start",
  requirePermission("maintenance.work"),
  startRequest
);

router.patch(
  "/:id/complete",
  requirePermission("maintenance.work"),
  completeRequest
);

router.patch(
  "/:id/cancel",
  requirePermission("maintenance.assign"),
  cancelRequest
);

module.exports = router;