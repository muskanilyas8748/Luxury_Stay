const express = require("express");
const router = express.Router();

const {
  createServiceRequest,
  getServiceRequests,
  getServiceRequestById,
  assignServiceRequest,
  startServiceRequest,
  completeServiceRequest,
  cancelServiceRequest
} = require("../controllers/serviceController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");

router.use(protect);

router.post(
  "/",
  requirePermission("services.create"),
  createServiceRequest
);

router.get(
  "/",
  requirePermission("services.view"),
  getServiceRequests
);

router.get(
  "/:id",
  requirePermission("services.view"),
  getServiceRequestById
);

router.patch(
  "/:id/assign",
  requirePermission("services.assign"),
  assignServiceRequest
);

router.patch(
  "/:id/start",
  requirePermission("services.work"),
  startServiceRequest
);

router.patch(
  "/:id/complete",
  requirePermission("services.work"),
  completeServiceRequest
);

router.patch(
  "/:id/cancel",
  requirePermission("services.cancel"),
  cancelServiceRequest
);

module.exports = router;