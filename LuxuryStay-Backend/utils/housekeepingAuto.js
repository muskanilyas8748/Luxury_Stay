const HousekeepingTask = require("../models/HousekeepingTask");
const generateCode = require("./generateCode");
const { notifyRoles } = require("./notify");

const OPEN_STATUSES = ["pending", "assigned", "in_progress"];

const createCleaningTask = async ({
  room,
  createdBy = null,
  taskType = "room_cleaning",
  priority = "medium",
  description = ""
}) => {
  const roomId = room._id || room;

  const existing = await HousekeepingTask.findOne({
    room: roomId,
    taskType,
    status: { $in: OPEN_STATUSES }
  });

  if (existing) return existing;

  const task = await HousekeepingTask.create({
    taskNumber: generateCode("TASK"),
    room: roomId,
    taskType,
    priority,
    description,
    status: "pending",
    scheduledDate: new Date(),
    createdBy
  });

  await notifyRoles(["housekeeping"], {
    title: "New cleaning task",
    message: `Task ${task.taskNumber}${
      room.roomNumber ? ` for room ${room.roomNumber}` : ""
    } is waiting to be picked up.`,
    type: "housekeeping",
    relatedId: task._id,
    relatedModel: "HousekeepingTask"
  });

  return task;
};

module.exports = { createCleaningTask, OPEN_STATUSES };