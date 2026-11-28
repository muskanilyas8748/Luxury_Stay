const mongoose = require("mongoose");
const Reservation = require("../models/Reservation");
const Guest = require("../models/Guest");
const User = require("../models/User");
const Room = require("../models/Room");
const Payment = require("../models/Payment");
const Invoice = require("../models/Invoice");
const HousekeepingTask = require("../models/HousekeepingTask");
const MaintenanceRequest = require("../models/MaintenanceRequest");
const Feedback = require("../models/Feedback");
const { countLiveStatuses } = require("../utils/roomLiveStatus");

const parseDateRange = (query) => {
  const startDate = query.startDate ? new Date(query.startDate) : null;
  const endDate = query.endDate ? new Date(query.endDate) : null;

  if (
    (startDate && Number.isNaN(startDate.getTime())) ||
    (endDate && Number.isNaN(endDate.getTime()))
  ) {
    return { error: "Invalid report date." };
  }

  if (startDate && endDate && startDate > endDate) {
    return { error: "Start date cannot be after end date." };
  }

  return { startDate, endDate };
};

const buildCreatedAtFilter = (startDate, endDate) => {
  const filter = {};

  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = startDate;
    if (endDate) filter.createdAt.$lte = endDate;
  }

  return filter;
};

const getRecentActivities = async (limit = 10) => {
  const [reservations, payments, housekeeping, maintenance, feedbacks] =
    await Promise.all([
      Reservation.find()
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate("guest", "name")
        .populate("room", "roomNumber")
        .select("reservationNumber status guest room createdAt")
        .lean(),

      Payment.find()
        .sort({ createdAt: -1 })
        .limit(limit)
        .select("amount status paymentMethod createdAt")
        .lean(),

      HousekeepingTask.find()
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate("room", "roomNumber")
        .select("status room createdAt")
        .lean(),

      MaintenanceRequest.find()
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate("room", "roomNumber")
        .select("status room createdAt")
        .lean(),

      Feedback.find()
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate("guest", "name")
        .select("rating status guest createdAt")
        .lean()
    ]);

  const activities = [
    ...reservations.map((item) => ({
      type: "reservation",
      id: item._id,
      message: `Reservation ${item.reservationNumber} for ${
        item.guest?.name || "guest"
      } (room ${item.room?.roomNumber || "-"}) is ${item.status}.`,
      createdAt: item.createdAt
    })),

    ...payments.map((item) => ({
      type: "payment",
      id: item._id,
      message: `Payment of ${item.amount} received via ${
        item.paymentMethod || "unknown method"
      } (${item.status}).`,
      createdAt: item.createdAt
    })),

    ...housekeeping.map((item) => ({
      type: "housekeeping",
      id: item._id,
      message: `Housekeeping task for room ${
        item.room?.roomNumber || "-"
      } is ${item.status}.`,
      createdAt: item.createdAt
    })),

    ...maintenance.map((item) => ({
      type: "maintenance",
      id: item._id,
      message: `Maintenance request for room ${
        item.room?.roomNumber || "-"
      } is ${item.status}.`,
      createdAt: item.createdAt
    })),

    ...feedbacks.map((item) => ({
      type: "feedback",
      id: item._id,
      message: `${item.guest?.name || "A guest"} left a ${
        item.rating
      }-star review (${item.status}).`,
      createdAt: item.createdAt
    }))
  ];

  return activities
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, limit);
};

const getDashboard = async (req, res, next) => {
  try {
    const liveRoomCounts = countLiveStatuses();

    const [
      totalGuests,
      totalUsers,
      totalStaff,
      activeStaff,
      totalRooms,
      availableRooms,
      occupiedRooms,
      maintenanceRooms,
      reservedRooms,
      cleaningRooms,
      totalReservations,
      activeReservations,
      totalInvoices,
      pendingInvoices,
      revenueResult,
      housekeepingTasks,
      maintenanceRequests,
      recentActivities
    ] = await Promise.all([
      Guest.countDocuments(),

      User.countDocuments({ isDeleted: { $ne: true } }),
      User.countDocuments({ role: { $ne: "guest" }, isDeleted: { $ne: true } }),
      User.countDocuments({
        role: { $ne: "guest" },
        isActive: true,
        isDeleted: { $ne: true }
      }),

      Room.countDocuments({ isActive: true }),
      liveRoomCounts.then((live) => live.counts.available),
      liveRoomCounts.then((live) => live.counts.occupied),
      liveRoomCounts.then((live) => live.counts.maintenance),
      liveRoomCounts.then((live) => live.counts.reserved),
      liveRoomCounts.then((live) => live.counts.cleaning),

      Reservation.countDocuments(),
      Reservation.countDocuments({
        status: { $in: ["pending", "confirmed", "checked_in"] }
      }),

      Invoice.countDocuments(),
      Invoice.countDocuments({
        status: { $in: ["unpaid", "partially_paid"] }
      }),

      Payment.aggregate([
        { $match: { status: "completed" } },
        { $group: { _id: null, totalRevenue: { $sum: "$amount" } } }
      ]),

      HousekeepingTask.countDocuments({
        status: { $in: ["pending", "assigned", "in_progress"] }
      }),
      MaintenanceRequest.countDocuments({
        status: { $in: ["pending", "assigned", "in_progress"] }
      }),

      getRecentActivities(10)
    ]);

    const totalRevenue = revenueResult[0]?.totalRevenue || 0;

    const occupancyRate =
      totalRooms > 0
        ? Number(((occupiedRooms / totalRooms) * 100).toFixed(2))
        : 0;

    return res.status(200).json({
      success: true,
      message: "Dashboard data fetched successfully.",
      dashboard: {
        users: {
          total: totalUsers,
          staff: totalStaff,
          activeStaff,
          guestProfiles: totalGuests
        },

        guests: {
          total: totalGuests
        },

        rooms: {
          total: totalRooms,
          available: availableRooms,
          occupied: occupiedRooms,
          maintenance: maintenanceRooms,
          reserved: reservedRooms,
          cleaning: cleaningRooms,
          occupancyRate: `${occupancyRate}%`
        },

        reservations: {
          total: totalReservations,
          active: activeReservations
        },

        invoices: {
          total: totalInvoices,
          pending: pendingInvoices
        },

        revenue: {
          total: totalRevenue
        },

        operations: {
          pendingHousekeepingTasks: housekeepingTasks,
          pendingMaintenanceRequests: maintenanceRequests
        },

        recentActivities
      }
    });
  } catch (error) {
    next(error);
  }
};

const getRevenueReport = async (req, res, next) => {
  try {
    const currentYear = new Date().getFullYear();

    const year =
      req.query.year === undefined ? currentYear : Number(req.query.year);

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid year between 2000 and 2100."
      });
    }

    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year + 1, 0, 1);

    const match = {
      status: "completed",
      paymentDate: { $gte: startDate, $lt: endDate }
    };

    const [monthlyRevenue, yearlyRevenue, paymentMethods] = await Promise.all([
      Payment.aggregate([
        { $match: match },
        {
          $group: {
            _id: { $month: "$paymentDate" },
            revenue: { $sum: "$amount" },
            transactions: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),

      Payment.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$amount" },
            totalTransactions: { $sum: 1 }
          }
        }
      ]),

      Payment.aggregate([
        { $match: match },
        {
          $group: {
            _id: "$paymentMethod",
            totalAmount: { $sum: "$amount" },
            transactions: { $sum: 1 }
          }
        },
        { $sort: { totalAmount: -1 } }
      ])
    ]);

    const monthNames = [
      "January", "February", "March",
      "April", "May", "June",
      "July", "August", "September",
      "October", "November", "December"
    ];

    const monthlyReport = monthNames.map((month, index) => {
      const record = monthlyRevenue.find((item) => item._id === index + 1);

      return {
        month,
        revenue: record?.revenue || 0,
        transactions: record?.transactions || 0
      };
    });

    return res.status(200).json({
      success: true,
      message: "Revenue report fetched successfully.",
      year,
      summary: {
        totalRevenue: yearlyRevenue[0]?.totalRevenue || 0,
        totalTransactions: yearlyRevenue[0]?.totalTransactions || 0
      },
      monthlyRevenue: monthlyReport,
      paymentMethods
    });
  } catch (error) {
    next(error);
  }
};

const getReservationReport = async (req, res, next) => {
  try {
    const range = parseDateRange(req.query);

    if (range.error) {
      return res.status(400).json({
        success: false,
        message: range.error
      });
    }

    const filter = buildCreatedAtFilter(range.startDate, range.endDate);

    const [statusReport, bookingSourceReport, totalReservations] =
      await Promise.all([
        Reservation.aggregate([
          { $match: filter },
          { $group: { _id: "$status", total: { $sum: 1 } } },
          { $sort: { total: -1 } }
        ]),

        Reservation.aggregate([
          { $match: filter },
          { $group: { _id: "$bookingSource", total: { $sum: 1 } } },
          { $sort: { total: -1 } }
        ]),

        Reservation.countDocuments(filter)
      ]);

    return res.status(200).json({
      success: true,
      message: "Reservation report fetched successfully.",
      totalReservations,
      statusReport,
      bookingSourceReport
    });
  } catch (error) {
    next(error);
  }
};

const getOccupancyReport = async (req, res, next) => {
  try {
    const live = await countLiveStatuses();

    const totalRooms = live.total;
    const occupiedRooms = live.counts.occupied;

    const roomStatusReport = Object.entries(live.counts)
      .filter(([, total]) => total > 0)
      .map(([status, total]) => ({ _id: status, total }))
      .sort((x, y) => y.total - x.total);

    const roomTypeReport = live.byType.sort(
      (x, y) => y.totalRooms - x.totalRooms
    );

    const occupancyRate =
      totalRooms > 0
        ? Number(((occupiedRooms / totalRooms) * 100).toFixed(2))
        : 0;

    return res.status(200).json({
      success: true,
      message: "Room occupancy report fetched successfully.",
      summary: {
        totalRooms,
        occupiedRooms,
        occupancyRate: `${occupancyRate}%`
      },
      roomStatusReport,
      roomTypeReport
    });
  } catch (error) {
    next(error);
  }
};

const getOperationsReport = async (req, res, next) => {
  try {
    const [housekeepingReport, maintenanceReport] = await Promise.all([
      HousekeepingTask.aggregate([
        { $group: { _id: "$status", total: { $sum: 1 } } },
        { $sort: { total: -1 } }
      ]),

      MaintenanceRequest.aggregate([
        { $group: { _id: "$status", total: { $sum: 1 } } },
        { $sort: { total: -1 } }
      ])
    ]);

    return res.status(200).json({
      success: true,
      message: "Hotel operations report fetched successfully.",
      housekeeping: housekeepingReport,
      maintenance: maintenanceReport
    });
  } catch (error) {
    next(error);
  }
};

const getStaffPerformanceReport = async (req, res, next) => {
  try {
    const range = parseDateRange(req.query);

    if (range.error) {
      return res.status(400).json({
        success: false,
        message: range.error
      });
    }

    const roleFilter = req.query.role;
    const staffRoles = ["manager", "receptionist", "housekeeping", "maintenance"];

    if (roleFilter && !staffRoles.includes(roleFilter)) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff role filter."
      });
    }

    const match = {
      assignedTo: { $ne: null },
      ...buildCreatedAtFilter(range.startDate, range.endDate)
    };

    const groupStage = {
      $group: {
        _id: "$assignedTo",
        totalAssigned: { $sum: 1 },
        completed: {
          $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] }
        },
        inProgress: {
          $sum: {
            $cond: [{ $in: ["$status", ["assigned", "in_progress"]] }, 1, 0]
          }
        },
        cancelled: {
          $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] }
        },
        totalCompletionMs: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$status", "completed"] },
                  { $ne: ["$completedAt", null] }
                ]
              },
              { $subtract: ["$completedAt", "$createdAt"] },
              0
            ]
          }
        },
        completedWithTime: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$status", "completed"] },
                  { $ne: ["$completedAt", null] }
                ]
              },
              1,
              0
            ]
          }
        }
      }
    };

    const [housekeepingStats, maintenanceStats] = await Promise.all([
      HousekeepingTask.aggregate([{ $match: match }, groupStage]),
      MaintenanceRequest.aggregate([{ $match: match }, groupStage])
    ]);

    const staffMap = new Map();

    const addStats = (stats, source) => {
      stats.forEach((item) => {
        const key = String(item._id);

        if (!staffMap.has(key)) {
          staffMap.set(key, {
            staffId: item._id,
            totalAssigned: 0,
            completed: 0,
            inProgress: 0,
            cancelled: 0,
            totalCompletionMs: 0,
            completedWithTime: 0,
            housekeepingTasks: 0,
            maintenanceRequests: 0
          });
        }

        const record = staffMap.get(key);

        record.totalAssigned += item.totalAssigned;
        record.completed += item.completed;
        record.inProgress += item.inProgress;
        record.cancelled += item.cancelled;
        record.totalCompletionMs += item.totalCompletionMs;
        record.completedWithTime += item.completedWithTime;
        record[source] += item.totalAssigned;
      });
    };

    addStats(housekeepingStats, "housekeepingTasks");
    addStats(maintenanceStats, "maintenanceRequests");

    const staffIds = [...staffMap.keys()].filter((id) =>
      mongoose.Types.ObjectId.isValid(id)
    );

    const users = await User.find({ _id: { $in: staffIds } })
      .select("name email role isActive")
      .lean();

    const userMap = new Map(users.map((user) => [String(user._id), user]));

    let staffReport = [...staffMap.values()]
      .map((record) => {
        const user = userMap.get(String(record.staffId));

        const completionRate =
          record.totalAssigned > 0
            ? Number(((record.completed / record.totalAssigned) * 100).toFixed(2))
            : 0;

        const avgCompletionHours =
          record.completedWithTime > 0
            ? Number(
                (
                  record.totalCompletionMs /
                  record.completedWithTime /
                  (1000 * 60 * 60)
                ).toFixed(2)
              )
            : null;

        return {
          staff: user
            ? {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isActive: user.isActive
              }
            : { id: record.staffId, name: "Unknown user" },
          totalAssigned: record.totalAssigned,
          completed: record.completed,
          inProgress: record.inProgress,
          cancelled: record.cancelled,
          housekeepingTasks: record.housekeepingTasks,
          maintenanceRequests: record.maintenanceRequests,
          completionRate: `${completionRate}%`,
          avgCompletionHours
        };
      })
      .filter((item) => !roleFilter || item.staff.role === roleFilter)
      .sort((a, b) => b.completed - a.completed);

    return res.status(200).json({
      success: true,
      message: "Staff performance report fetched successfully.",
      totalStaff: staffReport.length,
      staffReport
    });
  } catch (error) {
    next(error);
  }
};

const getFeedbackReport = async (req, res, next) => {
  try {
    const range = parseDateRange(req.query);

    if (range.error) {
      return res.status(400).json({
        success: false,
        message: range.error
      });
    }

    const filter = {
      status: "approved",
      ...buildCreatedAtFilter(range.startDate, range.endDate)
    };

    const [summary, categoryReport, statusReport, monthlyReport] =
      await Promise.all([
        Feedback.aggregate([
          { $match: filter },
          {
            $group: {
              _id: null,
              totalReviews: { $sum: 1 },
              averageRating: { $avg: "$rating" }
            }
          }
        ]),

        Feedback.aggregate([
          { $match: filter },
          {
            $group: {
              _id: "$category",
              totalReviews: { $sum: 1 },
              averageRating: { $avg: "$rating" }
            }
          },
          {
            $project: {
              _id: 1,
              totalReviews: 1,
              averageRating: { $round: ["$averageRating", 2] }
            }
          },
          { $sort: { totalReviews: -1 } }
        ]),

        Feedback.aggregate([
          { $match: buildCreatedAtFilter(range.startDate, range.endDate) },
          { $group: { _id: "$status", total: { $sum: 1 } } },
          { $sort: { total: -1 } }
        ]),

        Feedback.aggregate([
          { $match: filter },
          {
            $group: {
              _id: {
                year: { $year: "$createdAt" },
                month: { $month: "$createdAt" }
              },
              totalReviews: { $sum: 1 },
              averageRating: { $avg: "$rating" }
            }
          },
          {
            $project: {
              _id: 0,
              year: "$_id.year",
              month: "$_id.month",
              totalReviews: 1,
              averageRating: { $round: ["$averageRating", 2] }
            }
          },
          { $sort: { year: 1, month: 1 } }
        ])
      ]);

    return res.status(200).json({
      success: true,
      message: "Feedback report fetched successfully.",
      summary: {
        totalReviews: summary[0]?.totalReviews || 0,
        averageRating: summary[0]
          ? Number(summary[0].averageRating.toFixed(2))
          : 0
      },
      categoryReport,
      statusReport,
      monthlyReport
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboard,
  getRevenueReport,
  getReservationReport,
  getOccupancyReport,
  getOperationsReport,
  getStaffPerformanceReport,
  getFeedbackReport
};