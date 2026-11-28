const express = require("express");
const router = express.Router();

const {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoice,
  cancelInvoice
} = require("../controllers/invoiceController");

const { protect } = require("../middleware/authMiddleware");
const {
  requirePermission,
  requireAnyPermission
} = require("../middleware/roleMiddleware");

router.use(protect);

// Read-only routes: invoices.view (manager) OR invoices.manage (receptionist/admin)
const canViewInvoices = requireAnyPermission(
  "invoices.view",
  "invoices.manage"
);

router.post(
  "/",
  requirePermission("invoices.manage"),
  createInvoice
);

router.get(
  "/",
  canViewInvoices,
  getInvoices
);

router.get(
  "/:id",
  canViewInvoices,
  getInvoiceById
);

router.put(
  "/:id",
  requirePermission("invoices.edit"),
  updateInvoice
);

router.patch(
  "/:id/cancel",
  requirePermission("invoices.edit"),
  cancelInvoice
);

module.exports = router;