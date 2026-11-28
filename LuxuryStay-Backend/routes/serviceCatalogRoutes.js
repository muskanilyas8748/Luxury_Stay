const express = require("express");
const router = express.Router();

const {
  createService,
  getServices,
  getServiceById,
  updateService,
  deleteService
} = require("../controllers/serviceCatalogController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");
const { optionalAuth } = require("../middleware/optionalAuth");

const uploadServiceImage = require(
  "../middleware/serviceUploadMiddleware"
);

router.get(
  "/",
  optionalAuth,
  getServices
);

router.get(
  "/:id",
  optionalAuth,
  getServiceById
);

router.post(
  "/",
  protect,
  requirePermission("service_catalog.manage"),
  uploadServiceImage.single("image"),
  createService
);

router.patch(
  "/:id",
  protect,
  requirePermission("service_catalog.manage"),
  uploadServiceImage.single("image"),
  updateService
);

router.delete(
  "/:id",
  protect,
  requirePermission("service_catalog.manage"),
  deleteService
);

module.exports = router;