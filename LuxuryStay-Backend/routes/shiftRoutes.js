const express = require("express");
const router = express.Router();

const {
  getSchedulableStaff,
  getShifts,
  getMyShifts,
  assignShifts,
  copyWeek,
  deleteShift
} = require("../controllers/shiftController");

const { protect } = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");

const STAFF = ["admin", "manager", "receptionist", "housekeeping", "maintenance"];

router.use(protect);

// Every staff member can read their own roster.
router.get("/my", authorize(...STAFF), getMyShifts);

// Planning the roster is for admin and manager only.
router.use(authorize("admin", "manager"));

router.get("/staff", getSchedulableStaff);
router.get("/", getShifts);
router.post("/copy-week", copyWeek);
router.post("/", assignShifts);
router.delete("/:id", deleteShift);

module.exports = router;
