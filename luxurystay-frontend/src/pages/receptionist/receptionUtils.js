import api from "../../api/axiosInstance";
import { hasPermission } from "../../utils/permissions";

/* ==========================================================================
   Reception desk: API layer + helpers.
   Every call below matches the LuxuryStay backend routes:
     /guests  /reservations  /stays  /front-desk  /invoices  /payments
     /rooms   /housekeeping  /maintenance  /services
   ========================================================================== */

const unwrap = (promise) => promise.then((response) => response.data);

export const idOf = (row) => row?._id ?? row?.id ?? "";
export const refId = (value) =>
  value && typeof value === "object" ? idOf(value) : (value ?? "");

/** Reads every page of a list endpoint (the backend allows at most 100 rows per page). */
export const fetchAll = async (url, key, params = {}) => {
  const rows = [];
  let page = 1;
  let pages;

  do {
    const data = await unwrap(
      api.get(url, {
        params: { ...params, page, limit: 100 },
      })
    );

    if (Array.isArray(data?.[key])) {
      rows.push(...data[key]);
    }

    pages =
      Number(data?.totalPages ?? data?.pagination?.totalPages ?? 1) || 1;

    page += 1;
  } while (page <= pages && page <= 30);

  return rows;
};

export const deskApi = {
  /* ----- lists ----- */
  reservations: (params) => fetchAll("/reservations", "reservations", params),
  rooms: (params) => fetchAll("/rooms", "rooms", params),
  guests: (params) => fetchAll("/guests", "guests", params),
  invoices: (params) => fetchAll("/invoices", "invoices", params),
  payments: (params) => fetchAll("/payments", "payments", params),
  stays: (params) => fetchAll("/stays", "stays", params),
  services: (params) => fetchAll("/services", "requests", params),
  guestsPage: (params) => unwrap(api.get("/guests", { params })),

  /* ----- guests ----- */
  guestById: (id) => unwrap(api.get(`/guests/${id}`)),
  createGuest: (payload) => unwrap(api.post("/guests", payload)),
  updateGuest: (id, payload) => unwrap(api.put(`/guests/${id}`, payload)),
  guestHistory: (id) => unwrap(api.get(`/front-desk/guests/${id}/history`)),

  /* ----- reservations ----- */
  availability: (params) =>
    unwrap(api.get("/reservations/availability", { params })),
  createReservation: (payload) => unwrap(api.post("/reservations", payload)),
  updateReservation: (id, payload) =>
    unwrap(api.put(`/reservations/${id}`, payload)),
  confirmReservation: (id) =>
    unwrap(api.patch(`/reservations/${id}/confirm`)),
  cancelReservation: (id) =>
    unwrap(api.patch(`/reservations/${id}/cancel`, {})),
  cancellationTerms: (id) =>
    unwrap(api.get(`/reservations/${id}/cancellation-terms`)),
  assignRoom: (id, room) =>
    unwrap(
      api.patch(`/front-desk/reservations/${id}/assign-room`, { room })
    ),

  /* ----- stays: check-in / check-out / keys ----- */
  checkIn: (payload) => unwrap(api.post("/front-desk/check-in", payload)),
  checkoutSummary: (stayId) =>
    unwrap(api.get(`/front-desk/stays/${stayId}/checkout-summary`)),
  checkOut: (stayId, body = {}) =>
    unwrap(api.post(`/stays/check-out/${stayId}`, body)),
  issueKey: (stayId, body) =>
    unwrap(api.patch(`/stays/${stayId}/key`, body)),
  returnKey: (stayId) =>
    unwrap(api.patch(`/stays/${stayId}/key/return`, {})),
  updateStay: (stayId, body) =>
    unwrap(api.put(`/stays/${stayId}`, body)),

  /* ----- billing ----- */
  billPreview: (reservationId, params) =>
    unwrap(
      api.get(`/front-desk/billing/reservations/${reservationId}/preview`, {
        params,
      })
    ),
  generateBill: (reservationId, payload) =>
    unwrap(
      api.post(
        `/front-desk/billing/reservations/${reservationId}/generate`,
        payload
      )
    ),
  addCharges: (invoiceId, payload) =>
    unwrap(api.post(`/front-desk/invoices/${invoiceId}/charges`, payload)),
  syncServices: (invoiceId) =>
    unwrap(
      api.post(`/front-desk/invoices/${invoiceId}/sync-services`, {})
    ),
  emailInvoice: (invoiceId, to) =>
    unwrap(
      api.post(
        `/front-desk/invoices/${invoiceId}/email`,
        to ? { to } : {}
      )
    ),
  invoiceHtml: (invoiceId) =>
    api
      .get(`/front-desk/invoices/${invoiceId}/print`, {
        params: { autoprint: "true" },
        responseType: "text",
        transformResponse: (raw) => raw,
      })
      .then((response) => response.data),
  createPayment: (payload) => unwrap(api.post("/payments", payload)),
  refundPayment: (id, notes) => unwrap(api.patch(`/payments/${id}/refund`, notes ? { notes } : {})), // payments.refund (admin)
  cancelInvoice: (id) => unwrap(api.patch(`/invoices/${id}/cancel`, {})), // invoices.edit (admin)

  /* ----- guest services ----- */
  createService: (payload) => unwrap(api.post("/services", payload)),
  cancelService: (id) => unwrap(api.patch(`/services/${id}/cancel`, {})),

  /* ----- guest feedback ----- */
  feedbackPage: (params) => unwrap(api.get("/feedback", { params })),
  createFeedback: (payload) => unwrap(api.post("/feedback", payload)),

  /* ----- rooms, housekeeping, maintenance ----- */
  roomBoard: () => unwrap(api.get("/housekeeping/board")),
  requestCleaning: (payload) => unwrap(api.post("/housekeeping", payload)),
  reportIssue: (payload) => unwrap(api.post("/maintenance", payload)),
};

/* ---------- Permissions (role defaults + anything the admin granted; see utils/permissions.js) ---------- */

export const can = (user, permission) => hasPermission(user, permission);

/* ---------- Text + money ---------- */

export const titleCase = (value) =>
  String(value ?? "")
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const money = (value) => {
  const n = Number(value);

  if (
    value === null ||
    value === undefined ||
    value === "" ||
    !Number.isFinite(n)
  ) {
    return "–";
  }

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "PKR",
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return `PKR ${n.toLocaleString("en-US")}`;
  }
};

export const num = (value) =>
  value === "" ||
  value === null ||
  value === undefined ||
  Number.isNaN(Number(value))
    ? undefined
    : Number(value);

export const compact = (object) =>
  Object.fromEntries(
    Object.entries(object).filter(
      ([, v]) => v !== undefined && v !== null && v !== ""
    )
  );

export const initials = (name) =>
  String(name ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

/* ---------- Dates (a picked day is stored as UTC midnight) ---------- */

export const toInputDate = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const todayYmd = () => toInputDate(new Date());

/** "yyyy-mm-dd" of a stored date, read in UTC so the day never shifts with the time zone. */
export const ymd = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

export const addDays = (text, days) => {
  const [y, m, d] = String(text).split("-").map(Number);
  if (![y, m, d].every(Number.isFinite)) return "";
  return toInputDate(new Date(y, m - 1, d + days));
};

export const nightsBetween = (from, to) => {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  const nights = Math.round((b - a) / 86400000);
  return Number.isFinite(nights) && nights > 0 ? nights : 0;
};

/** A stored stay day, e.g. "12 Nov 2026". */
export const showDay = (value) => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "–";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

/** A real moment (check-in time, payment time), shown in the local time zone. */
export const showMoment = (value) => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "–";

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const showDateTime = (value) => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "–";

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

/** True when a stay overlaps the [rangeFrom, rangeTo) night range. */
export const overlaps = (from, to, rangeFrom, rangeTo) => {
  const a = ymd(from);
  const b = ymd(to);
  return Boolean(a && b) && a < rangeTo && b > rangeFrom;
};

/* ---------- Status vocabulary ---------- */

export const norm = (value) =>
  String(value ?? "pending")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const TONES = {
  ok: [
    "available",
    "confirmed",
    "paid",
    "completed",
    "checked_out",
    "approved",
    "active",
  ],
  warn: [
    "pending",
    "reserved",
    "cleaning",
    "partially_paid",
    "accepted",
    "in_progress",
    "assigned",
    "uninvoiced",
  ],
  bad: [
    "unpaid",
    "rejected",
    "cancelled",
    "no_show",
    "maintenance",
    "failed",
    "urgent",
    "blocked",
  ],
  info: ["checked_in", "occupied", "high"],
};

export const toneOf = (status) => {
  const key = norm(status);
  const found = Object.entries(TONES).find(([, list]) =>
    list.includes(key)
  );
  return found ? found[0] : "muted";
};

export const STATUS_LABEL = {
  partially_paid: "Part paid",
  checked_in: "In house",
  checked_out: "Departed",
  no_show: "No show",
};

export const statusLabel = (status) =>
  STATUS_LABEL[norm(status)] ?? titleCase(status);

export const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "online", label: "Online" },
  { value: "other", label: "Other" },
];

export const BOOKING_SOURCES = [
  { value: "walk_in", label: "Walk-in" },
  { value: "phone", label: "Phone" },
  { value: "admin", label: "Front desk" },
];

export const SERVICE_TYPES = [
  { value: "room_service", label: "Room service" },
  { value: "food_order", label: "Food order" },
  { value: "laundry", label: "Laundry" },
  { value: "airport_pickup", label: "Airport pickup" },
  { value: "wake_up_call", label: "Wake-up call" },
  { value: "spa", label: "Spa" },
  { value: "extra_bed", label: "Extra bed" },
  { value: "other", label: "Other" },
];

export const PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

export const CLEANING_TYPES = [
  { value: "room_cleaning", label: "Room cleaning" },
  { value: "deep_cleaning", label: "Deep cleaning" },
  { value: "bed_sheet_change", label: "Bed sheet change" },
  { value: "bathroom_cleaning", label: "Bathroom cleaning" },
  { value: "maintenance_cleaning", label: "After-repair cleaning" },
  { value: "other", label: "Other" },
];

export const ISSUE_CATEGORIES = [
  { value: "electrical", label: "Electrical" },
  { value: "plumbing", label: "Plumbing" },
  { value: "air_conditioning", label: "Air conditioning" },
  { value: "furniture", label: "Furniture" },
  { value: "appliance", label: "Appliance" },
  { value: "internet", label: "Internet / Wi-Fi" },
  { value: "other", label: "Other" },
];

/* ---------- Reservation helpers ---------- */

export const guestName = (r) => r?.guest?.name ?? "Guest";

export const roomLabel = (r) =>
  r?.room?.roomNumber ? `Room ${r.room.roomNumber}` : "–";

export const refNumber = (r) =>
  r?.reservationNumber ??
  String(idOf(r) || "–").slice(-8).toUpperCase();

export const isInHouse = (r) => norm(r.status) === "checked_in";

export const isArrival = (r, today) =>
  ["pending", "confirmed"].includes(norm(r.status)) &&
  ymd(r.checkInDate) <= today &&
  ymd(r.checkOutDate) > today;

export const isDeparture = (r, today) =>
  isInHouse(r) && ymd(r.checkOutDate) <= today;

/** Rooms the backend refuses to book, whatever the dates. */
export const BLOCKED_ROOM = ["maintenance", "inactive", "cleaning"];

export const roomTypeName = (room) =>
  room?.roomType?.name ?? "Standard";

export const roomPrice = (room) =>
  Number(room?.pricePerNight ?? room?.roomType?.basePrice) || 0;

export const roomCapacity = (room) =>
  Number(room?.capacity ?? room?.roomType?.capacity) || 0;

/* ---------- Live room status (what the room is doing TODAY) ---------- */

/** Order the statuses are shown in, everywhere a room count is displayed. */
export const ROOM_STATUS_ORDER = [
  "available",
  "reserved",
  "occupied",
  "cleaning",
  "maintenance",
  "inactive",
];

/**
 * The backend only stores a room's physical state (available, cleaning,
 * maintenance, occupied...). A confirmed booking does not change it, so a room
 * that is booked for today would still say "available". This works out the real
 * status for the given day from the room and the reservations together:
 *
 *   inactive / maintenance / cleaning / occupied  -> shown as stored
 *   in-house reservation covers today             -> occupied
 *   pending/confirmed reservation covers today    -> reserved
 *   anything else                                 -> available
 */
export const liveRoomStatus = (room, reservations = [], day = todayYmd()) => {
  const stored = norm(room?.status ?? "available");
  if (room?.isActive === false) return "inactive";
  if (["inactive", "maintenance", "cleaning", "occupied"].includes(stored)) {
    return stored;
  }

  const id = idOf(room);
  const covers = (r) =>
    refId(r.room) === id &&
    ymd(r.checkInDate) <= day &&
    ymd(r.checkOutDate) > day;

  if (reservations.some((r) => norm(r.status) === "checked_in" && covers(r))) {
    return "occupied";
  }
  if (
    stored === "reserved" ||
    reservations.some(
      (r) => ["pending", "confirmed"].includes(norm(r.status)) && covers(r)
    )
  ) {
    return "reserved";
  }
  return "available";
};

/** The booking (if any) that is holding or using a room today. */
export const roomHolder = (room, reservations = [], day = todayYmd()) => {
  const id = idOf(room);
  const live = reservations.filter(
    (r) =>
      refId(r.room) === id &&
      ["pending", "confirmed", "checked_in"].includes(norm(r.status)) &&
      ymd(r.checkInDate) <= day &&
      ymd(r.checkOutDate) > day
  );
  return live.find((r) => norm(r.status) === "checked_in") ?? live[0] ?? null;
};

/** Every room tagged with its live status, plus a count per status. */
export const roomStatusSummary = (rooms = [], reservations = [], day = todayYmd()) => {
  const list = rooms.map((room) => ({
    room,
    status: liveRoomStatus(room, reservations, day),
  }));
  const counts = Object.fromEntries(ROOM_STATUS_ORDER.map((s) => [s, 0]));
  list.forEach(({ status }) => {
    counts[status] = (counts[status] ?? 0) + 1;
  });
  return { list, counts, total: list.length };
};

const sortRooms = (list) =>
  [...list].sort((a, b) =>
    String(a.roomNumber).localeCompare(
      String(b.roomNumber),
      undefined,
      { numeric: true }
    )
  );

export { sortRooms };

/** Rooms that can take this reservation's dates (its own booking is ignored). */
export const freeRoomsFor = ({
  rooms,
  reservations,
  reservationId,
  checkIn,
  checkOut,
  guests = 1,
  currentRoomId = "",
}) => {
  const busy = new Set();

  for (const r of reservations) {
    if (idOf(r) === reservationId) continue;
    if (!["pending", "confirmed", "checked_in"].includes(norm(r.status))) {
      continue;
    }
    if (overlaps(r.checkInDate, r.checkOutDate, checkIn, checkOut)) {
      busy.add(refId(r.room));
    }
  }

  return sortRooms(
    rooms.filter((room) => {
      if (room.isActive === false) return false;
      if (idOf(room) === currentRoomId) return true;
      if (BLOCKED_ROOM.includes(norm(room.status ?? "available"))) {
        return false;
      }

      return !busy.has(idOf(room)) && roomCapacity(room) >= guests;
    })
  );
};

/* ---------- Money on a reservation ---------- */

/** Map of reservationId -> live invoice (a cancelled one is ignored unless it is the only one). */
export const invoiceMap = (invoices) => {
  const map = new Map();

  for (const invoice of invoices) {
    const key = refId(invoice.reservation);
    if (!key) continue;

    const existing = map.get(key);

    if (
      !existing ||
      (existing.status === "cancelled" && invoice.status !== "cancelled")
    ) {
      map.set(key, invoice);
    }
  }

  return map;
};

/** What a reservation owes. A booking without an invoice has nothing paid yet. */
export const balanceOf = (reservation, invoices) => {
  const invoice = invoices.get(idOf(reservation));

  if (invoice) {
    if (invoice.status === "cancelled") {
      return {
        invoice,
        total: 0,
        paid: 0,
        due: 0,
        state: "cancelled",
      };
    }

    return {
      invoice,
      total: Number(invoice.totalAmount) || 0,
      paid: Number(invoice.paidAmount) || 0,
      due: Number(invoice.dueAmount) || 0,
      state: invoice.status,
    };
  }

  const total = Number(reservation?.totalAmount) || 0;

  return {
    invoice: null,
    total,
    paid: 0,
    due: total,
    state: total > 0 ? "uninvoiced" : "paid",
  };
};

/* ---------- Desk data (one failing list never blocks the others) ---------- */

export const loadDesk = async () => {
  const results = await Promise.allSettled([
    deskApi.reservations(),
    deskApi.rooms(),
    deskApi.invoices(),
    deskApi.services({}),
  ]);

  const pick = (r) =>
    r.status === "fulfilled" ? r.value : [];

  return {
    reservations: pick(results[0]),
    rooms: pick(results[1]),
    invoices: pick(results[2]),
    services: pick(results[3]),
    failed: results.filter((r) => r.status === "rejected").length,
    allFailed: results.every((r) => r.status === "rejected"),
    firstError: results.find((r) => r.status === "rejected")?.reason,
  };
};

/* ---------- Invoice print (the server renders the styled page) ---------- */

/** Opens the invoice in a new tab and starts printing. The tab is opened inside the click so pop-up blockers allow it. */
export const printServerInvoice = async (invoiceId) => {
  const win = window.open("", "_blank");

  if (!win) {
    throw new Error("Allow pop-ups to print the invoice.");
  }

  try {
    win.document.write(
      '<!doctype html><title>Invoice</title><body style="font-family:sans-serif;padding:2rem">Preparing invoice…</body>'
    );

    const html = await deskApi.invoiceHtml(invoiceId);

    win.document.open();
    win.document.write(html);
    win.document.close();
  } catch (error) {
    win.close();
    throw error;
  }
};

/** Runs a list of keys against a query: every word must appear in at least one field. */
export const matches = (query, ...fields) => {
  const words = String(query ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (!words.length) return true;

  const hay = fields
    .map((f) => String(f ?? "").toLowerCase())
    .join(" ");

  return words.every((w) => hay.includes(w));
};