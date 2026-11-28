const mongoose = require("mongoose");

const User = require("../models/User");
const Guest = require("../models/Guest");
const Reservation = require("../models/Reservation");
const Feedback = require("../models/Feedback");
const { notifyRoles, notifyCritical } = require("../utils/notify");
const { analyzeAndSaveFeedback } = require("../utils/feedbackAI");

/*
|--------------------------------------------------------------------------
| GUEST FEEDBACK (any time)
|--------------------------------------------------------------------------
| A signed-in guest can send feedback whenever they like:
|   - before, during or after a stay, or with no stay at all (general feedback)
|   - as many times as they want, with a daily limit to stop spam
| Choosing a stay is optional. If a stay is chosen it must belong to the guest
| and must not be a cancelled / no-show booking.
| Every review still waits for manager or admin approval before it is public.
*/

const FEEDBACK_CATEGORIES = [
  "room",
  "staff",
  "cleanliness",
  "food",
  "service",
  "overall"
];

const DAILY_LIMIT = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Finds the guest profile of the signed-in account. A guest who has never
// booked has no profile yet, so one is created from the account details.
const findOrCreateMyGuest = async (req) => {
  const email = String(req.user.email).toLowerCase();

  const existing = await Guest.findOne({ email });
  if (existing) return existing;

  const user = await User.findById(req.user.id);
  if (!user) return null;

  const phone = String(user.phone || "").trim();
  if (!phone) return null;

  try {
    return await Guest.create({
      name: user.name,
      email: user.email,
      phone,
      createdBy: user._id
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return Guest.findOne({ email });
    }

    throw error;
  }
};

const createMyFeedback = async (req, res, next) => {
  try {
    const { reservation, rating, title, comment, category } = req.body || {};

    const selectedRating = Number(rating);

    if (
      !Number.isInteger(selectedRating) ||
      selectedRating < 1 ||
      selectedRating > 5
    ) {
      return fail(res, 400, "Rating must be between 1 and 5.");
    }

    if (
      typeof comment !== "string" ||
      !comment.trim() ||
      comment.trim().length > 1000
    ) {
      return fail(res, 400, "Please write a comment of up to 1000 characters.");
    }

    if (
      title !== undefined &&
      title !== null &&
      (typeof title !== "string" || title.trim().length > 100)
    ) {
      return fail(res, 400, "Title cannot exceed 100 characters.");
    }

    const selectedCategory = category || "overall";

    if (!FEEDBACK_CATEGORIES.includes(selectedCategory)) {
      return fail(res, 400, "Invalid feedback category.");
    }

    const guest = await findOrCreateMyGuest(req);

    if (!guest) {
      return fail(
        res,
        400,
        "Please add a phone number in My Profile first, so we can link your feedback to you."
      );
    }

    // The stay is optional.
    let stay = null;

    if (reservation) {
      if (!isValidId(reservation)) {
        return fail(res, 400, "Invalid stay selected.");
      }

      stay = await Reservation.findOne({
        _id: reservation,
        guest: guest._id
      });

      if (!stay) return fail(res, 404, "Reservation not found.");

      if (["cancelled", "no_show"].includes(stay.status)) {
        return fail(
          res,
          400,
          "A cancelled booking cannot be reviewed. You can send general feedback instead."
        );
      }
    }

    // Spam guard: a few reviews a day is plenty.
    const sentToday = await Feedback.countDocuments({
      guest: guest._id,
      createdAt: { $gte: new Date(Date.now() - DAY_MS) }
    });

    if (sentToday >= DAILY_LIMIT) {
      return fail(
        res,
        429,
        `You can send up to ${DAILY_LIMIT} reviews a day. Please try again tomorrow.`
      );
    }

    const feedback = await Feedback.create({
      guest: guest._id,
      reservation: stay ? stay._id : null,
      rating: selectedRating,
      title: title ? title.trim() : "",
      comment: comment.trim(),
      category: selectedCategory,
      status: "pending"
    });

    // AI sentiment analysis runs in the background; it never blocks the guest.
    analyzeAndSaveFeedback(feedback._id);

    const saved = await Feedback.findById(feedback._id).populate(
      "reservation",
      "reservationNumber checkInDate checkOutDate"
    );

    await notifyRoles(["manager", "admin"], {
      title: "New guest feedback",
      message: `${guest.name} left a ${selectedRating}-star review that needs approval.`,
      type: "feedback",
      relatedId: feedback._id,
      relatedModel: "Feedback"
    });

    if (selectedRating <= 2) {
      await notifyCritical({
        title: "Low guest rating",
        message: `${guest.name} left a ${selectedRating}-star review. Please follow up with the guest.`,
        relatedId: feedback._id,
        relatedModel: "Feedback"
      });
    }

    return res.status(201).json({
      success: true,
      message: "Thank you! Your review is awaiting approval.",
      feedback: saved
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { createMyFeedback };