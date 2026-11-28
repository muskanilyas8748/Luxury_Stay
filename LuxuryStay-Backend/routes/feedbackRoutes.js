const express = require("express");
const router = express.Router();

const {
  createFeedback,
  getFeedbacks,
  getApprovedFeedbacks,
  getFeedbackById,
  updateFeedbackStatus,
  respondToFeedback,
  deleteFeedback,
  getFeedbackStats
} = require("../controllers/feedbackController");

const { protect } = require("../middleware/authMiddleware");
const { authorize, requirePermission } = require("../middleware/roleMiddleware");

router.get("/approved", getApprovedFeedbacks);

router.use(protect);

router.get(
  "/stats",
  requirePermission("reports.view"),
  getFeedbackStats
);

router.post(
  "/",
  requirePermission("feedback.create"),
  createFeedback
);

router.get(
  "/",
  requirePermission("feedback.view"),
  getFeedbacks
);

router.get(
  "/:id",
  requirePermission("feedback.view"),
  getFeedbackById
);

router.patch(
  "/:id/status",
  requirePermission("feedback.manage"),
  updateFeedbackStatus
);

router.patch(
  "/:id/respond",
  requirePermission("feedback.manage"),
  respondToFeedback
);

router.delete(
  "/:id",
  authorize("admin"),
  deleteFeedback
);

module.exports = router;