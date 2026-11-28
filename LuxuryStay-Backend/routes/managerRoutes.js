// const express = require("express");

// const router = express.Router();

// const {
//   getStaff,
//   getOccupancyTrend,
//   getComplaints
// } = require("../controllers/managerController");

// const { protect } = require("../middleware/authMiddleware");
// const { authorize } = require("../middleware/roleMiddleware");

// router.use(protect, authorize("manager", "admin"));

// router.get("/staff", getStaff);

// router.get("/occupancy", getOccupancyTrend);

// router.get("/complaints", getComplaints);

// module.exports = router;



const express = require("express");

const router = express.Router();

const {
  getStaff,
  getOccupancyTrend,
  getComplaints
} = require("../controllers/managerController");

const { protect } = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");

router.use(protect);

// The staff list is also needed by the receptionist, who can now assign
// housekeeping, maintenance and service work to staff members.
router.get("/staff", authorize("manager", "admin", "receptionist"), getStaff);

router.use(authorize("manager", "admin"));

router.get("/occupancy", getOccupancyTrend);

router.get("/complaints", getComplaints);

module.exports = router;