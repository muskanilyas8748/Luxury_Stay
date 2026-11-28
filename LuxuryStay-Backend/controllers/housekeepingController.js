const HousekeepingTask = require("../models/HousekeepingTask");
const Room = require("../models/Room");
const User = require("../models/User");
const Stay = require("../models/Stay");
const generateCode = require("../utils/generateCode");
const { getLiveBookingMap, resolveLiveStatus } = require("../utils/roomLiveStatus");
const {
  notifyUser,
  notifyRoles,
  notifyAudience,
  notifyCritical
} = require("../utils/notify");

const MANAGE_ROLES = ["admin", "manager"];

const CLEANING_TASK_TYPES = [
  "room_cleaning",
  "deep_cleaning",
  "bed_sheet_change",
  "bathroom_cleaning",
  "maintenance_cleaning"
];

const canWorkOnTask = (task, user) =>
  MANAGE_ROLES.includes(user.role) ||
  (task.assignedTo && String(task.assignedTo) === String(user.id));

const createTask = async (req, res, next) => {
  try {
    const {
      room,
      assignedTo,
      taskType,
      description,
      priority,
      scheduledDate,
      notes
    } = req.body;

    if (!room) {
      return res.status(400).json({
        success: false,
        message: "Room ID is required."
      });
    }

    const existingRoom = await Room.findById(room);

    if (!existingRoom) {
      return res.status(404).json({
        success: false,
        message: "Room not found."
      });
    }

    if (!existingRoom.isActive) {
      return res.status(400).json({
        success: false,
        message: "Cannot create a task for an inactive room."
      });
    }

    if (assignedTo) {
      const staff = await User.findById(assignedTo);

      if (
        !staff ||
        !staff.isActive ||
        !["housekeeping", "admin", "manager"].includes(staff.role)
      ) {
        return res.status(400).json({
          success: false,
          message: "Please assign the task to an active housekeeping staff member, admin or manager."
        });
      }
    }

    const allowedTaskTypes = [
      "room_cleaning",
      "deep_cleaning",
      "bed_sheet_change",
      "bathroom_cleaning",
      "maintenance_cleaning",
      "other"
    ];

    const selectedTaskType = taskType || "room_cleaning";

    if (!allowedTaskTypes.includes(selectedTaskType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid housekeeping task type."
      });
    }

    const allowedPriorities = [
      "low",
      "medium",
      "high",
      "urgent"
    ];

    const selectedPriority = priority || "medium";

    if (!allowedPriorities.includes(selectedPriority)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task priority."
      });
    }

    const taskDate = scheduledDate
      ? new Date(scheduledDate)
      : new Date();

    if (Number.isNaN(taskDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid scheduled date."
      });
    }

    const task = await HousekeepingTask.create({
      taskNumber: generateCode("TASK"),
      room: existingRoom._id,
      assignedTo: assignedTo || null,
      taskType: selectedTaskType,
      description: description || "",
      priority: selectedPriority,
      status: assignedTo ? "assigned" : "pending",
      scheduledDate: taskDate,
      createdBy: req.user.id,
      notes: notes || ""
    });

    if (task.assignedTo) {
      await notifyUser(task.assignedTo, {
        title: "New housekeeping task",
        message: `Task ${task.taskNumber} (${task.priority} priority) for room ${existingRoom.roomNumber} has been assigned to you.`,
        type: "housekeeping",
        relatedId: task._id,
        relatedModel: "HousekeepingTask"
      });
    }

    if (!task.assignedTo) {
      await notifyRoles(["housekeeping"], {
        title: "New cleaning task",
        message: `Task ${task.taskNumber} (${task.priority} priority) for room ${existingRoom.roomNumber} is waiting to be picked up.`,
        type: "housekeeping",
        relatedId: task._id,
        relatedModel: "HousekeepingTask"
      });
    }

    if (task.priority === "urgent") {
      await notifyCritical(
        {
          title: "Urgent housekeeping task",
          message: `Task ${task.taskNumber} for room ${existingRoom.roomNumber} is marked urgent.`,
          relatedId: task._id,
          relatedModel: "HousekeepingTask"
        },
        req.user.id
      );
    }

    const savedTask = await HousekeepingTask.findById(task._id)
      .populate("room", "roomNumber floor")
      .populate("assignedTo", "name email role")
      .populate("createdBy", "name");

    return res.status(201).json({
      success: true,
      message: "Housekeeping task created successfully.",
      task: savedTask
    });

  } catch (error) {
    next(error);
  }
};

const getTasks = async (req, res, next) => {
  try {
    const page = Math.max(
      1,
      parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit, 10) || 10)
    );

    const skip = (page - 1) * limit;

    const filter = {};

    const allowedStatuses = [
      "pending",
      "assigned",
      "in_progress",
      "completed",
      "cancelled"
    ];

    if (req.query.status) {
      if (!allowedStatuses.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid task status."
        });
      }

      filter.status = req.query.status;
    }

    const allowedPriorities = [
      "low",
      "medium",
      "high",
      "urgent"
    ];

    if (req.query.priority) {
      if (!allowedPriorities.includes(req.query.priority)) {
        return res.status(400).json({
          success: false,
          message: "Invalid task priority."
        });
      }

      filter.priority = req.query.priority;
    }

    if (req.query.room) {
      filter.room = req.query.room;
    }

    if (req.query.mine === "true") {
      filter.assignedTo = req.user.id;
    } else if (req.query.assignedTo) {
      filter.assignedTo = req.query.assignedTo;
    }

    if (req.query.taskType) {
      filter.taskType = req.query.taskType;
    }

    if (req.query.search) {
      const escapedSearch = req.query.search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.taskNumber = {
        $regex: escapedSearch,
        $options: "i"
      };
    }

    const [tasks, totalTasks] = await Promise.all([
      HousekeepingTask.find(filter)
        .populate("room", "roomNumber floor")
        .populate("assignedTo", "name email")
        .populate("createdBy", "name")
        .sort({ scheduledDate: -1 })
        .skip(skip)
        .limit(limit),

      HousekeepingTask.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Housekeeping tasks fetched successfully.",
      totalTasks,
      currentPage: page,
      totalPages: Math.ceil(totalTasks / limit),
      tasks
    });

  } catch (error) {
    next(error);
  }
};

const getRoomBoard = async (req, res, next) => {
  try {
    const filter = { isActive: true };

    if (req.query.floor !== undefined) {
      const floor = Number(req.query.floor);

      if (!Number.isFinite(floor)) {
        return res.status(400).json({
          success: false,
          message: "Floor must be a number."
        });
      }

      filter.floor = floor;
    }

    const [rooms, openTasks] = await Promise.all([
      Room.find(filter)
        .select("roomNumber floor status roomType")
        .populate("roomType", "name")
        .sort({ floor: 1, roomNumber: 1 })
        .lean(),

      HousekeepingTask.find({
        status: { $in: ["pending", "assigned", "in_progress"] }
      })
        .select("room taskNumber status priority assignedTo")
        .populate("assignedTo", "name")
        .lean()
    ]);

    const tasksByRoom = new Map();

    openTasks.forEach((task) => {
      const key = String(task.room);

      if (!tasksByRoom.has(key)) tasksByRoom.set(key, []);

      tasksByRoom.get(key).push(task);
    });

    const summary = {
      available: 0,
      occupied: 0,
      reserved: 0,
      cleaning: 0,
      maintenance: 0,
      inactive: 0
    };

    const liveMap = await getLiveBookingMap(rooms.map((room) => room._id));

    const board = rooms.map((room) => {
      const liveStatus = resolveLiveStatus(room, liveMap);

      if (summary[liveStatus] !== undefined) summary[liveStatus] += 1;

      return {
        ...room,
        liveStatus,
        openTasks: tasksByRoom.get(String(room._id)) || []
      };
    });

    return res.status(200).json({
      success: true,
      message: "Room status board fetched successfully.",
      totalRooms: board.length,
      summary,
      rooms: board
    });
  } catch (error) {
    next(error);
  }
};

const getTaskById = async (req, res, next) => {
  try {
    const task = await HousekeepingTask.findById(req.params.id)
      .populate("room", "roomNumber floor status")
      .populate("assignedTo", "name email role")
      .populate("createdBy", "name email");

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Housekeeping task not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Task details fetched successfully.",
      task
    });

  } catch (error) {
    next(error);
  }
};

const assignTask = async (req, res, next) => {
  try {
    const { assignedTo } = req.body;

    if (!assignedTo) {
      return res.status(400).json({
        success: false,
        message: "Staff ID is required."
      });
    }

    const task = await HousekeepingTask.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Housekeeping task not found."
      });
    }

    if (["completed", "cancelled"].includes(task.status)) {
      return res.status(400).json({
        success: false,
        message: "Completed or cancelled tasks cannot be reassigned."
      });
    }

    const staff = await User.findById(assignedTo);

    if (
      !staff ||
      !staff.isActive ||
      !["housekeeping", "admin", "manager"].includes(staff.role)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or inactive housekeeping staff member."
      });
    }

    task.assignedTo = staff._id;

    if (task.status === "pending") {
      task.status = "assigned";
    }

    await task.save();

    await notifyUser(staff._id, {
      title: "Housekeeping task assigned",
      message: `Task ${task.taskNumber} (${task.priority} priority) has been assigned to you.`,
      type: "housekeeping",
      relatedId: task._id,
      relatedModel: "HousekeepingTask"
    });

    const savedTask = await HousekeepingTask.findById(task._id)
      .populate("room", "roomNumber")
      .populate("assignedTo", "name email");

    return res.status(200).json({
      success: true,
      message: "Task assigned successfully.",
      task: savedTask
    });

  } catch (error) {
    next(error);
  }
};

const startTask = async (req, res, next) => {
  try {
    const task = await HousekeepingTask.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Housekeeping task not found."
      });
    }

    if (!["pending", "assigned"].includes(task.status)) {
      return res.status(400).json({
        success: false,
        message: "This task cannot be started."
      });
    }

    if (!task.assignedTo) {
      if (req.user.role !== "housekeeping") {
        return res.status(400).json({
          success: false,
          message: "Please assign this task to a staff member first."
        });
      }

      task.assignedTo = req.user.id;
    }

    if (!canWorkOnTask(task, req.user)) {
      return res.status(403).json({
        success: false,
        message: "This task is assigned to another staff member."
      });
    }

    task.status = "in_progress";
    task.startedAt = new Date();

    await task.save();

    return res.status(200).json({
      success: true,
      message: "Housekeeping task started successfully.",
      task
    });

  } catch (error) {
    next(error);
  }
};

const completeTask = async (req, res, next) => {
  try {
    const task = await HousekeepingTask.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Housekeeping task not found."
      });
    }

    if (task.status !== "in_progress") {
      return res.status(400).json({
        success: false,
        message: "Only in-progress tasks can be completed."
      });
    }

    if (!canWorkOnTask(task, req.user)) {
      return res.status(403).json({
        success: false,
        message: "This task is assigned to another staff member."
      });
    }

    task.status = "completed";
    task.completedAt = new Date();

    if (req.body.notes !== undefined) {
      task.notes = req.body.notes;
    }

    await task.save();

    const activeStay = await Stay.findOne({
      room: task.room,
      status: "checked_in"
    });

    if (
      CLEANING_TASK_TYPES.includes(task.taskType) &&
      !activeStay
    ) {
      const room = await Room.findById(task.room);

      if (room && room.isActive && room.status === "cleaning") {
        room.status = "available";
        await room.save();
      }
    }

    const completedRoom = await Room.findById(task.room).select("roomNumber");

    await notifyAudience(
      {
        userIds: [task.createdBy],
        roles: ["manager", "admin", "receptionist"],
        exclude: req.user.id
      },
      {
        title: "Housekeeping task completed",
        message: `Task ${task.taskNumber} for room ${completedRoom ? completedRoom.roomNumber : "-"} has been completed.`,
        type: "housekeeping",
        relatedId: task._id,
        relatedModel: "HousekeepingTask"
      }
    );

    const savedTask = await HousekeepingTask.findById(task._id)
      .populate("room", "roomNumber floor status")
      .populate("assignedTo", "name email");

    return res.status(200).json({
      success: true,
      message: "Housekeeping task completed successfully.",
      task: savedTask
    });

  } catch (error) {
    next(error);
  }
};

const cancelTask = async (req, res, next) => {
  try {
    const task = await HousekeepingTask.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Housekeeping task not found."
      });
    }

    if (["completed", "cancelled"].includes(task.status)) {
      return res.status(400).json({
        success: false,
        message: "This task is already completed or cancelled."
      });
    }

    task.status = "cancelled";

    await task.save();

    if (task.assignedTo && String(task.assignedTo) !== String(req.user.id)) {
      await notifyUser(task.assignedTo, {
        title: "Housekeeping task cancelled",
        message: `Task ${task.taskNumber} has been cancelled.`,
        type: "housekeeping",
        relatedId: task._id,
        relatedModel: "HousekeepingTask"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Housekeeping task cancelled successfully.",
      task
    });

  } catch (error) {
    next(error);
  }
};

module.exports = {
  createTask,
  getRoomBoard,
  getTasks,
  getTaskById,
  assignTask,
  startTask,
  completeTask,
  cancelTask
};