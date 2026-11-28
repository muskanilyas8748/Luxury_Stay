const Feedback = require("../models/Feedback");
const Guest = require("../models/Guest");
const Reservation = require("../models/Reservation");
const { notifyCritical } = require("../utils/notify");
const { analyzeAndSaveFeedback } = require("../utils/feedbackAI");

const createFeedback = async (req, res, next) => {
  try {
    const {
      guest,
      reservation,
      rating,
      title,
      comment,
      category
    } = req.body;

    if (!guest || rating === undefined || !comment) {
      return res.status(400).json({
        success: false,
        message: "Guest, rating and comment are required."
      });
    }

    const existingGuest = await Guest.findById(guest);

    if (!existingGuest) {
      return res.status(404).json({
        success: false,
        message: "Guest not found."
      });
    }

    const selectedRating = Number(rating);

    if (
      !Number.isInteger(selectedRating) ||
      selectedRating < 1 ||
      selectedRating > 5
    ) {
      return res.status(400).json({
        success: false,
        message: "Rating must be an integer between 1 and 5."
      });
    }

    if (
      typeof comment !== "string" ||
      !comment.trim() ||
      comment.trim().length > 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "Comment is required and cannot exceed 1000 characters."
      });
    }

    if (
      title !== undefined &&
      (
        typeof title !== "string" ||
        title.trim().length > 100
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Title cannot exceed 100 characters."
      });
    }

    const allowedCategories = [
      "room",
      "staff",
      "cleanliness",
      "food",
      "service",
      "overall"
    ];

    const selectedCategory = category || "overall";

    if (!allowedCategories.includes(selectedCategory)) {
      return res.status(400).json({
        success: false,
        message: "Invalid feedback category."
      });
    }

    if (reservation) {
      const existingReservation = await Reservation.findById(
        reservation
      );

      if (!existingReservation) {
        return res.status(404).json({
          success: false,
          message: "Reservation not found."
        });
      }

      if (
        String(existingReservation.guest) !== String(guest)
      ) {
        return res.status(400).json({
          success: false,
          message: "This reservation does not belong to the selected guest."
        });
      }

      if (existingReservation.status !== "checked_out") {
        return res.status(400).json({
          success: false,
          message: "Feedback can only be submitted after checkout."
        });
      }
    }

    const feedback = await Feedback.create({
      guest: existingGuest._id,
      reservation: reservation || null,
      rating: selectedRating,
      title: title ? title.trim() : "",
      comment: comment.trim(),
      category: selectedCategory,
      status: "pending"
    });

    // AI sentiment analysis runs in the background; it never blocks the request.
    analyzeAndSaveFeedback(feedback._id);

    const savedFeedback = await Feedback.findById(feedback._id)
      .populate("guest", "name email")
      .populate("reservation", "reservationNumber");

    if (selectedRating <= 2) {
      await notifyCritical(
        {
          title: "Low guest rating",
          message: `${existingGuest.name} received a ${selectedRating}-star review. Please follow up with the guest.`,
          relatedId: feedback._id,
          relatedModel: "Feedback"
        },
        req.user.id
      );
    }

    return res.status(201).json({
      success: true,
      message: "Feedback submitted successfully. It is awaiting approval.",
      feedback: savedFeedback
    });

  } catch (error) {
    next(error);
  }
};

const getFeedbacks = async (req, res, next) => {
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
      "approved",
      "rejected"
    ];

    if (req.query.status) {
      if (!allowedStatuses.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid feedback status."
        });
      }

      filter.status = req.query.status;
    }

    const allowedCategories = [
      "room",
      "staff",
      "cleanliness",
      "food",
      "service",
      "overall"
    ];

    if (req.query.category) {
      if (!allowedCategories.includes(req.query.category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid feedback category."
        });
      }

      filter.category = req.query.category;
    }

    if (req.query.rating !== undefined) {
      const selectedRating = Number(req.query.rating);

      if (
        !Number.isInteger(selectedRating) ||
        selectedRating < 1 ||
        selectedRating > 5
      ) {
        return res.status(400).json({
          success: false,
          message: "Rating filter must be between 1 and 5."
        });
      }

      filter.rating = selectedRating;
    }

    if (req.query.guest) {
      filter.guest = req.query.guest;
    }

    const [feedbacks, totalFeedbacks] = await Promise.all([
      Feedback.find(filter)
        .populate("guest", "name email")
        .populate("reservation", "reservationNumber")
        .populate("respondedBy", "name")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      Feedback.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Feedback records fetched successfully.",
      totalFeedbacks,
      currentPage: page,
      totalPages: Math.ceil(totalFeedbacks / limit),
      feedbacks
    });

  } catch (error) {
    next(error);
  }
};

const getApprovedFeedbacks = async (req, res, next) => {
  try {
    const feedbacks = await Feedback.find({
      status: "approved"
    })
      .select("rating title comment category createdAt guest")
      .populate("guest", "name")
      .sort({ createdAt: -1 })
      .limit(100);

    return res.status(200).json({
      success: true,
      message: "Approved guest reviews fetched successfully.",
      totalFeedbacks: feedbacks.length,
      feedbacks
    });

  } catch (error) {
    next(error);
  }
};

const getFeedbackById = async (req, res, next) => {
  try {
    const feedback = await Feedback.findById(req.params.id)
      .populate("guest", "name email phone")
      .populate("reservation", "reservationNumber")
      .populate("respondedBy", "name email");

    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: "Feedback not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Feedback details fetched successfully.",
      feedback
    });

  } catch (error) {
    next(error);
  }
};

const updateFeedbackStatus = async (req, res, next) => {
  try {
    const { status } = req.body;

    const allowedStatuses = [
      "pending",
      "approved",
      "rejected"
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be pending, approved or rejected."
      });
    }

    const feedback = await Feedback.findById(req.params.id);

    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: "Feedback not found."
      });
    }

    feedback.status = status;

    await feedback.save();

    return res.status(200).json({
      success: true,
      message: `Feedback ${status} successfully.`,
      feedback
    });

  } catch (error) {
    next(error);
  }
};

const respondToFeedback = async (req, res, next) => {
  try {
    const { response } = req.body;

    if (
      typeof response !== "string" ||
      !response.trim() ||
      response.trim().length > 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "Response is required and cannot exceed 1000 characters."
      });
    }

    const feedback = await Feedback.findById(req.params.id);

    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: "Feedback not found."
      });
    }

    feedback.response = response.trim();
    feedback.respondedBy = req.user.id;
    feedback.respondedAt = new Date();

    await feedback.save();

    const savedFeedback = await Feedback.findById(feedback._id)
      .populate("guest", "name")
      .populate("respondedBy", "name");

    return res.status(200).json({
      success: true,
      message: "Response added successfully.",
      feedback: savedFeedback
    });

  } catch (error) {
    next(error);
  }
};

const deleteFeedback = async (req, res, next) => {
  try {
    const feedback = await Feedback.findById(req.params.id);

    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: "Feedback not found."
      });
    }

    await Feedback.findByIdAndDelete(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Feedback deleted successfully."
    });

  } catch (error) {
    next(error);
  }
};

const getFeedbackStats = async (req, res, next) => {
  try {
    const stats = await Feedback.aggregate([
      {
        $match: {
          status: "approved"
        }
      },
      {
        $group: {
          _id: null,

          totalReviews: {
            $sum: 1
          },

          averageRating: {
            $avg: "$rating"
          },

          fiveStar: {
            $sum: {
              $cond: [{ $eq: ["$rating", 5] }, 1, 0]
            }
          },

          fourStar: {
            $sum: {
              $cond: [{ $eq: ["$rating", 4] }, 1, 0]
            }
          },

          threeStar: {
            $sum: {
              $cond: [{ $eq: ["$rating", 3] }, 1, 0]
            }
          },

          twoStar: {
            $sum: {
              $cond: [{ $eq: ["$rating", 2] }, 1, 0]
            }
          },

          oneStar: {
            $sum: {
              $cond: [{ $eq: ["$rating", 1] }, 1, 0]
            }
          }
        }
      },
      {
        $project: {
          _id: 0,

          totalReviews: 1,

          averageRating: {
            $round: ["$averageRating", 2]
          },

          fiveStar: 1,
          fourStar: 1,
          threeStar: 1,
          twoStar: 1,
          oneStar: 1
        }
      }
    ]);

    return res.status(200).json({
      success: true,
      message: "Feedback statistics fetched successfully.",
      statistics: stats[0] || {
        totalReviews: 0,
        averageRating: 0,
        fiveStar: 0,
        fourStar: 0,
        threeStar: 0,
        twoStar: 0,
        oneStar: 0
      }
    });

  } catch (error) {
    next(error);
  }
};

module.exports = {
  createFeedback,
  getFeedbacks,
  getApprovedFeedbacks,
  getFeedbackById,
  updateFeedbackStatus,
  respondToFeedback,
  deleteFeedback,
  getFeedbackStats
};