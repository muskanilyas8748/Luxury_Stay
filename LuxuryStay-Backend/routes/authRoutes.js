const express = require("express");
const router = express.Router();
const rateLimit = require("express-rate-limit");

const {
  register,
  verifyEmail,
  resendVerification,
  login,
  forgotPassword,
  resetPassword,
  getMe,
  logout,
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again after 15 minutes.",
  },
});

const emailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many email requests. Please try again later.",
  },
});

router.post("/register", authLimiter, register);

router.get("/verify-email", authLimiter, verifyEmail);
router.post("/verify-email", authLimiter, verifyEmail);

router.post("/resend-verification", emailLimiter, resendVerification);

router.post("/login", authLimiter, login);

router.post("/forgot-password", emailLimiter, forgotPassword);

router.get("/reset-password", authLimiter, resetPassword);

router.post("/reset-password", authLimiter, resetPassword);

router.get("/me", protect, getMe);

router.post("/logout", protect, logout);

module.exports = router;