const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();

const {
  getPublicOffers,
  getCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  duplicateCoupon,
  bulkCoupons,
  getCouponUsage,
  validateCouponCode
} = require("../controllers/couponController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");

// Stops people from guessing promo codes.
const validateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 40,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many attempts. Please try again later." }
});

// Public offers list (no login) - registered before protect.
router.get("/offers", getPublicOffers);

router.use(protect);

// Must stay above "/:id".
router.post("/validate", validateLimiter, validateCouponCode);

router.post("/bulk", requirePermission("coupons.manage"), bulkCoupons);

router.get("/", requirePermission("coupons.manage"), getCoupons);
router.post("/", requirePermission("coupons.manage"), createCoupon);
router.post("/:id/duplicate", requirePermission("coupons.manage"), duplicateCoupon);
router.get("/:id/usage", requirePermission("coupons.manage"), getCouponUsage);
router.patch("/:id", requirePermission("coupons.manage"), updateCoupon);
router.delete("/:id", requirePermission("coupons.manage"), deleteCoupon);

module.exports = router;
