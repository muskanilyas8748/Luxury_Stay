const mongoose = require("mongoose");
const Guest = require("../models/Guest");
const Reservation = require("../models/Reservation");
const User = require("../models/User");

const createGuest = async (req, res, next) => {
  try {
    const {
      name,
      email,
      phone,
      address,
      nationality,
      preferences,
      notes
    } = req.body;

    if (!name || !phone) {
      return res.status(400).json({
        success: false,
        message: "Guest name and phone are required."
      });
    }

    if (typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Guest name must contain at least 2 characters."
      });
    }

    if (typeof phone !== "string" || !phone.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid phone number."
      });
    }

    let normalizedEmail;

    if (email) {
      if (
        typeof email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address."
        });
      }

      normalizedEmail = email.trim().toLowerCase();

      const existingGuest = await Guest.findOne({
        email: normalizedEmail
      });

      if (existingGuest) {
        return res.status(409).json({
          success: false,
          message: "A guest with this email already exists."
        });
      }
    }

    const guest = await Guest.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      address: address || "",
      nationality: nationality || "",
      preferences: preferences || {},
      notes: notes || "",
      createdBy: req.user.id
    });

    return res.status(201).json({
      success: true,
      message: "Guest created successfully.",
      guest
    });

  } catch (error) {
    next(error);
  }
};

const getGuests = async (req, res, next) => {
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

    if (req.query.isBlocked !== undefined) {
      if (!["true", "false"].includes(req.query.isBlocked)) {
        return res.status(400).json({
          success: false,
          message: "isBlocked must be true or false."
        });
      }

      filter.isBlocked = req.query.isBlocked === "true";
    }

    if (req.query.search) {
      const search = req.query.search.trim();

      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        { name: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } },
        { phone: { $regex: escapedSearch, $options: "i" } }
      ];
    }

    const [guests, totalGuests] = await Promise.all([
      Guest.find(filter)
        .populate("createdBy", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      Guest.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Guests fetched successfully.",
      totalGuests,
      currentPage: page,
      totalPages: Math.ceil(totalGuests / limit),
      guests
    });

  } catch (error) {
    next(error);
  }
};

const getGuestById = async (req, res, next) => {
  try {
    const guest = await Guest.findById(req.params.id)
      .populate("createdBy", "name email");

    if (!guest) {
      return res.status(404).json({
        success: false,
        message: "Guest not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Guest details fetched successfully.",
      guest
    });

  } catch (error) {
    next(error);
  }
};

const updateGuest = async (req, res, next) => {
  try {
    const guest = await Guest.findById(req.params.id);

    if (!guest) {
      return res.status(404).json({
        success: false,
        message: "Guest not found."
      });
    }

    const {
      name,
      email,
      phone,
      address,
      nationality,
      preferences,
      notes
    } = req.body;

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: "Guest name must contain at least 2 characters."
        });
      }

      guest.name = name.trim();
    }

    if (email !== undefined) {
      if (email === null || email.trim() === "") {
        guest.email = undefined;
      } else {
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

        const existingGuest = await Guest.findOne({
          email: normalizedEmail,
          _id: { $ne: guest._id }
        });

        if (existingGuest) {
          return res.status(409).json({
            success: false,
            message: "This email is already used by another guest."
          });
        }

        guest.email = normalizedEmail;
      }
    }

    if (phone !== undefined) {
      if (typeof phone !== "string" || !phone.trim()) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid phone number."
        });
      }

      guest.phone = phone.trim();
    }

    if (address !== undefined) guest.address = address;
    if (nationality !== undefined) guest.nationality = nationality;
    if (preferences !== undefined) guest.preferences = preferences;
    if (notes !== undefined) guest.notes = notes;

    await guest.save();

    return res.status(200).json({
      success: true,
      message: "Guest updated successfully.",
      guest
    });

  } catch (error) {
    next(error);
  }
};

const deleteGuest = async (req, res, next) => {
  try {
    const guest = await Guest.findById(req.params.id);

    if (!guest) {
      return res.status(404).json({
        success: false,
        message: "Guest not found."
      });
    }

    const activeReservation = await Reservation.findOne({
      guest: guest._id,
      status: {
        $in: ["confirmed", "checked_in"]
      }
    });

    if (activeReservation) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete guest with an active reservation."
      });
    }

    await Guest.findByIdAndDelete(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Guest deleted successfully."
    });

  } catch (error) {
    next(error);
  }
};

const setBlockState = async (req, res, next, block) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Guest not found."
      });
    }

    const guest = await Guest.findById(req.params.id);

    if (!guest) {
      return res.status(404).json({
        success: false,
        message: "Guest not found."
      });
    }

    if (guest.isBlocked === block) {
      return res.status(400).json({
        success: false,
        message: block
          ? "This guest is already blocked."
          : "This guest is not blocked."
      });
    }

    if (block) {
      const reason =
        typeof req.body.reason === "string" ? req.body.reason.trim() : "";

      if (reason.length < 3 || reason.length > 300) {
        return res.status(400).json({
          success: false,
          message: "Please provide a block reason of 3 to 300 characters."
        });
      }

      guest.isBlocked = true;
      guest.blockReason = reason;
      guest.blockedAt = new Date();
      guest.blockedBy = req.user.id;
    } else {
      guest.isBlocked = false;
      guest.blockReason = "";
      guest.blockedAt = null;
      guest.blockedBy = null;
    }

    await guest.save();

    if (guest.email) {
      const account = await User.findOne({
        email: guest.email,
        role: "guest",
        isDeleted: { $ne: true }
      });

      if (account) {
        account.isActive = !block;

        if (block) {
          account.tokenVersion = (account.tokenVersion || 0) + 1;
        }

        await account.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: block
        ? "Guest blocked successfully."
        : "Guest unblocked successfully.",
      guest
    });
  } catch (error) {
    next(error);
  }
};

const blockGuest = (req, res, next) => setBlockState(req, res, next, true);

const unblockGuest = (req, res, next) => setBlockState(req, res, next, false);

module.exports = {
  createGuest,
  getGuests,
  getGuestById,
  updateGuest,
  deleteGuest,
  blockGuest,
  unblockGuest
};