const Room = require("../models/Room");
const Reservation = require("../models/Reservation");
const { buildDays, computeDailyOccupancy } = require("../utils/occupancy");

const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_SPANS = [7, 14, 30];

const todayKey = () => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  )
    .toISOString()
    .slice(0, 10);
};

// GET /api/v1/calendar?from=YYYY-MM-DD&days=14
const getOccupancyCalendar = async (req, res, next) => {
  try {
    const from = req.query.from && DATE_RX.test(req.query.from) ? req.query.from : todayKey();
    const requested = parseInt(req.query.days, 10);
    const span = ALLOWED_SPANS.includes(requested) ? requested : 14;

    const days = buildDays(from, span);

    // Local-midnight window. The reservation check-in/out dates are stored as
    // dates, so overlapping means: checkIn < windowEnd AND checkOut > windowStart.
    const windowStart = new Date(`${days[0]}T00:00:00`);
    const windowEnd = new Date(`${days[days.length - 1]}T00:00:00`);
    windowEnd.setDate(windowEnd.getDate() + 1);

    const [rooms, reservations] = await Promise.all([
      Room.find({ isActive: true })
        .populate("roomType", "name")
        .select("roomNumber floor status pricePerNight capacity roomType")
        .sort({ floor: 1, roomNumber: 1 })
        .lean(),
      Reservation.find({
        status: { $in: ["pending", "confirmed", "checked_in", "checked_out"] },
        checkInDate: { $lt: windowEnd },
        checkOutDate: { $gt: windowStart }
      })
        .populate("guest", "name phone")
        .select(
          "reservationNumber room guest checkInDate checkOutDate status paymentStatus numberOfGuests totalAmount"
        )
        .lean()
    ]);

    const roomIds = new Set(rooms.map((room) => String(room._id)));

    const visible = reservations.filter(
      (reservation) => reservation.room && roomIds.has(String(reservation.room))
    );

    const occupancy = computeDailyOccupancy(days, rooms.length, visible);

    return res.status(200).json({
      success: true,
      from: days[0],
      to: days[days.length - 1],
      days,
      today: todayKey(),
      rooms,
      reservations: visible,
      occupancy,
      summary: {
        totalRooms: rooms.length,
        averageOccupancy: occupancy.length
          ? Math.round(
              occupancy.reduce((sum, day) => sum + day.percent, 0) / occupancy.length
            )
          : 0,
        peakOccupancy: occupancy.reduce((max, day) => Math.max(max, day.percent), 0),
        bookings: visible.length
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getOccupancyCalendar };
