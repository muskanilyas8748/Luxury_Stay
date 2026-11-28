const mongoose = require("mongoose");
const User = require("../models/User");

const {
  PERMISSIONS,
  ROLE_PERMISSIONS,
  isValidPermission,
  getEffectivePermissions
} = require("../utils/permissions");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const describeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive
});

const buildPermissionResponse = (user) => ({
  user: describeUser(user),
  rolePermissions: ROLE_PERMISSIONS[user.role] || [],
  extraPermissions: user.permissions || [],
  effectivePermissions: getEffectivePermissions(user)
});

const getPermissionCatalog = async (req, res, next) => {
  try {
    const permissions = Object.entries(PERMISSIONS).map(
      ([key, description]) => ({ key, description })
    );

    return res.status(200).json({
      success: true,
      message: "Permissions fetched successfully.",
      permissions,
      rolePermissions: ROLE_PERMISSIONS
    });
  } catch (error) {
    next(error);
  }
};

const getUserPermissions = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "User permissions fetched successfully.",
      ...buildPermissionResponse(user)
    });
  } catch (error) {
    next(error);
  }
};

const updateUserPermissions = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    const { permissions } = req.body || {};

    if (!Array.isArray(permissions)) {
      return res.status(400).json({
        success: false,
        message: "permissions must be an array."
      });
    }

    const invalid = permissions.filter(
      (permission) =>
        typeof permission !== "string" || !isValidPermission(permission)
    );

    if (invalid.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid permission(s) provided.",
        invalidPermissions: invalid.map(String)
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    if (user.role === "admin") {
      return res.status(400).json({
        success: false,
        message: "Admin accounts already have every permission."
      });
    }

    if (user.role === "guest") {
      return res.status(400).json({
        success: false,
        message: "Permissions can only be given to staff accounts."
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      user._id,
      { permissions: [...new Set(permissions)] },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      message: "User permissions updated successfully.",
      ...buildPermissionResponse(updatedUser)
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPermissionCatalog,
  getUserPermissions,
  updateUserPermissions
};