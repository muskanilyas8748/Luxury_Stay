const mongoose = require("mongoose");

const Shift = require("../models/Shift");
const User = require("../models/User");
const { notifyUser } = require("../utils/notify");
const {
  isValidDateString,
  addDays,
  daysBetween,
  resolveShift,
  shiftHours
} = require("../utils/shiftRules");

const MAX_RANGE_DAYS = 62;
const MAX_BULK_CELLS = 500;
const SCHEDULABLE_ROLES = ["manager", "receptionist", "housekeeping", "maintenance"];

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

// Admin can schedule every staff role; a manager only the floor team.
const rolesFor = (actor) =>
  actor.role === "admin"
    ? SCHEDULABLE_ROLES
    : SCHEDULABLE_ROLES.filter((role) => role !== "manager");

const readRange = (query) => {
  const { from, to } = query;

  if (!isValidDateString(from) || !isValidDateString(to)) {
    return { error: "Please provide valid from and to dates (YYYY-MM-DD)." };
  }

  const span = daysBetween(from, to);

  if (span < 0) return { error: "The end date must be after the start date." };
  if (span > MAX_RANGE_DAYS) {
    return { error: `Please choose a range of at most ${MAX_RANGE_DAYS} days.` };
  }

  return { from, to };
};

const decorate = (shift) => ({
  ...shift,
  hours: shift.type === "off" ? 0 : shiftHours(shift.startTime, shift.endTime)
});

// GET /api/v1/shifts/staff - people who can be scheduled
const getSchedulableStaff = async (req, res, next) => {
  try {
    const staff = await User.find({
      role: { $in: rolesFor(req.user) },
      isActive: true,
      isDeleted: { $ne: true }
    })
      .select("name email role profileImage")
      .sort({ role: 1, name: 1 })
      .lean();

    return res.status(200).json({ success: true, staff });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/shifts?from=&to=&staff=
const getShifts = async (req, res, next) => {
  try {
    const range = readRange(req.query);
    if (range.error) return fail(res, 400, range.error);

    const filter = { date: { $gte: range.from, $lte: range.to } };

    if (req.query.staff) {
      if (!isValidId(req.query.staff)) return fail(res, 400, "Invalid staff member.");
      filter.staff = req.query.staff;
    }

    const shifts = await Shift.find(filter)
      .populate("staff", "name role")
      .sort({ date: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      shifts: shifts.map(decorate)
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/shifts/my?from=&to=   (any staff member, own shifts only)
const getMyShifts = async (req, res, next) => {
  try {
    const range = readRange(req.query);
    if (range.error) return fail(res, 400, range.error);

    const shifts = await Shift.find({
      staff: req.user.id,
      date: { $gte: range.from, $lte: range.to }
    })
      .sort({ date: 1 })
      .lean();

    const decorated = shifts.map(decorate);

    return res.status(200).json({
      success: true,
      shifts: decorated,
      totalHours: Math.round(decorated.reduce((sum, s) => sum + s.hours, 0) * 100) / 100,
      workingDays: decorated.filter((s) => s.type !== "off").length
    });
  } catch (error) {
    next(error);
  }
};

const validateTargets = async (actor, staffIds) => {
  if (!Array.isArray(staffIds) || staffIds.length === 0) {
    return { error: "Please choose at least one staff member." };
  }

  if (!staffIds.every(isValidId)) return { error: "Invalid staff member." };

  const users = await User.find({
    _id: { $in: staffIds },
    role: { $in: rolesFor(actor) },
    isActive: true,
    isDeleted: { $ne: true }
  }).select("_id name");

  if (users.length !== new Set(staffIds.map(String)).size) {
    return { error: "One or more staff members cannot be scheduled by you." };
  }

  return { users };
};

// POST /api/v1/shifts   body: { staffIds[], dates[], type, startTime?, endTime?, note? }
const assignShifts = async (req, res, next) => {
  try {
    const { staffIds, dates, note } = req.body || {};

    if (!Array.isArray(dates) || dates.length === 0) {
      return fail(res, 400, "Please choose at least one date.");
    }

    const uniqueDates = [...new Set(dates)];

    if (!uniqueDates.every(isValidDateString)) {
      return fail(res, 400, "One or more dates are invalid.");
    }

    const shift = resolveShift(req.body || {});
    if (shift.error) return fail(res, 400, shift.error);

    const uniqueStaff = [...new Set((staffIds || []).map(String))];

    if (uniqueStaff.length * uniqueDates.length > MAX_BULK_CELLS) {
      return fail(res, 400, `You can set at most ${MAX_BULK_CELLS} shifts at once.`);
    }

    const targets = await validateTargets(req.user, uniqueStaff);
    if (targets.error) return fail(res, 400, targets.error);

    const cleanNote = String(note || "").trim().slice(0, 200);

    await Shift.bulkWrite(
      uniqueStaff.flatMap((staff) =>
        uniqueDates.map((date) => ({
          updateOne: {
            filter: { staff, date },
            update: {
              $set: {
                type: shift.type,
                startTime: shift.startTime,
                endTime: shift.endTime,
                note: cleanNote,
                createdBy: req.user.id
              }
            },
            upsert: true
          }
        }))
      )
    );

    const label = shift.type === "off" ? "a day off" : `a ${shift.type} shift`;

    await Promise.all(
      uniqueStaff.map((staffId) =>
        notifyUser(staffId, {
          title: "Your roster was updated",
          message:
            uniqueDates.length === 1
              ? `You have ${label} on ${uniqueDates[0]}.`
              : `${uniqueDates.length} days were updated to ${label}. Check My Shifts.`,
          type: "system"
        })
      )
    );

    return res.status(200).json({
      success: true,
      message: `${uniqueStaff.length * uniqueDates.length} shift(s) saved.`,
      count: uniqueStaff.length * uniqueDates.length
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/shifts/copy-week   body: { fromStart, toStart }  (both YYYY-MM-DD)
const copyWeek = async (req, res, next) => {
  try {
    const { fromStart, toStart } = req.body || {};

    if (!isValidDateString(fromStart) || !isValidDateString(toStart)) {
      return fail(res, 400, "Please provide valid week start dates.");
    }

    const offset = daysBetween(fromStart, toStart);
    if (offset === 0) return fail(res, 400, "Choose a different week to copy into.");

    const source = await Shift.find({
      date: { $gte: fromStart, $lte: addDays(fromStart, 6) }
    })
      .populate("staff", "role isActive")
      .lean();

    const allowed = new Set(rolesFor(req.user));
    const usable = source.filter(
      (s) => s.staff && s.staff.isActive && allowed.has(s.staff.role)
    );

    if (usable.length === 0) {
      return fail(res, 400, "There are no shifts in the source week to copy.");
    }

    await Shift.bulkWrite(
      usable.map((s) => ({
        updateOne: {
          filter: { staff: s.staff._id, date: addDays(s.date, offset) },
          update: {
            $set: {
              type: s.type,
              startTime: s.startTime,
              endTime: s.endTime,
              note: s.note,
              createdBy: req.user.id
            }
          },
          upsert: true
        }
      }))
    );

    return res.status(200).json({
      success: true,
      message: `${usable.length} shift(s) copied.`,
      count: usable.length
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/v1/shifts/:id
const deleteShift = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 404, "Shift not found.");

    const shift = await Shift.findById(req.params.id).populate("staff", "role");
    if (!shift) return fail(res, 404, "Shift not found.");

    if (shift.staff && !rolesFor(req.user).includes(shift.staff.role)) {
      return fail(res, 403, "You cannot change this person's roster.");
    }

    await shift.deleteOne();

    return res.status(200).json({ success: true, message: "Shift removed." });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSchedulableStaff,
  getShifts,
  getMyShifts,
  assignShifts,
  copyWeek,
  deleteShift
};
