const express = require("express");
const router = express.Router();

const {
  createReservation,
  getReservations,
  getReservationById,
  updateReservation,
  cancelReservation,
  confirmReservation,
  getRoomAvailability,
  getCancellationTerms
} = require("../controllers/reservationController");

const { protect } = require("../middleware/authMiddleware");
const {
  requirePermission,
  requireAnyPermission
} = require("../middleware/roleMiddleware");

router.use(protect);

// Read-only routes: reservations.view (manager) OR reservations.manage (receptionist/admin)
const canViewReservations = requireAnyPermission(
  "reservations.view",
  "reservations.manage"
);

router.post(
  "/",
  requirePermission("reservations.manage"),
  createReservation
);

router.get(
  "/",
  canViewReservations,
  getReservations
);

router.get(
  "/availability",
  canViewReservations,
  getRoomAvailability
);

router.get(
  "/:id/cancellation-terms",
  canViewReservations,
  getCancellationTerms
);

router.get(
  "/:id",
  canViewReservations,
  getReservationById
);

router.put(
  "/:id",
  requirePermission("reservations.manage"),
  updateReservation
);

router.patch(
  "/:id/confirm",
  requirePermission("reservations.manage"),
  confirmReservation
);

router.patch(
  "/:id/cancel",
  requirePermission("reservations.manage"),
  cancelReservation
);

module.exports = router;