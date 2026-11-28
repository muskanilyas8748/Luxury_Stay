const express = require("express");
const router = express.Router();

const {
  createPayment,
  getPayments,
  getPaymentById,
  refundPayment
} = require("../controllers/paymentController");

const { protect } = require("../middleware/authMiddleware");
const {
  requirePermission,
  requireAnyPermission
} = require("../middleware/roleMiddleware");

router.use(protect);

// Read-only routes: payments.view (manager) OR payments.manage (receptionist/admin)
const canViewPayments = requireAnyPermission(
  "payments.view",
  "payments.manage"
);

router.post(
  "/",
  requirePermission("payments.manage"),
  createPayment
);

router.get(
  "/",
  canViewPayments,
  getPayments
);

router.get(
  "/:id",
  canViewPayments,
  getPaymentById
);

router.patch(
  "/:id/refund",
  requirePermission("payments.refund"),
  refundPayment
);

module.exports = router;