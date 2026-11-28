const mongoose = require("mongoose");

const ServiceRequest = require("../models/ServiceRequest");
const Guest = require("../models/Guest");
const Room = require("../models/Room");
const Stay = require("../models/Stay");
const User = require("../models/User");
const Service = require("../models/Service");
const generateCode = require("../utils/generateCode");

const createServiceRequest = async (req, res, next) => {
  try {
    const {
      guest,
      room,
      stay,
      serviceType,
      description,
      quantity,
      price,
      priority,
      notes
    } = req.body || {};

    if (!guest || !serviceType) {
      return res.status(400).json({
        success: false,
        message: "Guest and service type are required."
      });
    }

    const existingGuest = await Guest.findById(guest);

    if (!existingGuest) {
      return res.status(404).json({
        success: false,
        message: "Guest not found."
      });
    }

    const allowedServiceTypes = [
      "room_service",
      "food_order",
      "laundry",
      "airport_pickup",
      "wake_up_call",
      "spa",
      "extra_bed",
      "other"
    ];

    if (!allowedServiceTypes.includes(serviceType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service type."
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

    if (stay) {
      const existingStay = await Stay.findById(stay);

      if (!existingStay) {
        return res.status(404).json({
          success: false,
          message: "Stay record not found."
        });
      }

      if (
        String(existingStay.guest) !== String(guest)
      ) {
        return res.status(400).json({
          success: false,
          message: "The selected stay does not belong to this guest."
        });
      }

      if (existingStay.status !== "checked_in") {
        return res.status(400).json({
          success: false,
          message: "Services can only be requested for an active stay."
        });
      }
    }

    const serviceQuantity =
      quantity === undefined ? 1 : Number(quantity);

    if (
      !Number.isInteger(serviceQuantity) ||
      serviceQuantity < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be at least 1."
      });
    }

    // If staff did not type a price, use the catalogue price per unit.
    let servicePrice;

    if (price === undefined || price === null || price === "") {
      const catalogEntry = await Service.findOne({ serviceType });
      servicePrice = catalogEntry ? catalogEntry.price || 0 : 0;
    } else {
      servicePrice = Number(price);
    }

    if (
      !Number.isFinite(servicePrice) ||
      servicePrice < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Price must be a valid non-negative amount."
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
        message: "Invalid service priority."
      });
    }

    const totalAmount = serviceQuantity * servicePrice;

    const serviceRequest = await ServiceRequest.create({
      requestNumber: generateCode("SRV"),
      guest: existingGuest._id,
      room: room || null,
      stay: stay || null,
      serviceType,
      description: description || "",
      quantity: serviceQuantity,
      price: servicePrice,
      totalAmount,
      priority: selectedPriority,
      status: "pending",
      requestedAt: new Date(),
      notes: notes || ""
    });

    const savedRequest = await ServiceRequest.findById(
      serviceRequest._id
    )
      .populate("guest", "name email phone")
      .populate("room", "roomNumber")
      .populate("stay", "actualCheckIn status");

    return res.status(201).json({
      success: true,
      message: "Service request created successfully.",
      serviceRequest: savedRequest
    });

  } catch (error) {
    next(error);
  }
};

const getServiceRequests = async (req, res, next) => {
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
      "accepted",
      "in_progress",
      "completed",
      "cancelled"
    ];

    if (req.query.status) {
      if (!allowedStatuses.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid service request status."
        });
      }

      filter.status = req.query.status;
    }

    const allowedServiceTypes = [
      "room_service",
      "food_order",
      "laundry",
      "airport_pickup",
      "wake_up_call",
      "spa",
      "extra_bed",
      "other"
    ];

    if (req.query.serviceType) {
      if (!allowedServiceTypes.includes(req.query.serviceType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid service type."
        });
      }

      filter.serviceType = req.query.serviceType;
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
          message: "Invalid service priority."
        });
      }

      filter.priority = req.query.priority;
    }

    if (req.query.guest) {
      filter.guest = req.query.guest;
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
      ServiceRequest.find(filter)
        .populate("guest", "name email phone")
        .populate("room", "roomNumber")
        .populate("stay", "status actualCheckIn")
        .populate("assignedTo", "name email")
        .sort({ requestedAt: -1 })
        .skip(skip)
        .limit(limit),

      ServiceRequest.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Service requests fetched successfully.",
      totalRequests,
      currentPage: page,
      totalPages: Math.ceil(totalRequests / limit),
      requests
    });

  } catch (error) {
    next(error);
  }
};

const getServiceRequestById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service request ID."
      });
    }

    const serviceRequest = await ServiceRequest.findById(
      req.params.id
    )
      .populate("guest", "name email phone address")
      .populate("room", "roomNumber floor")
      .populate("stay", "actualCheckIn actualCheckOut status")
      .populate("assignedTo", "name email");

    if (!serviceRequest) {
      return res.status(404).json({
        success: false,
        message: "Service request not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Service request details fetched successfully.",
      serviceRequest
    });

  } catch (error) {
    next(error);
  }
};

const assignServiceRequest = async (req, res, next) => {
  try {
    const { assignedTo } = req.body || {};

    if (!assignedTo) {
      return res.status(400).json({
        success: false,
        message: "Staff ID is required."
      });
    }

    if (
      !mongoose.isValidObjectId(req.params.id) ||
      !mongoose.isValidObjectId(assignedTo)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid service request ID or staff ID."
      });
    }

    const serviceRequest = await ServiceRequest.findById(
      req.params.id
    );

    if (!serviceRequest) {
      return res.status(404).json({
        success: false,
        message: "Service request not found."
      });
    }

    if (
      ["completed", "cancelled"].includes(serviceRequest.status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Completed or cancelled requests cannot be reassigned."
      });
    }

    const staff = await User.findById(assignedTo);

    if (
      !staff ||
      !staff.isActive ||
      ![
        "admin",
        "manager",
        "receptionist",
        "housekeeping"
      ].includes(staff.role)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select an active authorized staff member."
      });
    }

    serviceRequest.assignedTo = staff._id;

    if (serviceRequest.status === "pending") {
      serviceRequest.status = "accepted";
    }

    await serviceRequest.save();

    const savedRequest = await ServiceRequest.findById(
      serviceRequest._id
    )
      .populate("guest", "name")
      .populate("assignedTo", "name email");

    return res.status(200).json({
      success: true,
      message: "Service request assigned successfully.",
      serviceRequest: savedRequest
    });

  } catch (error) {
    next(error);
  }
};

const startServiceRequest = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service request ID."
      });
    }

    const serviceRequest = await ServiceRequest.findById(
      req.params.id
    );

    if (!serviceRequest) {
      return res.status(404).json({
        success: false,
        message: "Service request not found."
      });
    }

    if (serviceRequest.status !== "accepted") {
      return res.status(400).json({
        success: false,
        message: "Only accepted service requests can be started."
      });
    }

    if (!serviceRequest.assignedTo) {
      return res.status(400).json({
        success: false,
        message: "Assign a staff member before starting the service."
      });
    }

    serviceRequest.status = "in_progress";

    await serviceRequest.save();

    return res.status(200).json({
      success: true,
      message: "Service request started successfully.",
      serviceRequest
    });

  } catch (error) {
    next(error);
  }
};

const completeServiceRequest = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service request ID."
      });
    }

    const { notes } = req.body || {};

    const serviceRequest = await ServiceRequest.findById(
      req.params.id
    );

    if (!serviceRequest) {
      return res.status(404).json({
        success: false,
        message: "Service request not found."
      });
    }

    if (serviceRequest.status !== "in_progress") {
      return res.status(400).json({
        success: false,
        message: "Only in-progress requests can be completed."
      });
    }

    if (notes !== undefined && typeof notes !== "string") {
      return res.status(400).json({
        success: false,
        message: "Notes must be a valid string."
      });
    }

    serviceRequest.status = "completed";
    serviceRequest.completedAt = new Date();

    if (notes !== undefined) {
      serviceRequest.notes = notes.trim();
    }

    await serviceRequest.save();

    const savedRequest = await ServiceRequest.findById(
      serviceRequest._id
    )
      .populate("guest", "name email phone")
      .populate("room", "roomNumber")
      .populate("stay", "status actualCheckIn")
      .populate("assignedTo", "name email");

    return res.status(200).json({
      success: true,
      message: "Service request completed successfully.",
      serviceRequest: savedRequest
    });

  } catch (error) {
    next(error);
  }
};

const cancelServiceRequest = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service request ID."
      });
    }

    const serviceRequest = await ServiceRequest.findById(
      req.params.id
    );

    if (!serviceRequest) {
      return res.status(404).json({
        success: false,
        message: "Service request not found."
      });
    }

    if (
      ["completed", "cancelled"].includes(serviceRequest.status)
    ) {
      return res.status(400).json({
        success: false,
        message: "This service request is already completed or cancelled."
      });
    }

    serviceRequest.status = "cancelled";

    await serviceRequest.save();

    return res.status(200).json({
      success: true,
      message: "Service request cancelled successfully.",
      serviceRequest
    });

  } catch (error) {
    next(error);
  }
};

module.exports = {
  createServiceRequest,
  getServiceRequests,
  getServiceRequestById,
  assignServiceRequest,
  startServiceRequest,
  completeServiceRequest,
  cancelServiceRequest
};