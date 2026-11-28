const express = require("express");

const router = express.Router();

const {
  getGuestHistory,
  checkSingleRoomAvailability,
  assignRoom,
  checkInWithRoom,
  getCheckoutSummary,
  previewBill,
  generateBill,
  addInvoiceCharges,
  syncInvoiceServices,
  printInvoice,
  emailInvoice
} = require("../controllers/frontDeskController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");

router.use(protect);

router.get(
  "/guests/:id/history",
  requirePermission("guests.manage"),
  getGuestHistory
);

router.get(
  "/rooms/:roomId/availability",
  requirePermission("reservations.manage"),
  checkSingleRoomAvailability
);

router.patch(
  "/reservations/:id/assign-room",
  requirePermission("reservations.manage"),
  assignRoom
);

router.post(
  "/check-in",
  requirePermission("stays.manage"),
  checkInWithRoom
);

router.get(
  "/stays/:id/checkout-summary",
  requirePermission("stays.manage"),
  getCheckoutSummary
);

router.get(
  "/billing/reservations/:reservationId/preview",
  requirePermission("invoices.manage"),
  previewBill
);

router.post(
  "/billing/reservations/:reservationId/generate",
  requirePermission("invoices.manage"),
  generateBill
);

router.post(
  "/invoices/:id/charges",
  requirePermission("invoices.manage"),
  addInvoiceCharges
);

router.post(
  "/invoices/:id/sync-services",
  requirePermission("invoices.manage"),
  syncInvoiceServices
);

router.get(
  "/invoices/:id/print",
  requirePermission("invoices.manage"),
  printInvoice
);

router.post(
  "/invoices/:id/email",
  requirePermission("invoices.manage"),
  emailInvoice
);

module.exports = router;