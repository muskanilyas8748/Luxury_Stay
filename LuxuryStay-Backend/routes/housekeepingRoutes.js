const express = require("express");
const router = express.Router();

const {
  createTask,
  getRoomBoard,
  getTasks,
  getTaskById,
  assignTask,
  startTask,
  completeTask,
  cancelTask
} = require("../controllers/housekeepingController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");

router.use(protect);

router.post(
  "/",
  requirePermission("housekeeping.create"),
  createTask
);

router.get(
  "/",
  requirePermission("housekeeping.view"),
  getTasks
);

router.get(
  "/board",
  requirePermission("housekeeping.view"),
  getRoomBoard
);

router.get(
  "/:id",
  requirePermission("housekeeping.view"),
  getTaskById
);

router.patch(
  "/:id/assign",
  requirePermission("housekeeping.assign"),
  assignTask
);

router.patch(
  "/:id/start",
  requirePermission("housekeeping.work"),
  startTask
);

router.patch(
  "/:id/complete",
  requirePermission("housekeeping.work"),
  completeTask
);

router.patch(
  "/:id/cancel",
  requirePermission("housekeeping.assign"),
  cancelTask
);

module.exports = router;