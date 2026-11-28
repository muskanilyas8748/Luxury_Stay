const express = require("express");
const router = express.Router();

const {
  getAuditLogs,
  getAuditStats
} = require("../controllers/auditController");

const { protect } = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");

router.use(protect, authorize("admin"));

// "/stats" must stay above any "/:id" style route added later.
router.get("/stats", getAuditStats);
router.get("/", getAuditLogs);

module.exports = router;
