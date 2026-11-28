const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const User = require("../models/User");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const TYPES = [
  "reservation",
  "payment",
  "housekeeping",
  "maintenance",
  "service",
  "feedback",
  "system",
  "other"
];

const ROLES = [
  "admin",
  "manager",
  "receptionist",
  "housekeeping",
  "maintenance",
  "guest"
];

const getNotifications = async (req, res, next) => {
  try {
    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit, 10) || 20)
    );
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const filter = { recipient: req.user.id };

    if (req.query.unread === "true") filter.isRead = false;
    if (TYPES.includes(req.query.type)) filter.type = req.query.type;
    if (req.query.priority === "critical") filter.priority = "critical";

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),

      Notification.countDocuments(filter),

      Notification.countDocuments({
        recipient: req.user.id,
        isRead: false
      })
    ]);

    return res.status(200).json({
      success: true,
      message: "Notifications fetched successfully.",
      total,
      unreadCount,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      notifications
    });
  } catch (error) {
    next(error);
  }
};

const markAllRead = async (req, res, next) => {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user.id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
      modified: result.modifiedCount ?? result.nModified ?? 0
    });
  } catch (error) {
    next(error);
  }
};

const markRead = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Notification not found."
      });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user.id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      notification
    });
  } catch (error) {
    next(error);
  }
};

const clearRead = async (req, res, next) => {
  try {
    const result = await Notification.deleteMany({
      recipient: req.user.id,
      isRead: true
    });

    return res.status(200).json({
      success: true,
      message: "Read notifications cleared.",
      deleted: result.deletedCount || 0
    });
  } catch (error) {
    next(error);
  }
};

const deleteNotification = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Notification not found."
      });
    }

    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipient: req.user.id
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification deleted."
    });
  } catch (error) {
    next(error);
  }
};

const broadcastNotification = async (req, res, next) => {
  try {
    const { title, message, roles, type } = req.body || {};

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Notification title is required."
      });
    }

    if (title.trim().length > 100) {
      return res.status(400).json({
        success: false,
        message: "Title cannot exceed 100 characters."
      });
    }

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Notification message is required."
      });
    }

    if (message.trim().length > 500) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 500 characters."
      });
    }

    if (type !== undefined && !TYPES.includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification type."
      });
    }

    let targetRoles = ROLES;

    if (roles !== undefined) {
      if (
        !Array.isArray(roles) ||
        roles.some((role) => !ROLES.includes(role))
      ) {
        return res.status(400).json({
          success: false,
          message: "Roles must be an array of valid user roles."
        });
      }

      if (roles.length > 0) {
        targetRoles = roles;
      }
    }

    const users = await User.find({
      role: { $in: targetRoles },
      isActive: true
    }).select("_id");

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No active users found for the selected roles."
      });
    }

    await Notification.insertMany(
      users.map((user) => ({
        recipient: user._id,
        title: title.trim(),
        message: message.trim(),
        type: type || "system"
      }))
    );

    return res.status(201).json({
      success: true,
      message: "Notification sent successfully.",
      recipients: users.length,
      roles: targetRoles
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getNotifications,
  markAllRead,
  markRead,
  clearRead,
  deleteNotification,
  broadcastNotification
};