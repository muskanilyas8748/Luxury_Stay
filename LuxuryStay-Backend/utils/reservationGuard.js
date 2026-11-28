const Reservation = require("../models/Reservation");
const generateCode = require("./generateCode");

const ACTIVE_STATUSES = ["pending", "confirmed", "checked_in"];

/*
|--------------------------------------------------------------------------
| createReservationSafely
|--------------------------------------------------------------------------
| The normal flow checks "is the room free?" and then creates the booking.
| Two guests clicking Book at the same moment could both pass that check and
| end up with the same room. This helper closes the gap:
|
|   1. create the reservation
|   2. look again for ANY other active booking that overlaps it
|   3. if one exists, remove the new booking and answer with HTTP 409
|
| It also retries a few times if the random reservation number happens to
| collide with an existing one.
*/
const createReservationSafely = async (data) => {
  let reservation = null;
  let attempts = 0;

  while (!reservation) {
    attempts += 1;

    try {
      reservation = await Reservation.create(data);
    } catch (error) {
      const isNumberClash =
        error?.code === 11000 &&
        error?.keyValue &&
        Object.prototype.hasOwnProperty.call(error.keyValue, "reservationNumber");

      if (isNumberClash && attempts < 4) {
        data = { ...data, reservationNumber: generateCode("RES") };
        continue;
      }

      throw error;
    }
  }

  const clash = await Reservation.findOne({
    _id: { $ne: reservation._id },
    room: reservation.room,
    status: { $in: ACTIVE_STATUSES },
    checkInDate: { $lt: reservation.checkOutDate },
    checkOutDate: { $gt: reservation.checkInDate }
  }).select("_id");

  if (clash) {
    await Reservation.deleteOne({ _id: reservation._id });

    const error = new Error(
      "This room has just been reserved for the selected dates. Please choose another room."
    );
    error.name = "BookingConflictError";
    error.statusCode = 409;
    throw error;
  }

  return reservation;
};

module.exports = { createReservationSafely, ACTIVE_STATUSES };
