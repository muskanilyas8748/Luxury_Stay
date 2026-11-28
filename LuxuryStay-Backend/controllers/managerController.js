const User = require("../models/User");
const Room = require("../models/Room");
const Reservation = require("../models/Reservation");
const Feedback = require("../models/Feedback");
const HousekeepingTask = require("../models/HousekeepingTask");
const MaintenanceRequest = require("../models/MaintenanceRequest");
const ServiceRequest = require("../models/ServiceRequest");

const STAFF_ROLES = ["manager", "receptionist", "housekeeping", "maintenance"];
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;

const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const escapeRegex = (text) =>
  String(text).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getStaff = async (req, res, next) => {
  try {
    const { role, isActive, search } = req.query;

    const filter = {
      role: { $in: STAFF_ROLES },
      isDeleted: { $ne: true }
    };

    if (role) {
      if (!STAFF_ROLES.includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Invalid staff role filter."
        });
      }

      filter.role = role;
    }

    if (isActive !== undefined) {
      if (!["true", "false"].includes(isActive)) {
        return res.status(400).json({
          success: false,
          message: "isActive must be true or false."
        });
      }

      filter.isActive = isActive === "true";
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const staff = await User.find(filter)
      .select("name email phone role isActive profileImage createdAt")
      .sort({ role: 1, name: 1 })
      .lean();

    const staffIds = staff.map((member) => member._id);

    const groupOpenWork = (statuses) => [
      {
        $match: {
          assignedTo: { $in: staffIds },
          status: { $in: statuses }
        }
      },
      { $group: { _id: "$assignedTo", total: { $sum: 1 } } }
    ];

    const [housekeepingCounts, maintenanceCounts, serviceCounts] =
      await Promise.all([
        HousekeepingTask.aggregate(
          groupOpenWork(["pending", "assigned", "in_progress"])
        ),
        MaintenanceRequest.aggregate(
          groupOpenWork(["pending", "assigned", "in_progress"])
        ),
        ServiceRequest.aggregate(
          groupOpenWork(["pending", "accepted", "in_progress"])
        )
      ]);

    const toMap = (rows) =>
      new Map(rows.map((row) => [String(row._id), row.total]));

    const hkMap = toMap(housekeepingCounts);
    const mtMap = toMap(maintenanceCounts);
    const svMap = toMap(serviceCounts);

    const result = staff.map((member) => {
      const key = String(member._id);
      const housekeeping = hkMap.get(key) || 0;
      const maintenance = mtMap.get(key) || 0;
      const services = svMap.get(key) || 0;

      return {
        ...member,
        openWork: {
          housekeeping,
          maintenance,
          services,
          total: housekeeping + maintenance + services
        }
      };
    });

    return res.status(200).json({
      success: true,
      message: "Staff fetched successfully.",
      totalStaff: result.length,
      staff: result
    });
  } catch (error) {
    next(error);
  }
};

const getOccupancyTrend = async (req, res, next) => {
  try {
    const today = startOfDay(new Date());

    const end = req.query.endDate
      ? startOfDay(new Date(req.query.endDate))
      : today;

    const start = req.query.startDate
      ? startOfDay(new Date(req.query.startDate))
      : new Date(end.getTime() - 29 * DAY_MS);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid startDate and endDate (YYYY-MM-DD)."
      });
    }

    if (start > end) {
      return res.status(400).json({
        success: false,
        message: "startDate cannot be after endDate."
      });
    }

    const totalDays = Math.round((end - start) / DAY_MS) + 1;

    if (totalDays > MAX_RANGE_DAYS) {
      return res.status(400).json({
        success: false,
        message: `Date range cannot exceed ${MAX_RANGE_DAYS} days.`
      });
    }

    const rangeEndExclusive = new Date(end.getTime() + DAY_MS);

    const [totalRooms, reservations] = await Promise.all([
      Room.countDocuments({ isActive: true }),
      Reservation.find({
        status: { $in: ["checked_in", "checked_out"] },
        checkInDate: { $lt: rangeEndExclusive },
        checkOutDate: { $gt: start }
      })
        .select("room checkInDate checkOutDate")
        .lean()
    ]);

    const days = [];
    let occupiedTotal = 0;

    for (let i = 0; i < totalDays; i += 1) {
      const dayStart = new Date(start.getTime() + i * DAY_MS);
      const dayEnd = new Date(dayStart.getTime() + DAY_MS);

      const occupiedRoomIds = new Set();

      reservations.forEach((reservation) => {
        if (
          new Date(reservation.checkInDate) < dayEnd &&
          new Date(reservation.checkOutDate) > dayStart
        ) {
          occupiedRoomIds.add(String(reservation.room));
        }
      });

      const occupiedRooms = occupiedRoomIds.size;
      occupiedTotal += occupiedRooms;

      days.push({
        date: dayStart.toISOString().slice(0, 10),
        occupiedRooms,
        availableRooms: Math.max(totalRooms - occupiedRooms, 0),
        occupancyRate:
          totalRooms > 0
            ? Number(((occupiedRooms / totalRooms) * 100).toFixed(2))
            : 0
      });
    }

    const averageOccupancyRate =
      totalRooms > 0
        ? Number(((occupiedTotal / (totalRooms * totalDays)) * 100).toFixed(2))
        : 0;

    const peakDay = days.reduce(
      (best, day) =>
        !best || day.occupancyRate > best.occupancyRate ? day : best,
      null
    );

    return res.status(200).json({
      success: true,
      message: "Occupancy report generated successfully.",
      summary: {
        startDate: start.toISOString().slice(0, 10),
        endDate: end.toISOString().slice(0, 10),
        totalDays,
        totalRooms,
        averageOccupancyRate,
        peakDay
      },
      days
    });
  } catch (error) {
    next(error);
  }
};

const getComplaints = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit, 10) || 10)
    );
    const skip = (page - 1) * limit;

    const maxRating =
      req.query.maxRating === undefined ? 2 : Number(req.query.maxRating);

    if (!Number.isInteger(maxRating) || maxRating < 1 || maxRating > 5) {
      return res.status(400).json({
        success: false,
        message: "maxRating must be a whole number from 1 to 5."
      });
    }

    const filter = { rating: { $lte: maxRating } };

    if (req.query.status) {
      if (!["pending", "approved", "rejected"].includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid feedback status."
        });
      }

      filter.status = req.query.status;
    }

    if (req.query.unanswered === "true") {
      filter.$or = [{ response: "" }, { response: null }];
    }

    const [complaints, total] = await Promise.all([
      Feedback.find(filter)
        .populate("guest", "name email phone")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Feedback.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Complaints fetched successfully.",
      totalComplaints: total,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      complaints
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStaff,
  getOccupancyTrend,
  getComplaints
};