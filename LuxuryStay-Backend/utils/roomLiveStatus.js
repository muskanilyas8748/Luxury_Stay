const Reservation = require("../models/Reservation");
const Room = require("../models/Room");

/**
 * A room's stored `status` only describes its physical state (available,
 * cleaning, maintenance, occupied...). A booking never changes it, so a room
 * that is booked for today would still read "available".
 *
 * `liveStatus` is the status the room really has TODAY (hotel time zone):
 *
 *   inactive / maintenance / cleaning / occupied  -> as stored
 *   checked-in reservation covers today           -> occupied
 *   pending/confirmed reservation covers today    -> reserved
 *   anything else                                 -> available
 *
 * The stored `status` is never touched or overwritten.
 */

const LIVE_STATUS_ORDER = [
  "available",
  "reserved",
  "occupied",
  "cleaning",
  "maintenance",
  "inactive"
];

const KEEP_AS_STORED = ["inactive", "maintenance", "cleaning", "occupied"];

const hotelToday = () => {
  const zone = process.env.HOTEL_TIMEZONE || "Asia/Karachi";
  let day;

  try {
    day = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());
  } catch {
    day = new Date().toISOString().slice(0, 10);
  }

  return new Date(`${day}T00:00:00.000Z`);
};

/** Map of roomId -> "reserved" | "occupied" for bookings that cover today. */
const getLiveBookingMap = async (roomIds = null) => {
  const today = hotelToday();

  const filter = {
    status: { $in: ["pending", "confirmed", "checked_in"] },
    checkInDate: { $lte: today },
    checkOutDate: { $gt: today }
  };

  if (roomIds) filter.room = { $in: roomIds };

  const rows = await Reservation.find(filter).select("room status").lean();

  const map = new Map();

  rows.forEach((row) => {
    const key = String(row.room);

    if (row.status === "checked_in") {
      map.set(key, "occupied");
    } else if (map.get(key) !== "occupied") {
      map.set(key, "reserved");
    }
  });

  return map;
};

const resolveLiveStatus = (room, map) => {
  const stored = room.status || "available";

  if (room.isActive === false) return "inactive";
  if (KEEP_AS_STORED.includes(stored)) return stored;

  const booked = map.get(String(room._id));

  if (booked) return booked;

  return stored === "reserved" ? "reserved" : "available";
};

/** Returns plain objects: the room plus `liveStatus`. */
const attachLiveStatus = async (rooms) => {
  const list = (Array.isArray(rooms) ? rooms : []).map((room) =>
    typeof room.toObject === "function" ? room.toObject() : room
  );

  if (list.length === 0) return list;

  const map = await getLiveBookingMap(list.map((room) => room._id));

  return list.map((room) => ({
    ...room,
    liveStatus: resolveLiveStatus(room, map)
  }));
};

/** Counts of every status across all active rooms (and optionally per room type). */
const countLiveStatuses = async () => {
  const rooms = await Room.find({ isActive: true })
    .select("status isActive roomType")
    .populate("roomType", "name")
    .lean();

  const map = await getLiveBookingMap();

  const counts = Object.fromEntries(LIVE_STATUS_ORDER.map((s) => [s, 0]));
  const byType = new Map();

  rooms.forEach((room) => {
    const live = resolveLiveStatus(room, map);

    counts[live] += 1;

    const name = room.roomType?.name ?? null;
    const row = byType.get(name) ?? { _id: name, totalRooms: 0, occupiedRooms: 0 };

    row.totalRooms += 1;
    if (live === "occupied") row.occupiedRooms += 1;

    byType.set(name, row);
  });

  return { counts, total: rooms.length, byType: [...byType.values()] };
};

/** Mongo filter for a status chosen in a list screen, so "reserved" finds booked-today rooms. */
const liveStatusFilter = async (status) => {
  if (!["available", "reserved", "occupied"].includes(status)) {
    return { status };
  }

  const map = await getLiveBookingMap();

  const reservedIds = [];
  const occupiedIds = [];

  map.forEach((value, id) => {
    (value === "occupied" ? occupiedIds : reservedIds).push(id);
  });

  if (status === "available") {
    return {
      status: "available",
      _id: { $nin: [...reservedIds, ...occupiedIds] }
    };
  }

  if (status === "reserved") {
    return {
      $or: [
        { status: "reserved" },
        { status: "available", _id: { $in: reservedIds } }
      ]
    };
  }

  return {
    $or: [
      { status: "occupied" },
      { status: "available", _id: { $in: occupiedIds } }
    ]
  };
};

module.exports = {
  LIVE_STATUS_ORDER,
  getLiveBookingMap,
  resolveLiveStatus,
  attachLiveStatus,
  countLiveStatuses,
  liveStatusFilter
};