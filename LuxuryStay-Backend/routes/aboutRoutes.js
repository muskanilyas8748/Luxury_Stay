const express = require("express");
const router = express.Router();

const {
  getAbout,
  createOrUpdateAbout,
  updateAbout,
  deleteAbout
} = require("../controllers/aboutController");

const {
  protect
} = require("../middleware/authMiddleware");

const {
  authorize
} = require("../middleware/roleMiddleware");

const aboutImageUpload = require(
  "../middleware/aboutImageUpload"
);

router.get("/", getAbout);

router.post(
  "/",
  protect,
  authorize("admin"),
  aboutImageUpload.single("image"),
  createOrUpdateAbout
);

router.put(
  "/:id",
  protect,
  authorize("admin"),
  aboutImageUpload.single("image"),
  updateAbout
);

router.delete(
  "/:id",
  protect,
  authorize("admin"),
  deleteAbout
);

module.exports = router;