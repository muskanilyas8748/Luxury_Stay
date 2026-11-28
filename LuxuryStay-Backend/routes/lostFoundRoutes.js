const express = require("express");
const router = express.Router();

const {
  getItems,
  getStats,
  createItem,
  updateItem,
  changeStatus,
  deleteItem
} = require("../controllers/lostFoundController");

const { protect } = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");

const STAFF = ["admin", "manager", "receptionist", "housekeeping", "maintenance"];

router.use(protect, authorize(...STAFF));

router.get("/stats", getStats);
router.get("/", getItems);
router.post("/", createItem);
router.patch("/:id/status", authorize("admin", "manager", "receptionist"), changeStatus);
router.patch("/:id", updateItem);
router.delete("/:id", authorize("admin", "manager"), deleteItem);

module.exports = router;
