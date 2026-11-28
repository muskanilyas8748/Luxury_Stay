const express = require("express");
const router = express.Router();

const {
  getDemandForecast,
  getPricingInsights,
  createRateSuggestion,
  getRateSuggestions,
  approveRateSuggestion,
  rejectRateSuggestion
} = require("../controllers/analyticsController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");

router.use(protect);

router.get(
  "/forecast",
  requirePermission("reports.view"),
  getDemandForecast
);

router.get(
  "/pricing-insights",
  requirePermission("reports.view"),
  getPricingInsights
);

router.get(
  "/rate-suggestions",
  requirePermission("reports.view"),
  getRateSuggestions
);

router.post(
  "/rate-suggestions",
  requirePermission("rates.suggest"),
  createRateSuggestion
);

router.patch(
  "/rate-suggestions/:id/approve",
  requirePermission("rates.review"),
  approveRateSuggestion
);

router.patch(
  "/rate-suggestions/:id/reject",
  requirePermission("rates.review"),
  rejectRateSuggestion
);

module.exports = router;