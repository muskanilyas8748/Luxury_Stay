const bcrypt = require("bcryptjs");
const User = require("../models/User");
const fs = require("fs");
const path = require("path");

const allowedRoles = [
  "admin",
  "manager",
  "receptionist",
  "housekeeping",
  "maintenance",
  "guest"
];

const safeUser = (user) => {
  const data = user.toObject
    ? user.toObject()
    : { ...user };

  delete data.password;

  return data;
};

const deleteOldImage = async (imageUrl) => {
  if (!imageUrl || !imageUrl.startsWith("/uploads/users/")) {
    return;
  }

  const filename = path.basename(imageUrl);

  const imagePath = path.join(
    process.cwd(),
    "uploads",
    "users",
    filename
  );

  try {
    await fs.promises.unlink(imagePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Image deletion failed:", error.message);
    }
  }
};

const getMyProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id)
      .select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully.",
      user: safeUser(user)
    });

  } catch (error) {
    next(error);
  }
};

const updateMyProfile = async (req, res, next) => {
  try {
    const { name, phone } = req.body || {};

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Name must contain 2 to 100 characters."
      });
    }

    if (
      phone !== undefined &&
      phone !== null &&
      (typeof phone !== "string" || phone.trim().length > 30)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid phone number."
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    user.name = name.trim();
    if (typeof phone === "string") user.phone = phone.trim();

    await user.save();

    if (user.role === "guest") {
      const Guest = require("../models/Guest");
      const guest = await Guest.findOne({ email: user.email });

      if (guest) {
        guest.name = user.name;
        if (user.phone) guest.phone = user.phone;
        await guest.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: safeUser(user)
    });

  } catch (error) {
    next(error);
  }
};

const changeMyPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current and new password are required."
      });
    }

    if (typeof newPassword !== "string" || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must contain at least 8 characters."
      });
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from the current one."
      });
    }

    const user = await User.findById(req.user.id).select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    const matches = await bcrypt.compare(
      String(currentPassword),
      user.password
    );

    if (!matches) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password changed successfully."
    });

  } catch (error) {
    next(error);
  }
};

const updateProfileImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a profile image."
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      await fs.promises.unlink(req.file.path).catch(() => {});

      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    const oldImage = user.profileImage;

    const newImage = `/uploads/users/${req.file.filename}`;

    user.profileImage = newImage;

    await user.save();

    if (oldImage && oldImage !== newImage) {
      await deleteOldImage(oldImage);
    }

    return res.status(200).json({
      success: true,
      message: "Profile image updated successfully.",
      user: safeUser(user)
    });

  } catch (error) {
    if (req.file) {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }

    next(error);
  }
};

const removeProfileImage = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    if (!user.profileImage) {
      return res.status(400).json({
        success: false,
        message: "No profile image found."
      });
    }

    const oldImage = user.profileImage;

    user.profileImage = "";

    await user.save();

    await deleteOldImage(oldImage);

    return res.status(200).json({
      success: true,
      message: "Profile image removed successfully.",
      user: safeUser(user)
    });

  } catch (error) {
    next(error);
  }
};

const createUser = async (req, res, next) => {
  try {
    const { name, email, password, phone, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required."
      });
    }

    if (
      typeof name !== "string" ||
      name.trim().length < 2
    ) {
      return res.status(400).json({
        success: false,
        message: "Name must contain at least 2 characters."
      });
    }

    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address."
      });
    }

    if (
      typeof password !== "string" ||
      password.length < 8
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters."
      });
    }

    if (phone !== undefined && typeof phone !== "string") {
      return res.status(400).json({
        success: false,
        message: "Phone must be a string."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already exists."
      });
    }

    const userRole = role || "guest";

    if (!allowedRoles.includes(userRole)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user role."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone || "",
      role: userRole
    });

    return res.status(201).json({
      success: true,
      message: "User created successfully.",
      user: safeUser(user)
    });

  } catch (error) {
    next(error);
  }
};

const getUsers = async (req, res, next) => {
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

    const filter = {
      isDeleted: req.query.deleted === "true" ? true : { $ne: true }
    };

    if (req.query.search) {
      const search = req.query.search.trim();

      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        {
          name: {
            $regex: escapedSearch,
            $options: "i"
          }
        },
        {
          email: {
            $regex: escapedSearch,
            $options: "i"
          }
        }
      ];
    }

    if (req.query.role) {
      if (!allowedRoles.includes(req.query.role)) {
        return res.status(400).json({
          success: false,
          message: "Invalid role filter."
        });
      }

      filter.role = req.query.role;
    }

    if (req.query.isActive !== undefined) {
      if (!["true", "false"].includes(req.query.isActive)) {
        return res.status(400).json({
          success: false,
          message: "isActive must be true or false."
        });
      }

      filter.isActive = req.query.isActive === "true";
    }

    const [users, totalUsers] = await Promise.all([
      User.find(filter)
        .select("-password")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      User.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Users fetched successfully.",
      totalUsers,
      currentPage: page,
      totalPages: Math.ceil(totalUsers / limit),
      users
    });

  } catch (error) {
    next(error);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id)
      .select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "User details fetched successfully.",
      user: safeUser(user)
    });

  } catch (error) {
    next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      role,
      isActive
    } = req.body;

    const user = await User.findById(req.params.id)
      .select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    if (user.isDeleted) {
      return res.status(400).json({
        success: false,
        message: "This user is deleted. Restore the user first to edit the account."
      });
    }

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 2
      ) {
        return res.status(400).json({
          success: false,
          message: "Name must contain at least 2 characters."
        });
      }

      user.name = name.trim();
    }

    if (email !== undefined) {
      if (
        typeof email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address."
        });
      }

      const normalizedEmail = email.trim().toLowerCase();

      const existingEmail = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: user._id }
      });

      if (existingEmail) {
        return res.status(409).json({
          success: false,
          message: "Email already exists."
        });
      }

      user.email = normalizedEmail;
    }

    if (phone !== undefined) {
      if (typeof phone !== "string") {
        return res.status(400).json({
          success: false,
          message: "Phone must be a string."
        });
      }

      user.phone = phone.trim();
    }

    if (role !== undefined) {
      if (!allowedRoles.includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Invalid user role."
        });
      }

      if (
        String(user._id) === String(req.user.id) &&
        role !== user.role
      ) {
        return res.status(403).json({
          success: false,
          message: "You cannot change your own role."
        });
      }

      if (
        user.role === "admin" &&
        role !== "admin" &&
        user.isActive
      ) {
        const activeAdmins = await User.countDocuments({
          role: "admin",
          isActive: true
        });

        if (activeAdmins <= 1) {
          return res.status(400).json({
            success: false,
            message: "The last active admin cannot lose admin role."
          });
        }
      }

      user.role = role;
    }

    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isActive must be true or false."
        });
      }

      if (
        String(user._id) === String(req.user.id) &&
        isActive === false
      ) {
        return res.status(403).json({
          success: false,
          message: "You cannot deactivate your own account."
        });
      }

      if (
        user.role === "admin" &&
        user.isActive &&
        isActive === false
      ) {
        const activeAdmins = await User.countDocuments({
          role: "admin",
          isActive: true
        });

        if (activeAdmins <= 1) {
          return res.status(400).json({
            success: false,
            message: "The last active admin cannot be deactivated."
          });
        }
      }

      user.isActive = isActive;
    }

    if (password !== undefined) {
      if (
        typeof password !== "string" ||
        password.length < 8
      ) {
        return res.status(400).json({
          success: false,
          message: "Password must contain at least 8 characters."
        });
      }

      user.password = await bcrypt.hash(password, 12);
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "User updated successfully.",
      user: safeUser(user)
    });

  } catch (error) {
    next(error);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    if (String(user._id) === String(req.user.id)) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account."
      });
    }

    if (user.role === "admin" && user.isActive) {
      const activeAdmins = await User.countDocuments({
        role: "admin",
        isActive: true
      });

      if (activeAdmins <= 1) {
        return res.status(400).json({
          success: false,
          message: "The last active admin cannot be deleted."
        });
      }
    }

    if (req.query.permanent === "true") {
      await User.findByIdAndDelete(req.params.id);

      if (user.profileImage) {
        await deleteOldImage(user.profileImage);
      }

      return res.status(200).json({
        success: true,
        message: "User permanently deleted."
      });
    }

    if (user.isDeleted) {
      return res.status(400).json({
        success: false,
        message: "User is already deleted. Use ?permanent=true to remove the account for good."
      });
    }

    user.isDeleted = true;
    user.deletedAt = new Date();
    user.deletedBy = req.user.id;
    user.isActive = false;
    user.tokenVersion = (user.tokenVersion || 0) + 1;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "User deleted successfully. The account can be restored later.",
      user: safeUser(user)
    });

  } catch (error) {
    next(error);
  }
};

const restoreUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    if (!user.isDeleted) {
      return res.status(400).json({
        success: false,
        message: "This user is not deleted."
      });
    }

    user.isDeleted = false;
    user.deletedAt = null;
    user.deletedBy = null;
    user.isActive = true;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "User restored successfully.",
      user: safeUser(user)
    });

  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
  updateProfileImage,
  removeProfileImage,
  createUser,
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  restoreUser
};