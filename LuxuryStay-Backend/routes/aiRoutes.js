const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();

const {
  getStatus,
  chatWithConcierge,
  analyzeFeedback,
  analyzePendingFeedback,
  getFeedbackInsights,
  getFeedbackSummary,
  suggestFeedbackReply,
  triage,
  autoAssignRequest
} = require("../controllers/aiController");

const { protect } = require("../middleware/authMiddleware");
const { optionalAuth } = require("../middleware/optionalAuth");
const { requirePermission, requireAnyPermission } = require("../middleware/roleMiddleware");

const limiterMessage = (message) => ({ success: false, message });

// Public chat: strict per-IP limit so nobody can burn the free Groq quota.
const chatLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: Number(process.env.AI_CHAT_LIMIT) || 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
  message: limiterMessage("You are sending messages very fast. Please wait a moment.")
});

const toolLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: Number(process.env.AI_TOOL_LIMIT) || 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
  message: limiterMessage("Too many AI requests. Please try again in a few minutes.")
});

// Guests may use the triage helper too; staff need maintenance.create.
const guestOrMaintenanceCreate = (req, res, next) => {
  if (req.user?.role === "guest") return next();
  return requirePermission("maintenance.create")(req, res, next);
};

router.get("/status", getStatus);

router.post("/chat", chatLimiter, optionalAuth, chatWithConcierge);

router.use(protect, toolLimiter);

router.get(
  "/feedback/insights",
  requireAnyPermission("feedback.view", "reports.view"),
  getFeedbackInsights
);

router.get(
  "/feedback/summary",
  requireAnyPermission("feedback.view", "reports.view"),
  getFeedbackSummary
);

router.post(
  "/feedback/analyze-pending",
  requirePermission("feedback.manage"),
  analyzePendingFeedback
);

router.post(
  "/feedback/:id/analyze",
  requirePermission("feedback.view"),
  analyzeFeedback
);

router.post(
  "/feedback/:id/suggest-reply",
  requirePermission("feedback.manage"),
  suggestFeedbackReply
);

router.post("/maintenance/triage", guestOrMaintenanceCreate, triage);

router.post(
  "/maintenance/:id/auto-assign",
  requirePermission("maintenance.assign"),
  autoAssignRequest
);

module.exports = router;
