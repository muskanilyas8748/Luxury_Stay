const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();

const {
  getRewards,
  redeemReward,
  getWishlist,
  toggleWishlist
} = require("../controllers/guestPerksController");

const { protect } = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");

const redeemLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many attempts. Please try again later." }
});

router.use(protect, authorize("guest"));

router.get("/rewards", getRewards);
router.post("/rewards/redeem", redeemLimiter, redeemReward);

router.get("/wishlist", getWishlist);
router.post("/wishlist/:roomId", toggleWishlist);

module.exports = router;
