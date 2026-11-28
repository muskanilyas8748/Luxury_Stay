const MaintenanceRequest = require("../models/MaintenanceRequest");
const Room = require("../models/Room");
const User = require("../models/User");
const generateCode = require("../utils/generateCode");
const {
  notifyUser,
  notifyAudience,
  notifyCritical
} = require("../utils/notify");
const { createCleaningTask } = require("../utils/housekeepingAuto");
const { triageMaintenance, pickBestTechnician } = require("../utils/maintenanceAI");
const { hasPermission } = require("../utils/permissions");

const WORK_ROLES = ["admin", "manager"];

const notifyStatusChange = (request, actorId, title, message) =>
  notifyAudience(
    {
      userIds: [request.reportedBy, request.assignedTo],
      roles: ["receptionist", "housekeeping", "manager", "admin"],
      exclude: actorId
    },
    {
      title,
      message,
      type: "maintenance",
      relatedId: request._id,
      relatedModel: "MaintenanceRequest"
    }
  );

const isAssignedToUser = (request, user) =>
  WORK_ROLES.includes(user.role) ||
  (request.assignedTo && String(request.assignedTo) === String(user.id));

const createRequest = async (req, res, next) => {
  try {
    const {
      room,
      title,
      description,
      category,
      priority,
      estimatedCost,
      notes,
      autoTriage,
      autoAssign
    } = req.body;

    if (!title || !description) {
      return res.status(400).json({
        success: false,
        message: "Title and description are required."
      });
    }

    if (
      typeof title !== "string" ||
      title.trim().length < 2 ||
      title.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Title must contain 2 to 100 characters."
      });
    }

    if (
      typeof description !== "string" ||
      !description.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid description."
      });
    }

    if (room) {
      const existingRoom = await Room.findById(room);

      if (!existingRoom) {
        return res.status(404).json({
          success: false,
          message: "Room not found."
        });
      }
    }

    const allowedCategories = [
      "electrical",
      "plumbing",
      "air_conditioning",
      "furniture",
      "appliance",
      "internet",
      "other"
    ];

    let selectedCategory = category || "other";

    if (!allowedCategories.includes(selectedCategory)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance category."
      });
    }

    const allowedPriorities = [
      "low",
      "medium",
      "high",
      "urgent"
    ];

    let selectedPriority = priority || "medium";

    if (!allowedPriorities.includes(selectedPriority)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance priority."
      });
    }

    // Smart triage: the AI (or the safety rules) sets category and priority.
    let aiTriage = null;

    if (autoTriage === true) {
      aiTriage = await triageMaintenance({ description: description.trim() });
      if (!category) selectedCategory = aiTriage.category;
      if (!priority) selectedPriority = aiTriage.priority;
      if (aiTriage.safetyRisk) selectedPriority = "urgent";
    }

    const cost = estimatedCost === undefined
      ? 0
      : Number(estimatedCost);

    if (!Number.isFinite(cost) || cost < 0) {
      return res.status(400).json({
        success: false,
        message: "Estimated cost must be a valid non-negative amount."
      });
    }

    const request = await MaintenanceRequest.create({
      requestNumber: generateCode("MAINT"),
      room: room || null,
      title: title.trim(),
      description: description.trim(),
      category: selectedCategory,
      priority: selectedPriority,
      status: "pending",
      reportedBy: req.user.id,
      reportedByRole: req.user.role,
      reportedAt: new Date(),
      estimatedCost: cost || (aiTriage ? aiTriage.estimatedCost : 0),
      actualCost: 0,
      notes: notes || "",
      ai: aiTriage
        ? {
            triaged: true,
            source: aiTriage.source,
            safetyRisk: aiTriage.safetyRisk,
            estimatedHours: aiTriage.estimatedHours,
            skills: aiTriage.skills,
            reasoning: aiTriage.reasoning,
            confidence: aiTriage.confidence
          }
        : null
    });

    // Smart dispatch: give the job to the least busy technician.
    if (autoAssign === true && hasPermission(req.user, "maintenance.assign")) {
      const best = await pickBestTechnician();

      if (best) {
        request.assignedTo = best.tech._id;
        request.status = "assigned";
        if (request.ai) request.ai.autoAssigned = true;
        await request.save();

        await notifyUser(best.tech._id, {
          title: "Maintenance request assigned",
          message: `${request.requestNumber}: ${request.title} (${request.priority} priority) was assigned to you by smart dispatch.`,
          type: "maintenance",
          relatedId: request._id,
          relatedModel: "MaintenanceRequest"
        });
      }
    }

    let roomLabel = "";
    if (room) {
      const reportedRoom = await Room.findById(room).select("roomNumber");
      roomLabel = reportedRoom ? ` (room ${reportedRoom.roomNumber})` : "";
    }

    await notifyAudience(
      {
        roles: ["manager", "admin", "maintenance", "receptionist"],
        exclude: req.user.id
      },
      {
        title: `New ${selectedPriority} maintenance request`,
        message: `${request.requestNumber}: ${request.title}${roomLabel}`,
        type: "maintenance",
        relatedId: request._id,
        relatedModel: "MaintenanceRequest"
      }
    );

    if (selectedPriority === "urgent") {
      await notifyCritical(
        {
          title: "Urgent maintenance issue",
          message: `${request.requestNumber}: ${request.title}${roomLabel} needs immediate attention.`,
          relatedId: request._id,
          relatedModel: "MaintenanceRequest"
        },
        req.user.id
      );
    }

    const savedRequest = await MaintenanceRequest.findById(
      request._id
    )
      .populate("room", "roomNumber floor")
      .populate("reportedBy", "name email")
      .populate("assignedTo", "name email");

    return res.status(201).json({
      success: true,
      message: "Maintenance request created successfully.",
      request: savedRequest
    });

  } catch (error) {
    next(error);
  }
};

const getRequests = async (req, res, next) => {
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

    if (req.user.role === "housekeeping") {
      filter.reportedBy = req.user.id;
    }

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
          message: "Invalid maintenance status."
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
          message: "Invalid maintenance priority."
        });
      }

      filter.priority = req.query.priority;
    }

    const allowedCategories = [
      "electrical",
      "plumbing",
      "air_conditioning",
      "furniture",
      "appliance",
      "internet",
      "other"
    ];

    if (req.query.category) {
      if (!allowedCategories.includes(req.query.category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid maintenance category."
        });
      }

      filter.category = req.query.category;
    }

    if (req.query.room) {
      filter.room = req.query.room;
    }

    if (req.query.assignedTo) {
      filter.assignedTo = req.query.assignedTo;
    }

    if (req.query.search) {
      const escapedSearch = req.query.search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.requestNumber = {
        $regex: escapedSearch,
        $options: "i"
      };
    }

    const [requests, totalRequests] = await Promise.all([
      MaintenanceRequest.find(filter)
        .populate("room", "roomNumber floor")
        .populate("reportedBy", "name email")
        .populate("assignedTo", "name email")
        .sort({ reportedAt: -1 })
        .skip(skip)
        .limit(limit),

      MaintenanceRequest.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Maintenance requests fetched successfully.",
      totalRequests,
      currentPage: page,
      totalPages: Math.ceil(totalRequests / limit),
      requests
    });

  } catch (error) {
    next(error);
  }
};

const getRequestById = async (req, res, next) => {
  try {
    const request = await MaintenanceRequest.findById(
      req.params.id
    )
      .populate("room", "roomNumber floor status")
      .populate("reportedBy", "name email")
      .populate("assignedTo", "name email");

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Maintenance request not found."
      });
    }

    if (
      req.user.role === "housekeeping" &&
      String(request.reportedBy?._id || request.reportedBy) !== String(req.user.id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to view this request."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Maintenance request details fetched successfully.",
      request
    });

  } catch (error) {
    next(error);
  }
};

const assignRequest = async (req, res, next) => {
  try {
    const { assignedTo } = req.body;

    if (!assignedTo) {
      return res.status(400).json({
        success: false,
        message: "Staff ID is required."
      });
    }

    const request = await MaintenanceRequest.findById(
      req.params.id
    );

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Maintenance request not found."
      });
    }

    if (["completed", "cancelled"].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: "Completed or cancelled requests cannot be reassigned."
      });
    }

    const staff = await User.findById(assignedTo);

    if (
      !staff ||
      !staff.isActive ||
      !["maintenance", "admin", "manager"].includes(staff.role)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select an active maintenance staff member, admin or manager."
      });
    }

    request.assignedTo = staff._id;

    if (request.status === "pending") {
      request.status = "assigned";
    }

    await request.save();

    await notifyUser(staff._id, {
      title: "Maintenance request assigned",
      message: `${request.requestNumber}: ${request.title} (${request.priority} priority) has been assigned to you.`,
      type: "maintenance",
      relatedId: request._id,
      relatedModel: "MaintenanceRequest"
    });

    const savedRequest = await MaintenanceRequest.findById(
      request._id
    )
      .populate("room", "roomNumber")
      .populate("assignedTo", "name email");

    return res.status(200).json({
      success: true,
      message: "Maintenance staff assigned successfully.",
      request: savedRequest
    });

  } catch (error) {
    next(error);
  }
};

const acceptRequest = async (req, res, next) => {
  try {
    const request = await MaintenanceRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Maintenance request not found."
      });
    }

    if (request.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending maintenance requests can be accepted."
      });
    }

    request.assignedTo = req.user.id;
    request.status = "assigned";
    request.acceptedAt = new Date();

    await request.save();

    await notifyStatusChange(
      request,
      req.user.id,
      "Maintenance request accepted",
      `${request.requestNumber}: ${request.title} was accepted by ${req.user.name}.`
    );

    return res.status(200).json({
      success: true,
      message: "Maintenance request accepted successfully.",
      request
    });
  } catch (error) {
    next(error);
  }
};

const startRequest = async (req, res, next) => {
  try {
    const request = await MaintenanceRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Maintenance request not found."
      });
    }

    if (!["pending", "assigned"].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: "This maintenance request cannot be started."
      });
    }

    if (!request.assignedTo) {
      if (req.user.role !== "maintenance") {
        return res.status(400).json({
          success: false,
          message: "Assign a maintenance staff member before starting work."
        });
      }

      request.assignedTo = req.user.id;
      request.acceptedAt = new Date();
    }

    if (!isAssignedToUser(request, req.user)) {
      return res.status(403).json({
        success: false,
        message: "This request is assigned to another staff member."
      });
    }

    request.status = "in_progress";
    request.startedAt = new Date();

    await request.save();

    if (request.room) {
      const room = await Room.findById(request.room);

      if (room && room.status !== "occupied") {
        room.status = "maintenance";
        await room.save();
      }
    }

    await notifyStatusChange(
      request,
      req.user.id,
      "Maintenance work started",
      `${request.requestNumber}: ${request.title} is now in progress.`
    );

    return res.status(200).json({
      success: true,
      message: "Maintenance work started successfully.",
      request
    });
  } catch (error) {
    next(error);
  }
};

const completeRequest = async (req, res, next) => {
  try {
    const request = await MaintenanceRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Maintenance request not found."
      });
    }

    if (request.status !== "in_progress") {
      return res.status(400).json({
        success: false,
        message: "Only in-progress maintenance requests can be completed."
      });
    }

    if (!isAssignedToUser(request, req.user)) {
      return res.status(403).json({
        success: false,
        message: "This request is assigned to another staff member."
      });
    }

    const resolutionNotes = String(
      req.body.resolutionNotes !== undefined
        ? req.body.resolutionNotes
        : req.body.notes || ""
    ).trim();

    if (resolutionNotes.length < 3 || resolutionNotes.length > 1000) {
      return res.status(400).json({
        success: false,
        message:
          "Resolution notes (what was wrong and what was fixed) are required, 3 to 1000 characters."
      });
    }

    const actualCost =
      req.body.actualCost !== undefined
        ? Number(req.body.actualCost)
        : request.estimatedCost;

    if (!Number.isFinite(actualCost) || actualCost < 0) {
      return res.status(400).json({
        success: false,
        message: "Actual cost must be a valid non-negative amount."
      });
    }

    // Document: after repair the room becomes "Available" or "Cleaning".
    // Default is "cleaning" (a cleaning task is created). Send
    // roomStatusAfter: "available" when no cleaning is needed.
    const roomStatusAfter = String(
      req.body.roomStatusAfter || "cleaning"
    )
      .trim()
      .toLowerCase();

    if (!["cleaning", "available"].includes(roomStatusAfter)) {
      return res.status(400).json({
        success: false,
        message: "roomStatusAfter must be either cleaning or available."
      });
    }

    request.actualCost = actualCost;
    request.resolutionNotes = resolutionNotes;
    request.status = "completed";
    request.completedAt = new Date();

    await request.save();

    let finalRoomStatus = null;

    if (request.room) {
      const room = await Room.findById(request.room);

      if (room && room.status === "maintenance") {
        room.status = roomStatusAfter;
        await room.save();
        finalRoomStatus = roomStatusAfter;

        if (roomStatusAfter === "cleaning") {
          await createCleaningTask({
            room,
            createdBy: req.user.id,
            taskType: "maintenance_cleaning",
            priority: "high",
            description: `Cleaning after maintenance ${request.requestNumber}.`
          });
        }
      }
    }

    await notifyStatusChange(
      request,
      req.user.id,
      "Maintenance request resolved",
      `${request.requestNumber}: ${request.title} has been resolved.`
    );

    const savedRequest = await MaintenanceRequest.findById(request._id)
      .populate("room", "roomNumber status")
      .populate("assignedTo", "name email");

    return res.status(200).json({
      success: true,
      message:
        finalRoomStatus === "available"
          ? "Maintenance request resolved successfully. Room is now available."
          : "Maintenance request resolved successfully. Room has been marked for cleaning.",
      request: savedRequest
    });
  } catch (error) {
    next(error);
  }
};

const cancelRequest = async (req, res, next) => {
  try {
    const request = await MaintenanceRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Maintenance request not found."
      });
    }

    if (["completed", "cancelled"].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: "This request is already completed or cancelled."
      });
    }

    request.status = "cancelled";

    await request.save();

    if (
      request.assignedTo &&
      String(request.assignedTo) !== String(req.user.id)
    ) {
      await notifyUser(request.assignedTo, {
        title: "Maintenance request cancelled",
        message: `${request.requestNumber}: ${request.title} has been cancelled.`,
        type: "maintenance",
        relatedId: request._id,
        relatedModel: "MaintenanceRequest"
      });
    }

    if (request.room) {
      const room = await Room.findById(request.room);

      if (room && room.status === "maintenance") {
        room.status = "cleaning";
        await room.save();

        await createCleaningTask({
          room,
          createdBy: req.user.id,
          taskType: "maintenance_cleaning",
          description: `Cleaning after cancelled maintenance ${request.requestNumber}.`
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Maintenance request cancelled successfully.",
      request
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createRequest,
  getRequests,
  getRequestById,
  assignRequest,
  acceptRequest,
  startRequest,
  completeRequest,
  cancelRequest
};