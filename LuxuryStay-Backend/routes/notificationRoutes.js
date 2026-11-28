const express = require("express");
const router = express.Router();

const {
  getNotifications,
  markAllRead,
  markRead,
  clearRead,
  deleteNotification,
  broadcastNotification
} = require("../controllers/notificationController");

const { protect } = require("../middleware/authMiddleware");
const { requirePermission } = require("../middleware/roleMiddleware");

router.use(protect);

router.post(
  "/broadcast",
  requirePermission("notifications.broadcast"),
  broadcastNotification
);

router.get("/", getNotifications);

router.patch("/read-all", markAllRead);
router.delete("/read", clearRead);

router.patch("/:id/read", markRead);
router.delete("/:id", deleteNotification);

module.exports = router;