const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();

const {
  getAvailableRooms,
  getBookingPolicyInfo,
  getMyCancellationTerms,
  createMyReservation,
  getMyReservations,
  cancelMyReservation,
  getMyInvoices,
  printMyInvoice,
  emailMyInvoice,
  createMyMaintenanceRequest,
  getMyMaintenanceRequests,
  getMyServiceRequests,
  createMyServiceRequest,
  cancelMyServiceRequest,
  getMyFeedback,
  getMyProfile,
  updateMyProfile,
  changeMyPassword
} = require("../controllers/portalController");

const { createMyFeedback } = require("../controllers/guestFeedbackController");
const { exportMyData } = require("../controllers/privacyController");
const { protect } = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");
const {
  requireCheckIn,
  getMyAccess
} = require("../middleware/guestAccessMiddleware");

const emailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many email requests. Please try again later."
  }
});

router.use(protect, authorize("guest"));

router.get("/my-data", exportMyData);

router.get("/access", getMyAccess);

router.get("/booking-policy", getBookingPolicyInfo);

router.get("/rooms/available", getAvailableRooms);

router.get("/reservations", getMyReservations);
router.post("/reservations", createMyReservation);
router.get(
  "/reservations/:id/cancellation-terms",
  getMyCancellationTerms
);

router.patch("/reservations/:id/cancel", cancelMyReservation);

router.get("/invoices", getMyInvoices);
router.get("/invoices/:id/print", printMyInvoice);
router.post("/invoices/:id/email", emailLimiter, emailMyInvoice);

// Dashboard features: open only after the guest's first check-in.
router.get("/maintenance", requireCheckIn, getMyMaintenanceRequests);
router.post("/maintenance", requireCheckIn, createMyMaintenanceRequest);

router.get("/service-requests", requireCheckIn, getMyServiceRequests);
router.post("/service-requests", requireCheckIn, createMyServiceRequest);
router.patch(
  "/service-requests/:id/cancel",
  requireCheckIn,
  cancelMyServiceRequest
);

router.get("/feedback", getMyFeedback);
router.post("/feedback", requireCheckIn, createMyFeedback);

router.get("/profile", getMyProfile);
router.patch("/profile", updateMyProfile);
router.patch("/password", changeMyPassword);

module.exports = router;