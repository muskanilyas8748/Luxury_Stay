// Path: utils/reservationConfirmation.js
// Sends the guest notification + confirmation email for a confirmed
// reservation. Used when an online booking is auto-confirmed.
// It never throws: a mail or notification problem must not break the booking.
const Reservation = require("../models/Reservation");
const sendEmail = require("./sendEmail");
const { notifyGuest } = require("./notify");
const { reservationConfirmationEmail } = require("./emailTemplates");
const { getBookingPolicy } = require("./bookingPolicy");

const sendReservationConfirmation = async (reservationId) => {
  try {
    const reservation = await Reservation.findById(reservationId)
      .populate("guest", "name email phone")
      .populate("room", "roomNumber pricePerNight");

    if (!reservation) return false;

    await notifyGuest(reservation.guest, {
      title: "Reservation confirmed",
      message: `Your reservation ${reservation.reservationNumber} has been confirmed.`,
      type: "reservation",
      relatedId: reservation._id,
      relatedModel: "Reservation"
    });

    if (!reservation.guest || !reservation.guest.email) return false;

    const policy = await getBookingPolicy();

    const { subject, html } = reservationConfirmationEmail({
      name: reservation.guest.name,
      reservationNumber: reservation.reservationNumber,
      roomNumber: reservation.room ? reservation.room.roomNumber : "-",
      checkInDate: reservation.checkInDate,
      checkOutDate: reservation.checkOutDate,
      numberOfNights: reservation.numberOfNights,
      numberOfGuests: reservation.numberOfGuests,
      totalAmount: reservation.totalAmount,
      currency: policy.currency,
      checkInTime: policy.checkInTime,
      checkOutTime: policy.checkOutTime,
      cancellationPolicy: policy.cancellationPolicy
    });

    await sendEmail({ to: reservation.guest.email, subject, html });

    return true;
  } catch (error) {
    console.error("Reservation confirmation failed:", error.message);
    return false;
  }
};

module.exports = { sendReservationConfirmation };