const mongoose = require("mongoose");
const Reservation = require("../models/Reservation");
const Guest = require("../models/Guest");
const Room = require("../models/Room");
const generateCode = require("../utils/generateCode");
const { createReservationSafely } = require("../utils/reservationGuard");
const { applyCancellationToInvoice } = require("../utils/cancellationInvoice");
const { hasPermission } = require("../utils/permissions");
const { notifyGuest } = require("../utils/notify");
const {
  validateCoupon,
  redeemCoupon,
  releaseCoupon
} = require("../utils/couponEngine");
const sendEmail = require("../utils/sendEmail");
const { reservationConfirmationEmail } = require("../utils/emailTemplates");
const {
  getBookingPolicy,
  validateBookingAgainstPolicy,
  calculateCancellationTerms
} = require("../utils/bookingPolicy");

const activeStatuses = ["pending", "confirmed", "checked_in"];

const validateBookingDates = (checkInDate, checkOutDate) => {
  const checkIn = new Date(checkInDate);
  const checkOut = new Date(checkOutDate);

  if (
    Number.isNaN(checkIn.getTime()) ||
    Number.isNaN(checkOut.getTime())
  ) {
    return {
      valid: false,
      message: "Please provide valid check-in and check-out dates."
    };
  }

  if (checkOut <= checkIn) {
    return {
      valid: false,
      message: "Check-out date must be after check-in date."
    };
  }

  const numberOfNights = Math.ceil(
    (checkOut - checkIn) / (1000 * 60 * 60 * 24)
  );

  return {
    valid: true,
    checkIn,
    checkOut,
    numberOfNights
  };
};

const checkRoomAvailability = async (
  roomId,
  checkIn,
  checkOut,
  excludeReservationId = null
) => {
  const filter = {
    room: roomId,
    status: { $in: activeStatuses },
    checkInDate: { $lt: checkOut },
    checkOutDate: { $gt: checkIn }
  };

  if (excludeReservationId) {
    filter._id = { $ne: excludeReservationId };
  }

  const conflictingReservation = await Reservation.findOne(filter);

  return !conflictingReservation;
};

const createReservation = async (req, res, next) => {
  try {
    const {
      guest,
      room,
      checkInDate,
      checkOutDate,
      numberOfGuests,
      specialRequests,
      bookingSource,
      couponCode
    } = req.body;

    if (
      !guest ||
      !room ||
      !checkInDate ||
      !checkOutDate ||
      numberOfGuests === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Guest, room, dates and number of guests are required."
      });
    }

    const dateResult = validateBookingDates(
      checkInDate,
      checkOutDate
    );

    if (!dateResult.valid) {
      return res.status(400).json({
        success: false,
        message: dateResult.message
      });
    }

    const policy = await getBookingPolicy();

    const policyError = validateBookingAgainstPolicy({
      checkIn: dateResult.checkIn,
      nights: dateResult.numberOfNights,
      policy,
      isGuestBooking: false
    });

    if (policyError) {
      return res.status(400).json({
        success: false,
        message: policyError
      });
    }

    const guestsCount = Number(numberOfGuests);

    if (
      !Number.isInteger(guestsCount) ||
      guestsCount < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Number of guests must be at least 1."
      });
    }

    const existingGuest = await Guest.findById(guest);

    if (!existingGuest) {
      return res.status(404).json({
        success: false,
        message: "Guest not found."
      });
    }

    if (existingGuest.isBlocked) {
      return res.status(403).json({
        success: false,
        message: "This guest is blocked and cannot make reservations."
      });
    }

    const existingRoom = await Room.findById(room);

    if (!existingRoom || !existingRoom.isActive) {
      return res.status(404).json({
        success: false,
        message: "Active room not found."
      });
    }

    // "cleaning" is a short, temporary state, so it must not block a booking
    // for a later date (the guest portal already behaves this way).
    if (
      existingRoom.status === "maintenance" ||
      existingRoom.status === "inactive"
    ) {
      return res.status(400).json({
        success: false,
        message: "This room is currently unavailable for booking."
      });
    }

    if (guestsCount > existingRoom.capacity) {
      return res.status(400).json({
        success: false,
        message: `This room can accommodate only ${existingRoom.capacity} guests.`
      });
    }

    const isAvailable = await checkRoomAvailability(
      existingRoom._id,
      dateResult.checkIn,
      dateResult.checkOut
    );

    if (!isAvailable) {
      return res.status(409).json({
        success: false,
        message: "This room is already reserved for the selected dates."
      });
    }

    const pricePerNight = existingRoom.pricePerNight;

    const totalAmount =
      pricePerNight * dateResult.numberOfNights;

    const allowedSources = [
      "website",
      "walk_in",
      "phone",
      "admin"
    ];

    const source = bookingSource || "admin";

    if (!allowedSources.includes(source)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking source."
      });
    }

    // Optional promo code applied by staff. The discount is calculated on the
    // server, the same way as for online bookings.
    let appliedCoupon = null;

    if (couponCode) {
      const check = await validateCoupon(couponCode, {
        subtotal: totalAmount,
        nights: dateResult.numberOfNights,
        guestId: existingGuest._id
      });

      if (!check.valid) {
        return res.status(400).json({
          success: false,
          message: check.message
        });
      }

      const redeemed = await redeemCoupon(check.coupon._id);

      if (!redeemed) {
        return res.status(400).json({
          success: false,
          message: "This promo code has reached its usage limit."
        });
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
        guest: existingGuest._id,
        room: existingRoom._id,
        checkInDate: dateResult.checkIn,
        checkOutDate: dateResult.checkOut,
        numberOfGuests: guestsCount,
        numberOfNights: dateResult.numberOfNights,
        pricePerNight,
        totalAmount: totalAmount - (appliedCoupon ? appliedCoupon.discount : 0),
        couponCode: appliedCoupon ? appliedCoupon.code : "",
        discountAmount: appliedCoupon ? appliedCoupon.discount : 0,
        specialRequests: specialRequests || "",
        bookingSource: source,
        status: "pending",
        createdBy: req.user ? req.user.id : null
      });
    } catch (bookingError) {
      if (appliedCoupon) await releaseCoupon(appliedCoupon.id).catch(() => {});
      throw bookingError;
    }

    const savedReservation = await Reservation.findById(
      reservation._id
    )
      .populate("guest", "name email phone")
      .populate("room", "roomNumber pricePerNight");

    return res.status(201).json({
      success: true,
      message: "Reservation created successfully.",
      reservation: savedReservation
    });

  } catch (error) {
    next(error);
  }
};

const getReservations = async (req, res, next) => {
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
      "confirmed",
      "checked_in",
      "checked_out",
      "cancelled",
      "no_show"
    ];

    if (req.query.status) {
      if (!allowedStatuses.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid reservation status."
        });
      }

      filter.status = req.query.status;
    }

    if (req.query.guest) {
      filter.guest = req.query.guest;
    }

    if (req.query.room) {
      filter.room = req.query.room;
    }

    if (req.query.checkInDate) {
      const date = new Date(req.query.checkInDate);

      if (Number.isNaN(date.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid check-in date filter."
        });
      }

      const nextDay = new Date(date);
      nextDay.setDate(nextDay.getDate() + 1);

      filter.checkInDate = {
        $gte: date,
        $lt: nextDay
      };
    }

    if (req.query.search) {
      const escapedSearch = req.query.search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.reservationNumber = {
        $regex: escapedSearch,
        $options: "i"
      };
    }

    const [reservations, totalReservations] = await Promise.all([
      Reservation.find(filter)
        .populate("guest", "name email phone")
        .populate("room", "roomNumber pricePerNight")
        .populate("createdBy", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      Reservation.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Reservations fetched successfully.",
      totalReservations,
      currentPage: page,
      totalPages: Math.ceil(totalReservations / limit),
      reservations
    });

  } catch (error) {
    next(error);
  }
};

const getReservationById = async (req, res, next) => {
  try {
    const reservation = await Reservation.findById(req.params.id)
      .populate("guest", "name email phone address nationality")
      .populate("room", "roomNumber roomType floor capacity pricePerNight")
      .populate("createdBy", "name email");

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: "Reservation not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Reservation details fetched successfully.",
      reservation
    });

  } catch (error) {
    next(error);
  }
};

const updateReservation = async (req, res, next) => {
  try {
    const reservation = await Reservation.findById(req.params.id);

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: "Reservation not found."
      });
    }

    if (!["pending", "confirmed"].includes(reservation.status)) {
      return res.status(400).json({
        success: false,
        message: "Only pending or confirmed reservations can be updated."
      });
    }

    const {
      guest,
      room,
      checkInDate,
      checkOutDate,
      numberOfGuests,
      specialRequests
    } = req.body;

    const guestId = guest || reservation.guest;
    const roomId = room || reservation.room;

    const newCheckInDate =
      checkInDate || reservation.checkInDate;

    const newCheckOutDate =
      checkOutDate || reservation.checkOutDate;

    const newGuestsCount =
      numberOfGuests !== undefined
        ? Number(numberOfGuests)
        : reservation.numberOfGuests;

    const dateResult = validateBookingDates(
      newCheckInDate,
      newCheckOutDate
    );

    if (!dateResult.valid) {
      return res.status(400).json({
        success: false,
        message: dateResult.message
      });
    }

    if (
      !Number.isInteger(newGuestsCount) ||
      newGuestsCount < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Number of guests must be at least 1."
      });
    }

    const policy = await getBookingPolicy();

    const policyError = validateBookingAgainstPolicy({
      checkIn: dateResult.checkIn,
      nights: dateResult.numberOfNights,
      policy,
      isGuestBooking: false
    });

    if (policyError) {
      return res.status(400).json({
        success: false,
        message: policyError
      });
    }

    const existingGuest = await Guest.findById(guestId);

    if (!existingGuest) {
      return res.status(404).json({
        success: false,
        message: "Guest not found."
      });
    }

    if (
      existingGuest.isBlocked &&
      String(existingGuest._id) !== String(reservation.guest)
    ) {
      return res.status(403).json({
        success: false,
        message: "This guest is blocked and cannot make reservations."
      });
    }

    const existingRoom = await Room.findById(roomId);

    if (!existingRoom || !existingRoom.isActive) {
      return res.status(404).json({
        success: false,
        message: "Active room not found."
      });
    }

    if (
      existingRoom.status === "maintenance" ||
      existingRoom.status === "inactive"
    ) {
      return res.status(400).json({
        success: false,
        message: "This room is currently unavailable."
      });
    }

    if (newGuestsCount > existingRoom.capacity) {
      return res.status(400).json({
        success: false,
        message: `This room can accommodate only ${existingRoom.capacity} guests.`
      });
    }

    const isAvailable = await checkRoomAvailability(
      existingRoom._id,
      dateResult.checkIn,
      dateResult.checkOut,
      reservation._id
    );

    if (!isAvailable) {
      return res.status(409).json({
        success: false,
        message: "This room is already reserved for the selected dates."
      });
    }

    const previousValues = {
      guest: reservation.guest,
      room: reservation.room,
      checkInDate: reservation.checkInDate,
      checkOutDate: reservation.checkOutDate,
      numberOfGuests: reservation.numberOfGuests,
      numberOfNights: reservation.numberOfNights,
      pricePerNight: reservation.pricePerNight,
      totalAmount: reservation.totalAmount,
      specialRequests: reservation.specialRequests
    };

    reservation.guest = existingGuest._id;
    reservation.room = existingRoom._id;
    reservation.checkInDate = dateResult.checkIn;
    reservation.checkOutDate = dateResult.checkOut;
    reservation.numberOfGuests = newGuestsCount;
    reservation.numberOfNights = dateResult.numberOfNights;

    reservation.pricePerNight = existingRoom.pricePerNight;

    reservation.totalAmount =
      existingRoom.pricePerNight * dateResult.numberOfNights;

    if (specialRequests !== undefined) {
      reservation.specialRequests = specialRequests;
    }

    await reservation.save();

    // Second look after saving: if another booking slipped in at the same
    // moment, put this reservation back exactly as it was.
    const clash = await Reservation.findOne({
      _id: { $ne: reservation._id },
      room: reservation.room,
      status: { $in: activeStatuses },
      checkInDate: { $lt: reservation.checkOutDate },
      checkOutDate: { $gt: reservation.checkInDate }
    }).select("_id");

    if (clash) {
      Object.assign(reservation, previousValues);
      await reservation.save();

      return res.status(409).json({
        success: false,
        message: "This room has just been reserved for the selected dates."
      });
    }

    const updatedReservation = await Reservation.findById(
      reservation._id
    )
      .populate("guest", "name email phone")
      .populate("room", "roomNumber pricePerNight");

    return res.status(200).json({
      success: true,
      message: "Reservation updated successfully.",
      reservation: updatedReservation
    });

  } catch (error) {
    next(error);
  }
};

const cancelReservation = async (req, res, next) => {
  try {
    const reservation = await Reservation.findById(req.params.id);

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: "Reservation not found."
      });
    }

    if (reservation.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Reservation is already cancelled."
      });
    }

    if (!["pending", "confirmed"].includes(reservation.status)) {
      return res.status(400).json({
        success: false,
        message: "This reservation cannot be cancelled at its current stage."
      });
    }

    const waiveFee = Boolean(req.body && req.body.waiveFee === true);

    if (waiveFee && !hasPermission(req.user, "reservations.waive_fee")) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to waive the cancellation fee."
      });
    }

    const policy = await getBookingPolicy();
    const terms = calculateCancellationTerms(reservation, policy);

    const finalFee = waiveFee ? 0 : terms.cancellationFee;

    reservation.status = "cancelled";
    reservation.cancelledAt = new Date();
    reservation.cancelledBy = req.user.id;
    reservation.cancellationFee = finalFee;

    await reservation.save();

    const { invoice, refundDue } = await applyCancellationToInvoice(
      reservation,
      finalFee,
      req.user.id
    );

    const cancelledGuest = await Guest.findById(reservation.guest).select(
      "email"
    );

    await notifyGuest(cancelledGuest, {
      title: "Reservation cancelled",
      message: `Your reservation ${reservation.reservationNumber} has been cancelled by the hotel.`,
      type: "reservation",
      relatedId: reservation._id,
      relatedModel: "Reservation"
    });

    return res.status(200).json({
      success: true,
      message:
        finalFee > 0
          ? `Reservation cancelled. A cancellation fee of ${finalFee} ${policy.currency} has been added to the invoice.`
          : "Reservation cancelled successfully.",
      reservation,
      invoice,
      refundDue,
      cancellation: {
        ...terms,
        cancellationFee: finalFee,
        feeWaived: waiveFee && terms.cancellationFee > 0
      }
    });
  } catch (error) {
    next(error);
  }
};

const confirmReservation = async (req, res, next) => {
  try {
    const reservation = await Reservation.findById(req.params.id);

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: "Reservation not found."
      });
    }

    if (reservation.status === "confirmed") {
      return res.status(400).json({
        success: false,
        message: "Reservation is already confirmed."
      });
    }

    if (reservation.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending reservations can be confirmed."
      });
    }

    reservation.status = "confirmed";

    await reservation.save();

    const confirmedReservation = await Reservation.findById(
      reservation._id
    )
      .populate("guest", "name email phone")
      .populate("room", "roomNumber pricePerNight");

    await notifyGuest(confirmedReservation.guest, {
      title: "Reservation confirmed",
      message: `Your reservation ${reservation.reservationNumber} has been confirmed.`,
      type: "reservation",
      relatedId: reservation._id,
      relatedModel: "Reservation"
    });

    // Confirmation email to the guest. A mail failure must never undo or
    // block the confirmation, so it is caught and reported in the response.
    let emailSent = false;

    if (confirmedReservation.guest && confirmedReservation.guest.email) {
      try {
        const policy = await getBookingPolicy();

        const { subject, html } = reservationConfirmationEmail({
          name: confirmedReservation.guest.name,
          reservationNumber: confirmedReservation.reservationNumber,
          roomNumber: confirmedReservation.room
            ? confirmedReservation.room.roomNumber
            : "-",
          checkInDate: confirmedReservation.checkInDate,
          checkOutDate: confirmedReservation.checkOutDate,
          numberOfNights: confirmedReservation.numberOfNights,
          numberOfGuests: confirmedReservation.numberOfGuests,
          totalAmount: confirmedReservation.totalAmount,
          currency: policy.currency,
          checkInTime: policy.checkInTime,
          checkOutTime: policy.checkOutTime,
          cancellationPolicy: policy.cancellationPolicy
        });

        await sendEmail({
          to: confirmedReservation.guest.email,
          subject,
          html
        });

        emailSent = true;
      } catch (mailError) {
        console.error(
          "Reservation confirmation email failed:",
          mailError.message
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: emailSent
        ? "Reservation confirmed and confirmation email sent to the guest."
        : "Reservation confirmed successfully.",
      emailSent,
      reservation: confirmedReservation
    });

  } catch (error) {
    next(error);
  }
};

const getCancellationTerms = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Reservation not found."
      });
    }

    const reservation = await Reservation.findById(req.params.id);

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: "Reservation not found."
      });
    }

    if (!["pending", "confirmed"].includes(reservation.status)) {
      return res.status(400).json({
        success: false,
        message: "Cancellation terms apply only to pending or confirmed reservations."
      });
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

const getRoomAvailability = async (req, res, next) => {
  try {
    const dateResult = validateBookingDates(
      req.query.checkInDate,
      req.query.checkOutDate
    );

    if (!dateResult.valid) {
      return res.status(400).json({
        success: false,
        message: dateResult.message
      });
    }

    const guests = Math.max(1, parseInt(req.query.guests, 10) || 1);

    const roomFilter = {
      isActive: true,
      capacity: { $gte: guests }
    };

    if (req.query.roomType) {
      if (!mongoose.Types.ObjectId.isValid(req.query.roomType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid room type ID."
        });
      }

      roomFilter.roomType = req.query.roomType;
    }

    const [rooms, bookedRoomIds] = await Promise.all([
      Room.find(roomFilter)
        .select("roomNumber roomType floor capacity pricePerNight status imageUrl")
        .populate("roomType", "name bedType")
        .sort({ roomNumber: 1 })
        .lean(),

      Reservation.find({
        status: { $in: activeStatuses },
        checkInDate: { $lt: dateResult.checkOut },
        checkOutDate: { $gt: dateResult.checkIn }
      }).distinct("room")
    ]);

    const bookedSet = new Set(bookedRoomIds.map(String));
    const outOfServiceStatuses = ["maintenance", "inactive"];

    const availableRooms = [];
    const unavailableRooms = [];

    rooms.forEach((room) => {
      if (bookedSet.has(String(room._id))) {
        unavailableRooms.push({ room, reason: "booked" });
      } else if (outOfServiceStatuses.includes(room.status)) {
        unavailableRooms.push({ room, reason: room.status });
      } else {
        availableRooms.push(room);
      }
    });

    return res.status(200).json({
      success: true,
      message: "Room availability fetched successfully.",
      checkInDate: dateResult.checkIn,
      checkOutDate: dateResult.checkOut,
      nights: dateResult.numberOfNights,
      guests,
      summary: {
        totalRooms: rooms.length,
        available: availableRooms.length,
        booked: unavailableRooms.filter((item) => item.reason === "booked").length,
        outOfService: unavailableRooms.filter((item) => item.reason !== "booked").length
      },
      availableRooms,
      unavailableRooms
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createReservation,
  getReservations,
  getReservationById,
  updateReservation,
  cancelReservation,
  confirmReservation,
  getCancellationTerms,
  getRoomAvailability
};