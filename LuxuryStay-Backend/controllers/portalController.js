const { hasSafetyRisk } = require("../utils/maintenanceAI");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const Guest = require("../models/Guest");
const Room = require("../models/Room");
const Reservation = require("../models/Reservation");
const Invoice = require("../models/Invoice");
const Stay = require("../models/Stay");
const Service = require("../models/Service");
const ServiceRequest = require("../models/ServiceRequest");
const Feedback = require("../models/Feedback");
const MaintenanceRequest = require("../models/MaintenanceRequest");
const generateCode = require("../utils/generateCode");
const { createReservationSafely } = require("../utils/reservationGuard");
const sendEmail = require("../utils/sendEmail");
const { notifyRoles, notifyCritical } = require("../utils/notify");
const { loadInvoiceBundle } = require("../utils/invoiceBundle");
const {
  getBackgroundPublicUrl,
  buildInvoiceDocument,
  renderInvoiceHtml
} = require("../utils/invoiceDocument");
const { applyCancellationToInvoice } = require("../utils/cancellationInvoice");
const { sendReservationConfirmation } = require("../utils/reservationConfirmation");
const {
  validateCoupon,
  redeemCoupon,
  releaseCoupon
} = require("../utils/couponEngine");
const {
  getBookingPolicy,
  validateBookingAgainstPolicy,
  calculateCancellationTerms
} = require("../utils/bookingPolicy");

const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVE_RESERVATION_STATUSES = ["pending", "confirmed", "checked_in"];

const SERVICE_TYPES = [
  "room_service",
  "food_order",
  "laundry",
  "airport_pickup",
  "wake_up_call",
  "spa",
  "extra_bed",
  "other"
];

const PRIORITIES = ["low", "medium", "high", "urgent"];

const MAINTENANCE_CATEGORIES = [
  "electrical",
  "plumbing",
  "air_conditioning",
  "furniture",
  "appliance",
  "internet",
  "other"
];

const BLOCKED_MESSAGE =
  "Your account has been restricted. Please contact the hotel.";

const FEEDBACK_CATEGORIES = [
  "room",
  "staff",
  "cleanliness",
  "food",
  "service",
  "overall"
];

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const roomSelect =
  "roomNumber floor capacity pricePerNight description amenities imageUrl status roomType";

const roomPopulate = {
  path: "room",
  select: roomSelect,
  populate: { path: "roomType", select: "name bedType" }
};

const findMyGuest = (req) =>
  Guest.findOne({ email: String(req.user.email).toLowerCase() });
const ensureMyGuest = async (req, phoneFromBody) => {
  const existing = await findMyGuest(req);
  if (existing) return existing;

  const user = await User.findById(req.user.id);
  if (!user) return null;

  const phone = String(phoneFromBody || user.phone || "").trim();
  if (!phone) return null;

  if (!user.phone) {
    user.phone = phone;
    await user.save();
  }

  try {
    return await Guest.create({
      name: user.name,
      email: user.email,
      phone,
      createdBy: user._id
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return findMyGuest(req);
    }
    throw error;
  }
};

const parseStayDates = (checkInRaw, checkOutRaw, maxNights = 60) => {
  const checkIn = new Date(checkInRaw);
  const checkOut = new Date(checkOutRaw);

  if (
    !checkInRaw ||
    !checkOutRaw ||
    Number.isNaN(checkIn.getTime()) ||
    Number.isNaN(checkOut.getTime())
  ) {
    return { error: "Please provide valid check-in and check-out dates." };
  }

  if (checkOut <= checkIn) {
    return { error: "Check-out date must be after check-in date." };
  }

  const now = new Date();
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );

  if (checkIn.getTime() < todayUtc - DAY_MS) {
    return { error: "Check-in date cannot be in the past." };
  }

  const nights = Math.ceil((checkOut - checkIn) / DAY_MS);

  if (nights > maxNights) {
    return { error: `You can book a maximum of ${maxNights} nights at a time.` };
  }

  return { checkIn, checkOut, nights };
};

const publicUser = (user) => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  profileImage: user.profileImage,
  isActive: user.isActive,
  createdAt: user.createdAt
});

const getAvailableRooms = async (req, res, next) => {
  try {
    const policy = await getBookingPolicy();

    const dates = parseStayDates(
      req.query.checkInDate,
      req.query.checkOutDate,
      policy.maxNights
    );

    if (dates.error) return fail(res, 400, dates.error);

    const guests = Math.max(1, parseInt(req.query.guests, 10) || 1);

    const busyRooms = await Reservation.find({
      status: { $in: ACTIVE_RESERVATION_STATUSES },
      checkInDate: { $lt: dates.checkOut },
      checkOutDate: { $gt: dates.checkIn }
    }).distinct("room");

    const rooms = await Room.find({
      isActive: true,
      status: { $nin: ["maintenance", "inactive"] },
      capacity: { $gte: guests },
      _id: { $nin: busyRooms }
    })
      .select(roomSelect)
      .populate("roomType", "name bedType")
      .sort({ pricePerNight: 1, roomNumber: 1 });

    return res.status(200).json({
      success: true,
      message: "Available rooms fetched successfully.",
      nights: dates.nights,
      totalRooms: rooms.length,
      rooms
    });
  } catch (error) {
    next(error);
  }
};

const createMyReservation = async (req, res, next) => {
  try {
    const {
      room,
      checkInDate,
      checkOutDate,
      numberOfGuests,
      specialRequests,
      phone,
      couponCode
    } = req.body || {};

    if (!room || !isValidId(room)) {
      return fail(res, 400, "Please choose a room.");
    }

    const policy = await getBookingPolicy();

    const dates = parseStayDates(checkInDate, checkOutDate, policy.maxNights);
    if (dates.error) return fail(res, 400, dates.error);

    const policyError = validateBookingAgainstPolicy({
      checkIn: dates.checkIn,
      nights: dates.nights,
      policy,
      isGuestBooking: true
    });

    if (policyError) return fail(res, 400, policyError);

    const guestsCount = Number(numberOfGuests);
    if (!Number.isInteger(guestsCount) || guestsCount < 1) {
      return fail(res, 400, "Number of guests must be at least 1.");
    }

    if (
      specialRequests !== undefined &&
      (typeof specialRequests !== "string" || specialRequests.length > 500)
    ) {
      return fail(res, 400, "Special requests cannot exceed 500 characters.");
    }

    const existingRoom = await Room.findById(room);

    if (!existingRoom || !existingRoom.isActive) {
      return fail(res, 404, "Active room not found.");
    }

    if (["maintenance", "inactive"].includes(existingRoom.status)) {
      return fail(res, 400, "This room is currently unavailable for booking.");
    }

    if (guestsCount > existingRoom.capacity) {
      return fail(
        res,
        400,
        `This room can accommodate only ${existingRoom.capacity} guests.`
      );
    }

    const conflict = await Reservation.findOne({
      room: existingRoom._id,
      status: { $in: ACTIVE_RESERVATION_STATUSES },
      checkInDate: { $lt: dates.checkOut },
      checkOutDate: { $gt: dates.checkIn }
    });

    if (conflict) {
      return fail(
        res,
        409,
        "This room has just been reserved for the selected dates. Please choose another room."
      );
    }

    const guest = await ensureMyGuest(req, phone);

    if (!guest) {
      return fail(
        res,
        400,
        "Please add a phone number so the hotel can contact you about your booking."
      );
    }

    if (guest.isBlocked) {
      return fail(res, 403, BLOCKED_MESSAGE);
    }

    const pricePerNight = existingRoom.pricePerNight;
    const autoConfirm = policy.autoConfirmOnlineBookings !== false;

    // Optional promo code. The discount is calculated again here on the
    // server, so the guest cannot send a fake discount.
    const subtotal = pricePerNight * dates.nights;
    let appliedCoupon = null;

    if (couponCode) {
      const check = await validateCoupon(couponCode, {
        subtotal,
        nights: dates.nights,
        guestId: guest._id
      });

      if (!check.valid) return fail(res, 400, check.message);

      const redeemed = await redeemCoupon(check.coupon._id);

      if (!redeemed) {
        return fail(res, 400, "This promo code has reached its usage limit.");
      }

      appliedCoupon = {
        id: check.coupon._id,
        code: check.coupon.code,
        discount: check.discount
      };
    }

    let reservation;

    try {
      reservation = await createReservationSafely({
      reservationNumber: generateCode("RES"),
      guest: guest._id,
      room: existingRoom._id,
      checkInDate: dates.checkIn,
      checkOutDate: dates.checkOut,
      numberOfGuests: guestsCount,
      numberOfNights: dates.nights,
      pricePerNight,
      totalAmount: subtotal - (appliedCoupon ? appliedCoupon.discount : 0),
      couponCode: appliedCoupon ? appliedCoupon.code : "",
      discountAmount: appliedCoupon ? appliedCoupon.discount : 0,
      specialRequests: specialRequests ? specialRequests.trim() : "",
      bookingSource: "website",
      status: autoConfirm ? "confirmed" : "pending",
      createdBy: req.user.id
    });
    } catch (bookingError) {
      // Booking failed: give the promo redemption back.
      if (appliedCoupon) await releaseCoupon(appliedCoupon.id).catch(() => {});
      throw bookingError;
    }

    await notifyRoles(["receptionist", "manager", "admin"], {
      title: autoConfirm ? "New online booking confirmed" : "New booking request",
      message: autoConfirm
        ? `${guest.name} booked room ${existingRoom.roomNumber} (${reservation.reservationNumber}) for ${dates.nights} night(s). Confirmed automatically.`
        : `${guest.name} requested room ${existingRoom.roomNumber} (${reservation.reservationNumber}) for ${dates.nights} night(s).`,
      type: "reservation",
      relatedId: reservation._id,
      relatedModel: "Reservation"
    });

    // Instant confirmation: guest gets the confirmation notification and
    // email right away. A mail failure never undoes the booking.
    let emailSent = false;

    if (autoConfirm) {
      emailSent = await sendReservationConfirmation(reservation._id);
    }

    const saved = await Reservation.findById(reservation._id).populate(
      roomPopulate
    );

    return res.status(201).json({
      success: true,
      message: autoConfirm
        ? "Your booking is confirmed. A confirmation email has been sent to you."
        : "Your booking request has been received. The hotel will confirm it shortly.",
      emailSent,
      reservation: saved
    });
  } catch (error) {
    next(error);
  }
};

const getMyReservations = async (req, res, next) => {
  try {
    const guest = await findMyGuest(req);

    if (!guest) {
      return res.status(200).json({
        success: true,
        message: "Reservations fetched successfully.",
        totalReservations: 0,
        reservations: []
      });
    }

    const reservations = await Reservation.find({ guest: guest._id })
      .populate(roomPopulate)
      .sort({ checkInDate: -1 })
      .limit(200);

    return res.status(200).json({
      success: true,
      message: "Reservations fetched successfully.",
      totalReservations: reservations.length,
      reservations
    });
  } catch (error) {
    next(error);
  }
};

const cancelMyReservation = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return fail(res, 404, "Reservation not found.");
    }

    const guest = await findMyGuest(req);

    const reservation = guest
      ? await Reservation.findOne({
          _id: req.params.id,
          guest: guest._id
        })
      : null;

    if (!reservation) return fail(res, 404, "Reservation not found.");

    if (!["pending", "confirmed"].includes(reservation.status)) {
      return fail(
        res,
        400,
        "This reservation can no longer be cancelled online."
      );
    }

    if (["paid", "partially_paid"].includes(reservation.paymentStatus)) {
      return fail(
        res,
        400,
        "This booking already has a payment. Please contact the front desk to cancel it."
      );
    }

    const policy = await getBookingPolicy();
    const terms = calculateCancellationTerms(reservation, policy);

    if (!terms.canCancelOnline) {
      return fail(
        res,
        400,
        `Free cancellation ended ${policy.freeCancellationHours} hours before check-in. Please contact the front desk to cancel this booking.`
      );
    }

    reservation.status = "cancelled";
    reservation.cancelledAt = new Date();
    reservation.cancelledBy = req.user.id;
    reservation.cancellationFee = terms.cancellationFee;
    await reservation.save();

    await applyCancellationToInvoice(
      reservation,
      terms.cancellationFee,
      req.user.id
    );

    await notifyRoles(["receptionist", "manager", "admin"], {
      title: "Reservation cancelled by guest",
      message: `Reservation ${reservation.reservationNumber} was cancelled online${
        terms.cancellationFee > 0
          ? ` with a cancellation fee of ${terms.cancellationFee} ${policy.currency}`
          : ""
      }.`,
      type: "reservation",
      relatedId: reservation._id,
      relatedModel: "Reservation"
    });

    const saved = await Reservation.findById(reservation._id).populate(
      roomPopulate
    );

    return res.status(200).json({
      success: true,
      message:
        terms.cancellationFee > 0
          ? `Your reservation has been cancelled. A cancellation fee of ${terms.cancellationFee} ${policy.currency} has been added to your invoice.`
          : "Your reservation has been cancelled.",
      reservation: saved,
      cancellation: terms
    });
  } catch (error) {
    next(error);
  }
};

const getBookingPolicyInfo = async (req, res, next) => {
  try {
    const policy = await getBookingPolicy();

    return res.status(200).json({
      success: true,
      message: "Booking policy fetched successfully.",
      policy: {
        minNights: policy.minNights,
        maxNights: policy.maxNights,
        maxAdvanceBookingDays: policy.maxAdvanceBookingDays,
        allowSameDayBooking: policy.allowSameDayBooking,
        freeCancellationHours: policy.freeCancellationHours,
        cancellationFeePercentage: policy.cancellationFeePercentage,
        allowLateCancellation: policy.allowLateCancellation,
        checkInTime: policy.checkInTime,
        checkOutTime: policy.checkOutTime,
        currency: policy.currency,
        bookingPolicy: policy.bookingPolicy,
        cancellationPolicy: policy.cancellationPolicy
      }
    });
  } catch (error) {
    next(error);
  }
};

const getMyCancellationTerms = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return fail(res, 404, "Reservation not found.");
    }

    const guest = await findMyGuest(req);

    const reservation = guest
      ? await Reservation.findOne({
          _id: req.params.id,
          guest: guest._id
        })
      : null;

    if (!reservation) return fail(res, 404, "Reservation not found.");

    if (!["pending", "confirmed"].includes(reservation.status)) {
      return fail(
        res,
        400,
        "Cancellation terms apply only to pending or confirmed reservations."
      );
    }

    const policy = await getBookingPolicy();

    return res.status(200).json({
      success: true,
      message: "Cancellation terms fetched successfully.",
      reservationNumber: reservation.reservationNumber,
      totalAmount: reservation.totalAmount,
      cancellation: calculateCancellationTerms(reservation, policy)
    });
  } catch (error) {
    next(error);
  }
};

const getMyInvoices = async (req, res, next) => {
  try {
    const guest = await findMyGuest(req);

    const invoices = guest
      ? await Invoice.find({ guest: guest._id, status: { $ne: "cancelled" } })
          .populate({
            path: "reservation",
            select:
              "reservationNumber checkInDate checkOutDate numberOfNights pricePerNight room",
            populate: { path: "room", select: "roomNumber" }
          })
          .sort({ issueDate: -1 })
          .limit(200)
      : [];

    return res.status(200).json({
      success: true,
      message: "Invoices fetched successfully.",
      totalInvoices: invoices.length,
      invoices
    });
  } catch (error) {
    next(error);
  }
};

const getMyServiceRequests = async (req, res, next) => {
  try {
    const guest = await findMyGuest(req);

    const requests = guest
      ? await ServiceRequest.find({ guest: guest._id })
          .populate("room", "roomNumber floor")
          .sort({ requestedAt: -1 })
          .limit(200)
      : [];

    return res.status(200).json({
      success: true,
      message: "Service requests fetched successfully.",
      totalRequests: requests.length,
      requests
    });
  } catch (error) {
    next(error);
  }
};

const createMyServiceRequest = async (req, res, next) => {
  try {
    const { serviceType, quantity, description, priority } = req.body || {};

    if (!SERVICE_TYPES.includes(serviceType)) {
      return fail(res, 400, "Please choose a valid service.");
    }

    const catalogEntry = await Service.findOne({
      serviceType,
      isActive: true
    });

    if (!catalogEntry) {
      return fail(res, 400, "This service is not available right now.");
    }

    const serviceQuantity = quantity === undefined ? 1 : Number(quantity);

    if (
      !Number.isInteger(serviceQuantity) ||
      serviceQuantity < 1 ||
      serviceQuantity > 20
    ) {
      return fail(res, 400, "Quantity must be between 1 and 20.");
    }

    const selectedPriority = priority || "medium";

    if (!PRIORITIES.includes(selectedPriority)) {
      return fail(res, 400, "Invalid priority.");
    }

    if (
      description !== undefined &&
      (typeof description !== "string" || description.length > 500)
    ) {
      return fail(res, 400, "Details cannot exceed 500 characters.");
    }

    if (serviceType === "other" && !(description || "").trim()) {
      return fail(res, 400, "Please describe what you need.");
    }

    const guest = await findMyGuest(req);

    if (guest && guest.isBlocked) {
      return fail(res, 403, BLOCKED_MESSAGE);
    }

    const stay = guest
      ? await Stay.findOne({ guest: guest._id, status: "checked_in" })
      : null;

    if (!stay) {
      return fail(
        res,
        400,
        "Services can only be requested while you are checked in."
      );
    }

    const request = await ServiceRequest.create({
      requestNumber: generateCode("SRV"),
      guest: guest._id,
      room: stay.room,
      stay: stay._id,
      serviceType,
      description: description ? description.trim() : "",
      quantity: serviceQuantity,
      price: catalogEntry.price || 0,
      totalAmount: (catalogEntry.price || 0) * serviceQuantity,
      priority: selectedPriority,
      status: "pending",
      requestedAt: new Date(),
      notes: ""
    });

    const saved = await ServiceRequest.findById(request._id).populate(
      "room",
      "roomNumber floor"
    );

    await notifyRoles(["receptionist", "manager"], {
      title: "New service request",
      message: `${guest.name} (room ${saved.room ? saved.room.roomNumber : "-"}) requested ${catalogEntry.name || serviceType}.`,
      type: "service",
      relatedId: request._id,
      relatedModel: "ServiceRequest"
    });

    return res.status(201).json({
      success: true,
      message: "Your request has been sent to the hotel team.",
      request: saved
    });
  } catch (error) {
    next(error);
  }
};

const cancelMyServiceRequest = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return fail(res, 404, "Service request not found.");
    }

    const guest = await findMyGuest(req);

    const request = guest
      ? await ServiceRequest.findOne({
          _id: req.params.id,
          guest: guest._id
        })
      : null;

    if (!request) return fail(res, 404, "Service request not found.");

    if (request.status !== "pending") {
      return fail(
        res,
        400,
        "Only requests that have not been accepted yet can be cancelled."
      );
    }

    request.status = "cancelled";
    await request.save();

    const saved = await ServiceRequest.findById(request._id).populate(
      "room",
      "roomNumber floor"
    );

    return res.status(200).json({
      success: true,
      message: "Your request has been cancelled.",
      request: saved
    });
  } catch (error) {
    next(error);
  }
};

const getMyFeedback = async (req, res, next) => {
  try {
    const guest = await findMyGuest(req);

    const feedbacks = guest
      ? await Feedback.find({ guest: guest._id })
          .populate(
            "reservation",
            "reservationNumber checkInDate checkOutDate"
          )
          .sort({ createdAt: -1 })
          .limit(200)
      : [];

    return res.status(200).json({
      success: true,
      message: "Feedback fetched successfully.",
      totalFeedbacks: feedbacks.length,
      feedbacks
    });
  } catch (error) {
    next(error);
  }
};

const createMyFeedback = async (req, res, next) => {
  try {
    const { reservation, rating, title, comment, category } =
      req.body || {};

    if (!reservation || !isValidId(reservation)) {
      return fail(res, 400, "Please choose the stay you want to review.");
    }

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
      return fail(
        res,
        400,
        "Please write a comment of up to 1000 characters."
      );
    }

    if (
      title !== undefined &&
      (typeof title !== "string" || title.trim().length > 100)
    ) {
      return fail(res, 400, "Title cannot exceed 100 characters.");
    }

    const selectedCategory = category || "overall";

    if (!FEEDBACK_CATEGORIES.includes(selectedCategory)) {
      return fail(res, 400, "Invalid feedback category.");
    }

    const guest = await findMyGuest(req);

    const stay = guest
      ? await Reservation.findOne({ _id: reservation, guest: guest._id })
      : null;

    if (!stay) return fail(res, 404, "Reservation not found.");

    if (stay.status !== "checked_out") {
      return fail(res, 400, "You can review a stay after you have checked out.");
    }

    const already = await Feedback.findOne({
      guest: guest._id,
      reservation: stay._id
    });

    if (already) {
      return fail(res, 409, "You have already reviewed this stay.");
    }

    const feedback = await Feedback.create({
      guest: guest._id,
      reservation: stay._id,
      rating: selectedRating,
      title: title ? title.trim() : "",
      comment: comment.trim(),
      category: selectedCategory,
      status: "pending"
    });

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

const createMyMaintenanceRequest = async (req, res, next) => {
  try {
    const { title, description, category, priority } = req.body || {};

    if (
      typeof title !== "string" ||
      title.trim().length < 2 ||
      title.trim().length > 100
    ) {
      return fail(res, 400, "Title must contain 2 to 100 characters.");
    }

    if (
      typeof description !== "string" ||
      description.trim().length < 3 ||
      description.length > 1000
    ) {
      return fail(res, 400, "Please describe the problem (3 to 1000 characters).");
    }

    const selectedCategory = category || "other";

    if (!MAINTENANCE_CATEGORIES.includes(selectedCategory)) {
      return fail(res, 400, "Invalid maintenance category.");
    }

    let selectedPriority = priority || "medium";

    if (!PRIORITIES.includes(selectedPriority)) {
      return fail(res, 400, "Invalid priority.");
    }

    // Safety words (fire, smoke, gas, flooding...) always escalate to urgent.
    if (hasSafetyRisk(`${title} ${description}`)) {
      selectedPriority = "urgent";
    }

    const guest = await findMyGuest(req);

    const stay = guest
      ? await Stay.findOne({ guest: guest._id, status: "checked_in" }).populate(
          "room",
          "roomNumber"
        )
      : null;

    if (!stay) {
      return fail(
        res,
        400,
        "Maintenance issues can only be reported while you are checked in."
      );
    }

    const request = await MaintenanceRequest.create({
      requestNumber: generateCode("MAINT"),
      room: stay.room._id,
      title: title.trim(),
      description: description.trim(),
      category: selectedCategory,
      priority: selectedPriority,
      status: "pending",
      reportedBy: req.user.id,
      reportedByRole: "guest",
      reportedAt: new Date()
    });

    await notifyRoles(["maintenance", "receptionist", "manager", "admin"], {
      title: `New ${selectedPriority} maintenance request`,
      message: `${request.requestNumber}: ${request.title} (room ${stay.room.roomNumber}) reported by guest.`,
      type: "maintenance",
      relatedId: request._id,
      relatedModel: "MaintenanceRequest"
    });

    if (selectedPriority === "urgent") {
      await notifyCritical({
        title: "Urgent maintenance issue",
        message: `${request.requestNumber}: ${request.title} (room ${stay.room.roomNumber}) reported by guest needs immediate attention.`,
        relatedId: request._id,
        relatedModel: "MaintenanceRequest"
      });
    }

    return res.status(201).json({
      success: true,
      message: "Your issue has been reported. Our team will look into it shortly.",
      request
    });
  } catch (error) {
    next(error);
  }
};

const getMyMaintenanceRequests = async (req, res, next) => {
  try {
    const requests = await MaintenanceRequest.find({
      reportedBy: req.user.id
    })
      .select(
        "requestNumber room title description category priority status reportedAt acceptedAt startedAt completedAt resolutionNotes"
      )
      .populate("room", "roomNumber floor")
      .sort({ reportedAt: -1 })
      .limit(200);

    return res.status(200).json({
      success: true,
      message: "Maintenance requests fetched successfully.",
      totalRequests: requests.length,
      requests
    });
  } catch (error) {
    next(error);
  }
};

const loadMyInvoiceBundle = async (req) => {
  if (!isValidId(req.params.id)) return null;

  const guest = await findMyGuest(req);

  if (!guest) return null;

  const bundle = await loadInvoiceBundle(req.params.id);

  if (
    !bundle ||
    bundle.invoice.status === "cancelled" ||
    String(bundle.invoice.guest) !== String(guest._id)
  ) {
    return null;
  }

  return bundle;
};

const printMyInvoice = async (req, res, next) => {
  try {
    const bundle = await loadMyInvoiceBundle(req);

    if (!bundle) {
      return fail(res, 404, "Invoice not found.");
    }

    const doc = buildInvoiceDocument(bundle);

    if (req.query.format === "json") {
      return res.status(200).json({
        success: true,
        message: "Invoice document fetched successfully.",
        document: doc
      });
    }

    const autoPrint = req.query.autoprint === "true";

    res.setHeader(
      "Content-Security-Policy",
      autoPrint
        ? "default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'unsafe-inline'"
        : "default-src 'none'; style-src 'unsafe-inline'; img-src data:"
    );

    res.setHeader("Content-Type", "text/html; charset=utf-8");

    return res
      .status(200)
      .send(renderInvoiceHtml(doc, { mode: "print", autoPrint }));
  } catch (error) {
    next(error);
  }
};

const emailMyInvoice = async (req, res, next) => {
  try {
    const bundle = await loadMyInvoiceBundle(req);

    if (!bundle) {
      return fail(res, 404, "Invoice not found.");
    }

    if (!process.env.SMTP_HOST) {
      return fail(res, 503, "Email service is not configured on the server.");
    }

    const recipient = String(req.user.email).toLowerCase();
    const doc = buildInvoiceDocument(bundle);

    const html = renderInvoiceHtml(doc, {
      mode: "email",
      backgroundUrl: getBackgroundPublicUrl(),
      intro: `Dear ${doc.guest.name}, please find your invoice ${doc.invoice.number} below.`
    });

    try {
      await sendEmail({
        to: recipient,
        subject: `Invoice ${doc.invoice.number} | ${doc.hotel.name}`,
        html
      });
    } catch (mailError) {
      console.error("Invoice email failed:", mailError.message);

      return fail(
        res,
        502,
        "The invoice email could not be sent. Please try again later."
      );
    }

    return res.status(200).json({
      success: true,
      message: `Invoice emailed to ${recipient}.`,
      sentTo: recipient
    });
  } catch (error) {
    next(error);
  }
};

const publicGuestProfile = (guest) =>
  guest
    ? {
        address: guest.address || "",
        nationality: guest.nationality || "",
        preferences: guest.preferences || {}
      }
    : { address: "", nationality: "", preferences: {} };

const getMyProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) return fail(res, 404, "User not found.");

    const guest = await findMyGuest(req);

    return res.status(200).json({
      success: true,
      user: publicUser(user),
      profile: publicGuestProfile(guest)
    });
  } catch (error) {
    next(error);
  }
};

const updateMyProfile = async (req, res, next) => {
  try {
    const { name, phone, address, nationality, preferences } =
      req.body || {};

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 100
    ) {
      return fail(res, 400, "Name must contain 2 to 100 characters.");
    }

    if (
      phone !== undefined &&
      phone !== null &&
      (typeof phone !== "string" || phone.trim().length > 30)
    ) {
      return fail(res, 400, "Please enter a valid phone number.");
    }

    if (
      address !== undefined &&
      (typeof address !== "string" || address.trim().length > 300)
    ) {
      return fail(res, 400, "Address cannot exceed 300 characters.");
    }

    if (
      nationality !== undefined &&
      (typeof nationality !== "string" || nationality.trim().length > 100)
    ) {
      return fail(res, 400, "Nationality cannot exceed 100 characters.");
    }

    if (
      preferences !== undefined &&
      (preferences === null ||
        typeof preferences !== "object" ||
        Array.isArray(preferences) ||
        JSON.stringify(preferences).length > 2000)
    ) {
      return fail(
        res,
        400,
        "Preferences must be an object of at most 2000 characters."
      );
    }

    const user = await User.findById(req.user.id);

    if (!user) return fail(res, 404, "User not found.");

    user.name = name.trim();
    user.phone = typeof phone === "string" ? phone.trim() : user.phone;

    await user.save();

    const guest = await findMyGuest(req);

    if (guest) {
      guest.name = user.name;
      if (user.phone) guest.phone = user.phone;
      if (address !== undefined) guest.address = address.trim();
      if (nationality !== undefined) guest.nationality = nationality.trim();
      if (preferences !== undefined) {
        guest.preferences = preferences;
        guest.markModified("preferences");
      }
      await guest.save();
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: publicUser(user),
      profile: publicGuestProfile(guest)
    });
  } catch (error) {
    next(error);
  }
};

const changeMyPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      return fail(res, 400, "Current and new password are required.");
    }

    if (typeof newPassword !== "string" || newPassword.length < 8) {
      return fail(res, 400, "New password must contain at least 8 characters.");
    }

    if (newPassword === currentPassword) {
      return fail(res, 400, "New password must be different from the current one.");
    }

    const user = await User.findById(req.user.id).select("+password");

    if (!user) return fail(res, 404, "User not found.");

    const matches = await bcrypt.compare(
      String(currentPassword),
      user.password
    );

    if (!matches) return fail(res, 400, "Current password is incorrect.");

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

module.exports = {
  getAvailableRooms,
  getBookingPolicyInfo,
  getMyCancellationTerms,
  createMyReservation,
  getMyReservations,
  cancelMyReservation,
  getMyInvoices,
  printMyInvoice,
  emailMyInvoice,
  createMyMaintenanceRequest,
  getMyMaintenanceRequests,
  getMyServiceRequests,
  createMyServiceRequest,
  cancelMyServiceRequest,
  getMyFeedback,
  createMyFeedback,
  getMyProfile,
  updateMyProfile,
  changeMyPassword
};