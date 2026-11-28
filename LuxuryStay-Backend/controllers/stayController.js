// const Stay = require("../models/Stay");
// const Reservation = require("../models/Reservation");
// const Room = require("../models/Room");
// const Invoice = require("../models/Invoice");
// const { notifyRoles } = require("../utils/notify");
// const { createCleaningTask } = require("../utils/housekeepingAuto");
// const { getBookingPolicy } = require("../utils/bookingPolicy");
// const { hasPermission } = require("../utils/permissions");
// const {
//   getScheduledCheckIn,
//   getScheduledCheckOut,
//   hoursBetween
// } = require("../utils/stayTimes");

// const parseKeyInput = (keyNumber, keysIssued) => {
//   const number = String(keyNumber).trim();

//   if (!number || number.length > 50) {
//     return { error: "Key number must be 1 to 50 characters." };
//   }

//   const count = keysIssued === undefined ? 1 : Number(keysIssued);

//   if (!Number.isInteger(count) || count < 1 || count > 10) {
//     return { error: "Keys issued must be a whole number from 1 to 10." };
//   }

//   return { keyNumber: number, keysIssued: count };
// };

// const checkInGuest = async (req, res, next) => {
//   try {
//     const {
//       reservation,
//       numberOfGuests,
//       notes,
//       allowEarlyCheckIn,
//       keyNumber,
//       keysIssued
//     } = req.body;

//     if (!reservation) {
//       return res.status(400).json({
//         success: false,
//         message: "Reservation ID is required."
//       });
//     }

//     const existingReservation = await Reservation.findById(reservation);

//     if (!existingReservation) {
//       return res.status(404).json({
//         success: false,
//         message: "Reservation not found."
//       });
//     }

//     if (existingReservation.status !== "confirmed") {
//       return res.status(400).json({
//         success: false,
//         message: "Only confirmed reservations can be checked in."
//       });
//     }

//     const existingStay = await Stay.findOne({
//       reservation: existingReservation._id
//     });

//     if (existingStay) {
//       return res.status(409).json({
//         success: false,
//         message: "A stay record already exists for this reservation."
//       });
//     }

//     const guestsCount =
//       numberOfGuests !== undefined
//         ? Number(numberOfGuests)
//         : existingReservation.numberOfGuests;

//     if (
//       !Number.isInteger(guestsCount) ||
//       guestsCount < 1 ||
//       guestsCount > existingReservation.numberOfGuests
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid number of guests for this reservation."
//       });
//     }

//     const room = await Room.findById(existingReservation.room);

//     if (!room || !room.isActive) {
//       return res.status(404).json({
//         success: false,
//         message: "Reserved room is not available."
//       });
//     }

//     if (room.status !== "available" && room.status !== "reserved") {
//       return res.status(400).json({
//         success: false,
//         message: "Room is not ready for check-in."
//       });
//     }

//     const now = new Date();

//     const checkInDate = new Date(existingReservation.checkInDate);
//     const checkOutDate = new Date(existingReservation.checkOutDate);

//     if (now < checkInDate) {
//       return res.status(400).json({
//         success: false,
//         message: "Guest check-in date has not arrived yet."
//       });
//     }

//     if (now >= checkOutDate) {
//       return res.status(400).json({
//         success: false,
//         message: "Reservation checkout date has already passed."
//       });
//     }

//     const policy = await getBookingPolicy();
//     const scheduledCheckIn = getScheduledCheckIn(existingReservation, policy);
//     const isEarlyCheckIn = now < scheduledCheckIn;

//     if (isEarlyCheckIn) {
//       if (allowEarlyCheckIn !== true) {
//         return res.status(400).json({
//           success: false,
//           message: `Check-in starts at ${policy.checkInTime}. Send "allowEarlyCheckIn": true to check in earlier.`,
//           checkInTime: policy.checkInTime,
//           hoursEarly: hoursBetween(scheduledCheckIn, now)
//         });
//       }

//       if (!hasPermission(req.user, "stays.override_time")) {
//         return res.status(403).json({
//           success: false,
//           message: "You do not have permission to check a guest in before the check-in time."
//         });
//       }
//     }

//     let keyData = {};

//     if (keyNumber !== undefined && keyNumber !== null && keyNumber !== "") {
//       const keyResult = parseKeyInput(keyNumber, keysIssued);

//       if (keyResult.error) {
//         return res.status(400).json({
//           success: false,
//           message: keyResult.error
//         });
//       }

//       keyData = {
//         keyNumber: keyResult.keyNumber,
//         keysIssued: keyResult.keysIssued,
//         keyIssuedAt: now,
//         keyIssuedBy: req.user.id
//       };
//     }

//     const activeStay = await Stay.findOne({
//       room: room._id,
//       status: "checked_in"
//     });

//     if (activeStay) {
//       return res.status(409).json({
//         success: false,
//         message: "Another guest is already staying in this room."
//       });
//     }

//     const stay = await Stay.create({
//       reservation: existingReservation._id,
//       guest: existingReservation.guest,
//       room: room._id,
//       actualCheckIn: now,
//       numberOfGuests: guestsCount,
//       status: "checked_in",
//       earlyCheckIn: isEarlyCheckIn,
//       checkedInBy: req.user.id,
//       notes: notes || "",
//       ...keyData
//     });

//     existingReservation.status = "checked_in";
//     await existingReservation.save();

//     room.status = "occupied";
//     await room.save();

//     const savedStay = await Stay.findById(stay._id)
//       .populate("reservation", "reservationNumber checkInDate checkOutDate totalAmount")
//       .populate("guest", "name email phone")
//       .populate("room", "roomNumber floor")
//       .populate("checkedInBy", "name");

//     return res.status(201).json({
//       success: true,
//       message: "Guest checked in successfully.",
//       stay: savedStay
//     });

//   } catch (error) {
//     next(error);
//   }
// };

// const checkOutGuest = async (req, res, next) => {
//   try {
//     const stay = await Stay.findById(req.params.id);

//     if (!stay) {
//       return res.status(404).json({
//         success: false,
//         message: "Stay record not found."
//       });
//     }

//     if (stay.status !== "checked_in") {
//       return res.status(400).json({
//         success: false,
//         message: "Only checked-in guests can be checked out."
//       });
//     }

//     const room = await Room.findById(stay.room);

//     if (!room) {
//       return res.status(404).json({
//         success: false,
//         message: "Room not found."
//       });
//     }

//     const reservation = await Reservation.findById(stay.reservation);

//     if (!reservation) {
//       return res.status(404).json({
//         success: false,
//         message: "Reservation record not found."
//       });
//     }

//     const invoice = await Invoice.findOne({
//       reservation: reservation._id,
//       status: { $ne: "cancelled" }
//     });

//     const allowUnpaid = req.body.allowUnpaid === true;

//     if (!allowUnpaid) {
//       if (!invoice) {
//         return res.status(400).json({
//           success: false,
//           message:
//             "Generate the invoice and collect payment before checking the guest out."
//         });
//       }

//       if (invoice.dueAmount > 0) {
//         return res.status(400).json({
//           success: false,
//           message: `Outstanding balance of ${invoice.dueAmount} must be paid before check-out.`,
//           dueAmount: invoice.dueAmount,
//           invoiceId: invoice._id
//         });
//       }
//     } else if (!hasPermission(req.user, "invoices.edit")) {
//       return res.status(403).json({
//         success: false,
//         message: "You do not have permission to check a guest out with an unpaid balance."
//       });
//     }

//     const now = new Date();

//     const policy = await getBookingPolicy();
//     const scheduledCheckOut = getScheduledCheckOut(reservation, policy);
//     const isLateCheckOut = now > scheduledCheckOut;
//     const hoursLate = isLateCheckOut
//       ? hoursBetween(now, scheduledCheckOut)
//       : 0;

//     stay.actualCheckOut = now;
//     stay.lateCheckOut = isLateCheckOut;
//     stay.status = "checked_out";
//     stay.checkedOutBy = req.user.id;

//     if (req.body.notes !== undefined) {
//       stay.notes = req.body.notes;
//     }

//     await stay.save();

//     reservation.status = "checked_out";
//     await reservation.save();

//     room.status = "cleaning";
//     await room.save();

//     await createCleaningTask({
//       room,
//       createdBy: req.user.id,
//       taskType: "room_cleaning",
//       priority: isLateCheckOut ? "high" : "medium",
//       description: `Check-out cleaning after stay ${reservation.reservationNumber}.`
//     });

//     await notifyRoles(["manager"], {
//       title: "Guest checked out",
//       message: `Room ${room.roomNumber} was checked out (${reservation.reservationNumber}).`,
//       type: "reservation",
//       relatedId: reservation._id,
//       relatedModel: "Reservation"
//     });

//     const savedStay = await Stay.findById(stay._id)
//       .populate("reservation", "reservationNumber")
//       .populate("guest", "name email phone")
//       .populate("room", "roomNumber")
//       .populate("checkedInBy", "name")
//       .populate("checkedOutBy", "name");

//     return res.status(200).json({
//       success: true,
//       message: isLateCheckOut
//         ? `Guest checked out ${hoursLate} hour(s) after the ${policy.checkOutTime} check-out time. Room is now marked for cleaning.`
//         : "Guest checked out successfully. Room is now marked for cleaning.",
//       lateCheckOut: isLateCheckOut,
//       hoursLate,
//       stay: savedStay
//     });

//   } catch (error) {
//     next(error);
//   }
// };

// const getStays = async (req, res, next) => {
//   try {
//     const page = Math.max(
//       1,
//       parseInt(req.query.page, 10) || 1
//     );

//     const limit = Math.min(
//       100,
//       Math.max(1, parseInt(req.query.limit, 10) || 10)
//     );

//     const skip = (page - 1) * limit;

//     const filter = {};

//     const allowedStatuses = [
//       "scheduled",
//       "checked_in",
//       "checked_out",
//       "cancelled"
//     ];

//     if (req.query.status) {
//       if (!allowedStatuses.includes(req.query.status)) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid stay status."
//         });
//       }

//       filter.status = req.query.status;
//     }

//     if (req.query.guest) {
//       filter.guest = req.query.guest;
//     }

//     if (req.query.room) {
//       filter.room = req.query.room;
//     }

//     if (req.query.reservation) {
//       filter.reservation = req.query.reservation;
//     }

//     const [stays, totalStays] = await Promise.all([
//       Stay.find(filter)
//         .populate("reservation", "reservationNumber checkInDate checkOutDate")
//         .populate("guest", "name email phone")
//         .populate("room", "roomNumber floor")
//         .populate("checkedInBy", "name")
//         .populate("checkedOutBy", "name")
//         .sort({ createdAt: -1 })
//         .skip(skip)
//         .limit(limit),

//       Stay.countDocuments(filter)
//     ]);

//     return res.status(200).json({
//       success: true,
//       message: "Stays fetched successfully.",
//       totalStays,
//       currentPage: page,
//       totalPages: Math.ceil(totalStays / limit),
//       stays
//     });

//   } catch (error) {
//     next(error);
//   }
// };

// const getStayById = async (req, res, next) => {
//   try {
//     const stay = await Stay.findById(req.params.id)
//       .populate("reservation", "reservationNumber checkInDate checkOutDate totalAmount")
//       .populate("guest", "name email phone address")
//       .populate("room", "roomNumber floor pricePerNight")
//       .populate("checkedInBy", "name email")
//       .populate("checkedOutBy", "name email");

//     if (!stay) {
//       return res.status(404).json({
//         success: false,
//         message: "Stay record not found."
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       message: "Stay details fetched successfully.",
//       stay
//     });

//   } catch (error) {
//     next(error);
//   }
// };

// const issueKey = async (req, res, next) => {
//   try {
//     const stay = await Stay.findById(req.params.id);

//     if (!stay) {
//       return res.status(404).json({
//         success: false,
//         message: "Stay record not found."
//       });
//     }

//     if (stay.status !== "checked_in") {
//       return res.status(400).json({
//         success: false,
//         message: "Keys can only be issued to a checked-in guest."
//       });
//     }

//     const keyResult = parseKeyInput(req.body.keyNumber, req.body.keysIssued);

//     if (keyResult.error) {
//       return res.status(400).json({
//         success: false,
//         message: keyResult.error
//       });
//     }

//     stay.keyNumber = keyResult.keyNumber;
//     stay.keysIssued = keyResult.keysIssued;
//     stay.keyIssuedAt = new Date();
//     stay.keyIssuedBy = req.user.id;
//     stay.keyReturnedAt = null;

//     await stay.save();

//     return res.status(200).json({
//       success: true,
//       message: "Room key issued successfully.",
//       stay
//     });
//   } catch (error) {
//     next(error);
//   }
// };

// const returnKey = async (req, res, next) => {
//   try {
//     const stay = await Stay.findById(req.params.id);

//     if (!stay) {
//       return res.status(404).json({
//         success: false,
//         message: "Stay record not found."
//       });
//     }

//     if (!stay.keysIssued || stay.keyReturnedAt) {
//       return res.status(400).json({
//         success: false,
//         message: "There is no issued key to return for this stay."
//       });
//     }

//     stay.keyReturnedAt = new Date();

//     await stay.save();

//     return res.status(200).json({
//       success: true,
//       message: "Room key marked as returned.",
//       stay
//     });
//   } catch (error) {
//     next(error);
//   }
// };

// const updateStay = async (req, res, next) => {
//   try {
//     const stay = await Stay.findById(req.params.id);

//     if (!stay) {
//       return res.status(404).json({
//         success: false,
//         message: "Stay record not found."
//       });
//     }

//     if (req.body.notes !== undefined) {
//       if (typeof req.body.notes !== "string") {
//         return res.status(400).json({
//           success: false,
//           message: "Notes must be a text value."
//         });
//       }

//       stay.notes = req.body.notes;
//     }

//     await stay.save();

//     return res.status(200).json({
//       success: true,
//       message: "Stay updated successfully.",
//       stay
//     });

//   } catch (error) {
//     next(error);
//   }
// };

// module.exports = {
//   checkInGuest,
//   checkOutGuest,
//   getStays,
//   getStayById,
//   updateStay,
//   issueKey,
//   returnKey
// };



const Stay = require("../models/Stay");
const Reservation = require("../models/Reservation");
const Room = require("../models/Room");
const Invoice = require("../models/Invoice");
const { notifyRoles } = require("../utils/notify");
const { createCleaningTask } = require("../utils/housekeepingAuto");
const { getBookingPolicy } = require("../utils/bookingPolicy");
const { hasPermission } = require("../utils/permissions");
const {
  getScheduledCheckIn,
  getScheduledCheckOut,
  hoursBetween
} = require("../utils/stayTimes");

const parseKeyInput = (keyNumber, keysIssued) => {
  const number = String(keyNumber).trim();

  if (!number || number.length > 50) {
    return { error: "Key number must be 1 to 50 characters." };
  }

  const count = keysIssued === undefined ? 1 : Number(keysIssued);

  if (!Number.isInteger(count) || count < 1 || count > 10) {
    return { error: "Keys issued must be a whole number from 1 to 10." };
  }

  return { keyNumber: number, keysIssued: count };
};

/*
|--------------------------------------------------------------------------
| HOTEL LOCAL DATE HELPER
|--------------------------------------------------------------------------
| Converts a date/time into the hotel's local calendar date.
| HOTEL_UTC_OFFSET_MINUTES=300 means Pakistan Standard Time (UTC+5).
|
| This avoids UTC midnight issues where Pakistan local midnight
| is still the previous date in UTC.
*/

const getHotelDateKey = (value) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const configuredOffset = Number(
    process.env.HOTEL_UTC_OFFSET_MINUTES || 0
  );

  const offsetMinutes = Number.isFinite(configuredOffset)
    ? configuredOffset
    : 0;

  const hotelDate = new Date(
    date.getTime() + offsetMinutes * 60 * 1000
  );

  return [
    hotelDate.getUTCFullYear(),
    String(hotelDate.getUTCMonth() + 1).padStart(2, "0"),
    String(hotelDate.getUTCDate()).padStart(2, "0")
  ].join("-");
};


/*
|--------------------------------------------------------------------------
| CHECK IN GUEST
|--------------------------------------------------------------------------
*/

const checkInGuest = async (req, res, next) => {
  try {
    const {
      reservation,
      numberOfGuests,
      notes,
      allowEarlyCheckIn,
      keyNumber,
      keysIssued
    } = req.body;

    if (!reservation) {
      return res.status(400).json({
        success: false,
        message: "Reservation ID is required."
      });
    }

    const existingReservation = await Reservation.findById(reservation);

    if (!existingReservation) {
      return res.status(404).json({
        success: false,
        message: "Reservation not found."
      });
    }

    if (existingReservation.status !== "confirmed") {
      return res.status(400).json({
        success: false,
        message: "Only confirmed reservations can be checked in."
      });
    }

    const existingStay = await Stay.findOne({
      reservation: existingReservation._id
    });

    if (existingStay) {
      return res.status(409).json({
        success: false,
        message: "A stay record already exists for this reservation."
      });
    }

    const guestsCount =
      numberOfGuests !== undefined
        ? Number(numberOfGuests)
        : existingReservation.numberOfGuests;

    if (
      !Number.isInteger(guestsCount) ||
      guestsCount < 1 ||
      guestsCount > existingReservation.numberOfGuests
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid number of guests for this reservation."
      });
    }

    const room = await Room.findById(existingReservation.room);

    if (!room || !room.isActive) {
      return res.status(404).json({
        success: false,
        message: "Reserved room is not available."
      });
    }

    if (room.status !== "available" && room.status !== "reserved") {
      return res.status(400).json({
        success: false,
        message: "Room is not ready for check-in."
      });
    }

    const now = new Date();

    /*
    |--------------------------------------------------------------------------
    | DATE VALIDATION FIX
    |--------------------------------------------------------------------------
    | Compare hotel-local calendar dates instead of comparing raw UTC
    | timestamps. This allows the reservation date to become valid at
    | 12:00 AM Pakistan time rather than waiting for UTC midnight.
    */

    const todayKey = getHotelDateKey(now);

    const checkInKey = getHotelDateKey(
      existingReservation.checkInDate
    );

    const checkOutKey = getHotelDateKey(
      existingReservation.checkOutDate
    );

    if (!todayKey || !checkInKey || !checkOutKey) {
      return res.status(400).json({
        success: false,
        message: "Invalid reservation date."
      });
    }

    if (todayKey < checkInKey) {
      return res.status(400).json({
        success: false,
        message: "Guest check-in date has not arrived yet."
      });
    }

    if (todayKey >= checkOutKey) {
      return res.status(400).json({
        success: false,
        message: "Reservation checkout date has already passed."
      });
    }

    /*
    |--------------------------------------------------------------------------
    | CHECK-IN TIME POLICY
    |--------------------------------------------------------------------------
    | The date can be valid at 12 AM, but the hotel's configured check-in
    | time still applies. Early check-in requires the existing permission.
    */

    const policy = await getBookingPolicy();

    const scheduledCheckIn = getScheduledCheckIn(
      existingReservation,
      policy
    );

    const isEarlyCheckIn = now < scheduledCheckIn;

    if (isEarlyCheckIn) {
      if (allowEarlyCheckIn !== true) {
        return res.status(400).json({
          success: false,
          message: `Check-in starts at ${policy.checkInTime}. Send "allowEarlyCheckIn": true to check in earlier.`,
          checkInTime: policy.checkInTime,
          hoursEarly: hoursBetween(scheduledCheckIn, now)
        });
      }

      if (!hasPermission(req.user, "stays.override_time")) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to check a guest in before the check-in time."
        });
      }
    }

    let keyData = {};

    if (keyNumber !== undefined && keyNumber !== null && keyNumber !== "") {
      const keyResult = parseKeyInput(keyNumber, keysIssued);

      if (keyResult.error) {
        return res.status(400).json({
          success: false,
          message: keyResult.error
        });
      }

      keyData = {
        keyNumber: keyResult.keyNumber,
        keysIssued: keyResult.keysIssued,
        keyIssuedAt: now,
        keyIssuedBy: req.user.id
      };
    }

    const activeStay = await Stay.findOne({
      room: room._id,
      status: "checked_in"
    });

    if (activeStay) {
      return res.status(409).json({
        success: false,
        message: "Another guest is already staying in this room."
      });
    }

    const stay = await Stay.create({
      reservation: existingReservation._id,
      guest: existingReservation.guest,
      room: room._id,
      actualCheckIn: now,
      numberOfGuests: guestsCount,
      status: "checked_in",
      earlyCheckIn: isEarlyCheckIn,
      checkedInBy: req.user.id,
      notes: notes || "",
      ...keyData
    });

    existingReservation.status = "checked_in";
    await existingReservation.save();

    room.status = "occupied";
    await room.save();

    const savedStay = await Stay.findById(stay._id)
      .populate(
        "reservation",
        "reservationNumber checkInDate checkOutDate totalAmount"
      )
      .populate("guest", "name email phone")
      .populate("room", "roomNumber floor")
      .populate("checkedInBy", "name");

    return res.status(201).json({
      success: true,
      message: "Guest checked in successfully.",
      stay: savedStay
    });

  } catch (error) {
    next(error);
  }
};


/*
|--------------------------------------------------------------------------
| CHECK OUT GUEST
|--------------------------------------------------------------------------
*/

const checkOutGuest = async (req, res, next) => {
  try {
    const stay = await Stay.findById(req.params.id);

    if (!stay) {
      return res.status(404).json({
        success: false,
        message: "Stay record not found."
      });
    }

    if (stay.status !== "checked_in") {
      return res.status(400).json({
        success: false,
        message: "Only checked-in guests can be checked out."
      });
    }

    const room = await Room.findById(stay.room);

    if (!room) {
      return res.status(404).json({
        success: false,
        message: "Room not found."
      });
    }

    const reservation = await Reservation.findById(stay.reservation);

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: "Reservation record not found."
      });
    }

    const invoice = await Invoice.findOne({
      reservation: reservation._id,
      status: { $ne: "cancelled" }
    });

    const allowUnpaid = req.body.allowUnpaid === true;

    if (!allowUnpaid) {
      if (!invoice) {
        return res.status(400).json({
          success: false,
          message:
            "Generate the invoice and collect payment before checking the guest out."
        });
      }

      if (invoice.dueAmount > 0) {
        return res.status(400).json({
          success: false,
          message: `Outstanding balance of ${invoice.dueAmount} must be paid before check-out.`,
          dueAmount: invoice.dueAmount,
          invoiceId: invoice._id
        });
      }
    } else if (!hasPermission(req.user, "invoices.edit")) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to check a guest out with an unpaid balance."
      });
    }

    const now = new Date();

    const policy = await getBookingPolicy();

    const scheduledCheckOut = getScheduledCheckOut(
      reservation,
      policy
    );

    const isLateCheckOut = now > scheduledCheckOut;

    const hoursLate = isLateCheckOut
      ? hoursBetween(now, scheduledCheckOut)
      : 0;

    stay.actualCheckOut = now;
    stay.lateCheckOut = isLateCheckOut;
    stay.status = "checked_out";
    stay.checkedOutBy = req.user.id;

    if (req.body.notes !== undefined) {
      stay.notes = req.body.notes;
    }

    await stay.save();

    reservation.status = "checked_out";
    await reservation.save();

    room.status = "cleaning";
    await room.save();

    await createCleaningTask({
      room,
      createdBy: req.user.id,
      taskType: "room_cleaning",
      priority: isLateCheckOut ? "high" : "medium",
      description: `Check-out cleaning after stay ${reservation.reservationNumber}.`
    });

    await notifyRoles(["manager"], {
      title: "Guest checked out",
      message: `Room ${room.roomNumber} was checked out (${reservation.reservationNumber}).`,
      type: "reservation",
      relatedId: reservation._id,
      relatedModel: "Reservation"
    });

    const savedStay = await Stay.findById(stay._id)
      .populate("reservation", "reservationNumber")
      .populate("guest", "name email phone")
      .populate("room", "roomNumber")
      .populate("checkedInBy", "name")
      .populate("checkedOutBy", "name");

    return res.status(200).json({
      success: true,
      message: isLateCheckOut
        ? `Guest checked out ${hoursLate} hour(s) after the ${policy.checkOutTime} check-out time. Room is now marked for cleaning.`
        : "Guest checked out successfully. Room is now marked for cleaning.",
      lateCheckOut: isLateCheckOut,
      hoursLate,
      stay: savedStay
    });

  } catch (error) {
    next(error);
  }
};


/*
|--------------------------------------------------------------------------
| GET ALL STAYS
|--------------------------------------------------------------------------
*/

const getStays = async (req, res, next) => {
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
      "scheduled",
      "checked_in",
      "checked_out",
      "cancelled"
    ];

    if (req.query.status) {
      if (!allowedStatuses.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid stay status."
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

    if (req.query.reservation) {
      filter.reservation = req.query.reservation;
    }

    const [stays, totalStays] = await Promise.all([
      Stay.find(filter)
        .populate(
          "reservation",
          "reservationNumber checkInDate checkOutDate"
        )
        .populate("guest", "name email phone")
        .populate("room", "roomNumber floor")
        .populate("checkedInBy", "name")
        .populate("checkedOutBy", "name")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      Stay.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Stays fetched successfully.",
      totalStays,
      currentPage: page,
      totalPages: Math.ceil(totalStays / limit),
      stays
    });

  } catch (error) {
    next(error);
  }
};


/*
|--------------------------------------------------------------------------
| GET STAY BY ID
|--------------------------------------------------------------------------
*/

const getStayById = async (req, res, next) => {
  try {
    const stay = await Stay.findById(req.params.id)
      .populate(
        "reservation",
        "reservationNumber checkInDate checkOutDate totalAmount"
      )
      .populate("guest", "name email phone address")
      .populate("room", "roomNumber floor pricePerNight")
      .populate("checkedInBy", "name email")
      .populate("checkedOutBy", "name email");

    if (!stay) {
      return res.status(404).json({
        success: false,
        message: "Stay record not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Stay details fetched successfully.",
      stay
    });

  } catch (error) {
    next(error);
  }
};


/*
|--------------------------------------------------------------------------
| ISSUE ROOM KEY
|--------------------------------------------------------------------------
*/

const issueKey = async (req, res, next) => {
  try {
    const stay = await Stay.findById(req.params.id);

    if (!stay) {
      return res.status(404).json({
        success: false,
        message: "Stay record not found."
      });
    }

    if (stay.status !== "checked_in") {
      return res.status(400).json({
        success: false,
        message: "Keys can only be issued to a checked-in guest."
      });
    }

    const keyResult = parseKeyInput(
      req.body.keyNumber,
      req.body.keysIssued
    );

    if (keyResult.error) {
      return res.status(400).json({
        success: false,
        message: keyResult.error
      });
    }

    stay.keyNumber = keyResult.keyNumber;
    stay.keysIssued = keyResult.keysIssued;
    stay.keyIssuedAt = new Date();
    stay.keyIssuedBy = req.user.id;
    stay.keyReturnedAt = null;

    await stay.save();

    return res.status(200).json({
      success: true,
      message: "Room key issued successfully.",
      stay
    });

  } catch (error) {
    next(error);
  }
};


/*
|--------------------------------------------------------------------------
| RETURN ROOM KEY
|--------------------------------------------------------------------------
*/

const returnKey = async (req, res, next) => {
  try {
    const stay = await Stay.findById(req.params.id);

    if (!stay) {
      return res.status(404).json({
        success: false,
        message: "Stay record not found."
      });
    }

    if (!stay.keysIssued || stay.keyReturnedAt) {
      return res.status(400).json({
        success: false,
        message: "There is no issued key to return for this stay."
      });
    }

    stay.keyReturnedAt = new Date();

    await stay.save();

    return res.status(200).json({
      success: true,
      message: "Room key marked as returned.",
      stay
    });

  } catch (error) {
    next(error);
  }
};


/*
|--------------------------------------------------------------------------
| UPDATE STAY
|--------------------------------------------------------------------------
*/

const updateStay = async (req, res, next) => {
  try {
    const stay = await Stay.findById(req.params.id);

    if (!stay) {
      return res.status(404).json({
        success: false,
        message: "Stay record not found."
      });
    }

    if (req.body.notes !== undefined) {
      if (typeof req.body.notes !== "string") {
        return res.status(400).json({
          success: false,
          message: "Notes must be a text value."
        });
      }

      stay.notes = req.body.notes;
    }

    await stay.save();

    return res.status(200).json({
      success: true,
      message: "Stay updated successfully.",
      stay
    });

  } catch (error) {
    next(error);
  }
};


/*
|--------------------------------------------------------------------------
| EXPORTS
|--------------------------------------------------------------------------
*/

module.exports = {
  checkInGuest,
  checkOutGuest,
  getStays,
  getStayById,
  updateStay,
  issueKey,
  returnKey
};