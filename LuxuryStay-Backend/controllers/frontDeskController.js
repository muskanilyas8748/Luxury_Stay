const mongoose = require("mongoose");

const Guest = require("../models/Guest");
const Room = require("../models/Room");
const Reservation = require("../models/Reservation");
const Stay = require("../models/Stay");
const Invoice = require("../models/Invoice");
const ServiceRequest = require("../models/ServiceRequest");
const Setting = require("../models/Setting");

const sendEmail = require("../utils/sendEmail");
const { loadInvoiceBundle } = require("../utils/invoiceBundle");
const { getBookingPolicy } = require("../utils/bookingPolicy");
const { getScheduledCheckOut, hoursBetween } = require("../utils/stayTimes");
const { checkInGuest } = require("./stayController");
const {
  round2,
  getBackgroundPublicUrl,
  buildInvoiceDocument,
  renderInvoiceHtml
} = require("../utils/invoiceDocument");

const ACTIVE_RESERVATION_STATUSES = ["pending", "confirmed", "checked_in"];

const BLOCKED_ROOM_STATUSES = ["maintenance", "inactive", "cleaning"];

const MAX_LINE_ITEMS = 200;
const MAX_CHARGES_PER_REQUEST = 50;

const SERVICE_LABELS = {
  room_service: "Room service",
  food_order: "Food order",
  laundry: "Laundry",
  airport_pickup: "Airport pickup",
  wake_up_call: "Wake-up call",
  spa: "Spa",
  extra_bed: "Extra bed",
  other: "Other service"
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fail = (res, status, message, extra = {}) =>
  res.status(status).json({ success: false, message, ...extra });

const isValidId = (id) =>
  typeof id === "string" && mongoose.Types.ObjectId.isValid(id);

const parseDateRange = (checkInRaw, checkOutRaw) => {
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

  const nights = Math.ceil((checkOut - checkIn) / (1000 * 60 * 60 * 24));

  return { checkIn, checkOut, nights };
};

const getTaxRate = async () => {
  const settings = await Setting.findOne().select("taxPercentage").lean();

  return Number(settings && settings.taxPercentage) || 0;
};

const normalizeCharge = (input) => {
  if (!input || typeof input !== "object") {
    return {
      error: "Each charge must contain a description and an amount."
    };
  }

  const description =
    typeof input.description === "string" ? input.description.trim() : "";

  if (description.length < 2 || description.length > 200) {
    return {
      error: "Charge description must be between 2 and 200 characters."
    };
  }

  const unitPrice = Number(input.amount);

  if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
    return { error: "Charge amount must be greater than zero." };
  }

  const quantity = input.quantity === undefined ? 1 : Number(input.quantity);

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
    return { error: "Charge quantity must be a whole number of at least 1." };
  }

  return {
    item: {
      description,
      quantity,
      unitPrice: round2(unitPrice),
      amount: round2(unitPrice * quantity)
    }
  };
};

const normalizeCharges = (list) => {
  const items = [];

  for (const raw of list) {
    const result = normalizeCharge(raw);

    if (result.error) {
      return { error: result.error };
    }

    items.push(result.item);
  }

  return { items };
};

const recalcInvoice = (invoice) => {
  const total = round2(
    (invoice.roomCharges || 0) +
      (invoice.cancellationFee || 0) +
      (invoice.serviceCharges || 0) +
      (invoice.tax || 0) -
      (invoice.discount || 0)
  );

  invoice.totalAmount = Math.max(0, total);

  invoice.dueAmount = Math.max(
    0,
    round2(invoice.totalAmount - (invoice.paidAmount || 0))
  );

  if (invoice.paidAmount >= invoice.totalAmount) {
    invoice.status = "paid";
  } else if (invoice.paidAmount > 0) {
    invoice.status = "partially_paid";
  } else {
    invoice.status = "unpaid";
  }
};

const syncReservationPaymentStatus = async (invoice) => {
  const reservation = await Reservation.findById(invoice.reservation);

  if (!reservation) return;

  let next;

  if (invoice.paidAmount >= invoice.totalAmount) {
    next = "paid";
  } else if (invoice.paidAmount > 0) {
    next = "partially_paid";
  } else if (reservation.paymentStatus === "refunded") {
    next = "refunded";
  } else {
    next = "unpaid";
  }

  if (reservation.paymentStatus !== next) {
    reservation.paymentStatus = next;
    await reservation.save();
  }
};

const applyChargesToInvoice = (invoice, items, taxRate, userId) => {
  let added = 0;
  let taxAdded = 0;

  items.forEach((item) => {
    invoice.lineItems.push({
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      amount: item.amount,
      serviceRequest: item.serviceRequest || null,
      addedBy: userId || null,
      addedAt: new Date()
    });

    added += item.amount;
    taxAdded += round2((item.amount * taxRate) / 100);
  });

  invoice.serviceCharges = round2((invoice.serviceCharges || 0) + added);
  invoice.tax = round2((invoice.tax || 0) + taxAdded);

  recalcInvoice(invoice);

  return { added: round2(added), taxAdded: round2(taxAdded) };
};

const serviceToLineItem = (request) => {
  const label = SERVICE_LABELS[request.serviceType] || "Service";
  const extra = request.description ? ` - ${request.description}` : "";

  return {
    description: `${label} (${request.requestNumber})${extra}`.slice(0, 200),
    quantity: request.quantity || 1,
    unitPrice: round2(request.price || 0),
    amount: round2(request.totalAmount || 0),
    serviceRequest: request._id
  };
};

const collectUnbilledServices = async (reservation, stay, billedIds = []) => {
  const windowStart =
    (stay && stay.actualCheckIn) || reservation.checkInDate;

  const windowEnd = (stay && stay.actualCheckOut) || new Date();

  const orConditions = [
    {
      guest: reservation.guest,
      room: reservation.room,
      stay: null,
      requestedAt: { $gte: windowStart, $lte: windowEnd }
    }
  ];

  if (stay) {
    orConditions.push({ stay: stay._id });
  }

  return ServiceRequest.find({
    status: "completed",
    totalAmount: { $gt: 0 },
    _id: { $nin: billedIds },
    $or: orConditions
  })
    .sort({ requestedAt: 1 })
    .lean();
};

const getGuestHistory = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return fail(res, 404, "Guest not found.");
    }

    const guest = await Guest.findById(req.params.id).lean();

    if (!guest) {
      return fail(res, 404, "Guest not found.");
    }

    const [reservations, stays, invoices] = await Promise.all([
      Reservation.find({ guest: guest._id })
        .populate("room", "roomNumber floor pricePerNight")
        .sort({ checkInDate: -1 })
        .limit(200)
        .lean(),

      Stay.find({ guest: guest._id })
        .populate("room", "roomNumber floor")
        .populate("reservation", "reservationNumber")
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),

      Invoice.find({ guest: guest._id })
        .populate("reservation", "reservationNumber")
        .sort({ issueDate: -1 })
        .limit(200)
        .lean()
    ]);

    const reservationsByStatus = {};

    reservations.forEach((reservation) => {
      reservationsByStatus[reservation.status] =
        (reservationsByStatus[reservation.status] || 0) + 1;
    });

    const totalNights = reservations
      .filter((reservation) => reservation.status === "checked_out")
      .reduce((sum, reservation) => sum + (reservation.numberOfNights || 0), 0);

    const liveInvoices = invoices.filter(
      (invoice) => invoice.status !== "cancelled"
    );

    const summary = {
      totalReservations: reservations.length,
      reservationsByStatus,
      totalStays: stays.length,
      completedStays: stays.filter((stay) => stay.status === "checked_out")
        .length,
      totalNights,
      totalBilled: round2(
        liveInvoices.reduce((sum, invoice) => sum + invoice.totalAmount, 0)
      ),
      totalPaid: round2(
        liveInvoices.reduce((sum, invoice) => sum + invoice.paidAmount, 0)
      ),
      totalDue: round2(
        liveInvoices.reduce((sum, invoice) => sum + invoice.dueAmount, 0)
      )
    };

    return res.status(200).json({
      success: true,
      message: "Guest booking history fetched successfully.",
      guest,
      summary,
      reservations,
      stays,
      invoices
    });
  } catch (error) {
    next(error);
  }
};

const checkSingleRoomAvailability = async (req, res, next) => {
  try {
    if (!isValidId(req.params.roomId)) {
      return fail(res, 404, "Room not found.");
    }

    const dates = parseDateRange(
      req.query.checkInDate,
      req.query.checkOutDate
    );

    if (dates.error) {
      return fail(res, 400, dates.error);
    }

    const room = await Room.findById(req.params.roomId)
      .populate("roomType", "name bedType")
      .lean();

    if (!room) {
      return fail(res, 404, "Room not found.");
    }

    const conflicts = await Reservation.find({
      room: room._id,
      status: { $in: ACTIVE_RESERVATION_STATUSES },
      checkInDate: { $lt: dates.checkOut },
      checkOutDate: { $gt: dates.checkIn }
    })
      .select("reservationNumber status checkInDate checkOutDate guest")
      .populate("guest", "name")
      .lean();

    const reasons = [];

    if (!room.isActive) {
      reasons.push("room_inactive");
    }

    if (BLOCKED_ROOM_STATUSES.includes(room.status)) {
      reasons.push(`room_${room.status}`);
    }

    if (req.query.guests !== undefined) {
      const guests = parseInt(req.query.guests, 10);

      if (!Number.isInteger(guests) || guests < 1) {
        return fail(res, 400, "Number of guests must be at least 1.");
      }

      if (guests > room.capacity) {
        reasons.push("capacity_exceeded");
      }
    }

    if (conflicts.length) {
      reasons.push("already_booked");
    }

    return res.status(200).json({
      success: true,
      message: "Room availability checked successfully.",
      available: reasons.length === 0,
      reasons,
      room: {
        _id: room._id,
        roomNumber: room.roomNumber,
        roomType: room.roomType,
        floor: room.floor,
        capacity: room.capacity,
        pricePerNight: room.pricePerNight,
        status: room.status,
        isActive: room.isActive
      },
      checkInDate: dates.checkIn,
      checkOutDate: dates.checkOut,
      nights: dates.nights,
      estimatedTotal: round2(room.pricePerNight * dates.nights),
      conflicts
    });
  } catch (error) {
    next(error);
  }
};

const assignRoomToReservation = async (reservation, roomId) => {
  if (!["pending", "confirmed"].includes(reservation.status)) {
    return {
      error: {
        status: 400,
        message:
          "A room can only be assigned to a pending or confirmed reservation."
      }
    };
  }

  if (!isValidId(String(roomId))) {
    return { error: { status: 400, message: "Invalid room ID." } };
  }

  if (String(roomId) === String(reservation.room)) {
    return {
      error: {
        status: 400,
        message: "This room is already assigned to the reservation."
      }
    };
  }

  const newRoom = await Room.findById(roomId);

  if (!newRoom || !newRoom.isActive) {
    return { error: { status: 404, message: "Active room not found." } };
  }

  if (BLOCKED_ROOM_STATUSES.includes(newRoom.status)) {
    return {
      error: {
        status: 400,
        message: "This room is currently unavailable for booking."
      }
    };
  }

  if (reservation.numberOfGuests > newRoom.capacity) {
    return {
      error: {
        status: 400,
        message: `This room can accommodate only ${newRoom.capacity} guests.`
      }
    };
  }

  const conflict = await Reservation.findOne({
    _id: { $ne: reservation._id },
    room: newRoom._id,
    status: { $in: ACTIVE_RESERVATION_STATUSES },
    checkInDate: { $lt: reservation.checkOutDate },
    checkOutDate: { $gt: reservation.checkInDate }
  });

  if (conflict) {
    return {
      error: {
        status: 409,
        message: "This room is already reserved for the reservation dates.",
        extra: { conflictingReservation: conflict.reservationNumber }
      }
    };
  }

  const newTotal = round2(newRoom.pricePerNight * reservation.numberOfNights);

  const invoice = await Invoice.findOne({
    reservation: reservation._id,
    status: { $ne: "cancelled" }
  });

  if (invoice && round2(invoice.roomCharges) !== newTotal) {
    return {
      error: {
        status: 409,
        message:
          "An invoice already exists for this reservation and the new room has a different price. Choose a room with the same price or ask a manager to adjust the invoice first."
      }
    };
  }

  const previousRoomId = reservation.room;

  reservation.room = newRoom._id;
  reservation.pricePerNight = newRoom.pricePerNight;
  reservation.totalAmount = newTotal;

  await reservation.save();

  return { reservation, previousRoomId };
};

const assignRoom = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return fail(res, 404, "Reservation not found.");
    }

    const { room } = req.body || {};

    if (!room) {
      return fail(res, 400, "Room ID is required.");
    }

    const reservation = await Reservation.findById(req.params.id);

    if (!reservation) {
      return fail(res, 404, "Reservation not found.");
    }

    const result = await assignRoomToReservation(reservation, room);

    if (result.error) {
      return fail(
        res,
        result.error.status,
        result.error.message,
        result.error.extra
      );
    }

    const saved = await Reservation.findById(reservation._id)
      .populate("guest", "name email phone")
      .populate("room", "roomNumber floor pricePerNight");

    return res.status(200).json({
      success: true,
      message: "Room assigned successfully.",
      previousRoom: result.previousRoomId,
      reservation: saved
    });
  } catch (error) {
    next(error);
  }
};

const checkInWithRoom = async (req, res, next) => {
  try {
    req.body = req.body || {};

    const { reservation: reservationId, room } = req.body;

    if (room !== undefined && room !== null && room !== "") {
      if (!reservationId || !isValidId(String(reservationId))) {
        return fail(res, 400, "A valid reservation ID is required.");
      }

      const reservation = await Reservation.findById(reservationId);

      if (!reservation) {
        return fail(res, 404, "Reservation not found.");
      }

      if (String(room) !== String(reservation.room)) {
        const result = await assignRoomToReservation(reservation, room);

        if (result.error) {
          return fail(
            res,
            result.error.status,
            result.error.message,
            result.error.extra
          );
        }
      }
    }

    return checkInGuest(req, res, next);
  } catch (error) {
    next(error);
  }
};

const getCheckoutSummary = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return fail(res, 404, "Stay record not found.");
    }

    const stay = await Stay.findById(req.params.id)
      .populate("guest", "name email phone")
      .populate("room", "roomNumber floor")
      .populate("reservation", "reservationNumber checkInDate checkOutDate");

    if (!stay) {
      return fail(res, 404, "Stay record not found.");
    }

    const reservation = await Reservation.findById(
      stay.reservation && stay.reservation._id
    );

    const invoice = await Invoice.findOne({
      reservation: stay.reservation && stay.reservation._id,
      status: { $ne: "cancelled" }
    });

    const policy = await getBookingPolicy();
    const now = new Date();

    let lateCheckOut = false;
    let hoursLate = 0;

    if (reservation) {
      const scheduledCheckOut = getScheduledCheckOut(reservation, policy);

      lateCheckOut = now > scheduledCheckOut;
      hoursLate = lateCheckOut ? hoursBetween(now, scheduledCheckOut) : 0;
    }

    let unbilledServices = [];

    if (reservation) {
      const billedIds = invoice
        ? invoice.lineItems
            .filter((item) => item.serviceRequest)
            .map((item) => item.serviceRequest)
        : [];

      unbilledServices = await collectUnbilledServices(
        reservation,
        stay,
        billedIds
      );
    }

    const unbilledAmount = round2(
      unbilledServices.reduce((sum, item) => sum + item.totalAmount, 0)
    );

    const warnings = [];

    if (!invoice) {
      warnings.push("No invoice has been generated for this stay yet.");
    } else if (invoice.dueAmount > 0) {
      warnings.push(
        `Outstanding balance: ${invoice.dueAmount} ${policy.currency}.`
      );
    }

    if (unbilledServices.length) {
      warnings.push(
        `${unbilledServices.length} completed service request(s) worth ${unbilledAmount} ${policy.currency} are not on the invoice yet.`
      );
    }

    if (lateCheckOut) {
      warnings.push(
        `Guest is ${hoursLate} hour(s) past the ${policy.checkOutTime} check-out time.`
      );
    }

    return res.status(200).json({
      success: true,
      message: "Check-out summary fetched successfully.",
      canCheckOut: stay.status === "checked_in",
      stay,
      lateCheckOut,
      hoursLate,
      billing: {
        hasInvoice: Boolean(invoice),
        invoiceId: invoice ? invoice._id : null,
        invoiceNumber: invoice ? invoice.invoiceNumber : null,
        status: invoice ? invoice.status : null,
        totalAmount: invoice ? invoice.totalAmount : 0,
        paidAmount: invoice ? invoice.paidAmount : 0,
        dueAmount: invoice ? invoice.dueAmount : 0,
        unbilledServiceCount: unbilledServices.length,
        unbilledServiceAmount: unbilledAmount
      },
      warnings
    });
  } catch (error) {
    next(error);
  }
};

const computeBill = async ({
  reservation,
  stay,
  includeServices,
  extraCharges,
  discount,
  tax
}) => {
  const normalized = normalizeCharges(extraCharges);

  if (normalized.error) {
    return { error: normalized.error };
  }

  const lineItems = [];

  if (includeServices) {
    const requests = await collectUnbilledServices(reservation, stay, []);

    requests.forEach((request) => lineItems.push(serviceToLineItem(request)));
  }

  normalized.items.forEach((item) => lineItems.push(item));

  if (lineItems.length > MAX_LINE_ITEMS) {
    return { error: `An invoice can have at most ${MAX_LINE_ITEMS} charge lines.` };
  }

  const roomCharges = round2(reservation.totalAmount);

  const serviceCharges = round2(
    lineItems.reduce((sum, item) => sum + item.amount, 0)
  );

  const discountAmount = Number(discount === undefined ? 0 : discount);

  if (!Number.isFinite(discountAmount) || discountAmount < 0) {
    return { error: "Discount must be a valid non-negative amount." };
  }

  let taxAmount;

  if (tax === undefined || tax === null || tax === "") {
    const rate = await getTaxRate();

    taxAmount = round2(((roomCharges + serviceCharges) * rate) / 100);
  } else {
    taxAmount = Number(tax);

    if (!Number.isFinite(taxAmount) || taxAmount < 0) {
      return { error: "Tax must be a valid non-negative amount." };
    }
  }

  const total = round2(
    roomCharges + serviceCharges + taxAmount - discountAmount
  );

  if (total < 0) {
    return { error: "Discount cannot exceed the total charges." };
  }

  return {
    roomCharges,
    serviceCharges,
    tax: taxAmount,
    discount: round2(discountAmount),
    totalAmount: total,
    lineItems
  };
};

const loadReservationForBilling = async (reservationId, res) => {
  if (!isValidId(reservationId)) {
    fail(res, 404, "Reservation not found.");
    return null;
  }

  const reservation = await Reservation.findById(reservationId);

  if (!reservation) {
    fail(res, 404, "Reservation not found.");
    return null;
  }

  if (reservation.status === "cancelled") {
    fail(
      res,
      400,
      "This reservation is cancelled. Any cancellation fee is added to its invoice automatically."
    );
    return null;
  }

  return reservation;
};

const previewBill = async (req, res, next) => {
  try {
    const reservation = await loadReservationForBilling(
      req.params.reservationId,
      res
    );

    if (!reservation) return;

    const existingInvoice = await Invoice.findOne({
      reservation: reservation._id
    }).select("invoiceNumber status totalAmount dueAmount");

    const stay = await Stay.findOne({ reservation: reservation._id });

    const bill = await computeBill({
      reservation,
      stay,
      includeServices: req.query.includeServices !== "false",
      extraCharges: [],
      discount: req.query.discount,
      tax: req.query.tax
    });

    if (bill.error) {
      return fail(res, 400, bill.error);
    }

    return res.status(200).json({
      success: true,
      message: "Bill preview calculated successfully.",
      reservationNumber: reservation.reservationNumber,
      invoiceAlreadyExists: Boolean(existingInvoice),
      existingInvoice,
      bill
    });
  } catch (error) {
    next(error);
  }
};

const generateBill = async (req, res, next) => {
  try {
    const reservation = await loadReservationForBilling(
      req.params.reservationId,
      res
    );

    if (!reservation) return;

    const existingInvoice = await Invoice.findOne({
      reservation: reservation._id
    });

    if (existingInvoice) {
      return fail(res, 409, "An invoice already exists for this reservation.", {
        invoiceId: existingInvoice._id,
        invoiceNumber: existingInvoice.invoiceNumber
      });
    }

    const body = req.body || {};

    if (body.extraCharges !== undefined && !Array.isArray(body.extraCharges)) {
      return fail(res, 400, "extraCharges must be a list of charges.");
    }

    const extraCharges = body.extraCharges || [];

    if (extraCharges.length > MAX_CHARGES_PER_REQUEST) {
      return fail(
        res,
        400,
        `You can add at most ${MAX_CHARGES_PER_REQUEST} charges at once.`
      );
    }

    let dueDate = null;

    if (body.dueDate !== undefined && body.dueDate !== null && body.dueDate !== "") {
      dueDate = new Date(body.dueDate);

      if (Number.isNaN(dueDate.getTime())) {
        return fail(res, 400, "Invalid invoice due date.");
      }
    }

    const stay = await Stay.findOne({ reservation: reservation._id });

    const bill = await computeBill({
      reservation,
      stay,
      includeServices: body.includeServices !== false,
      extraCharges,
      discount: body.discount,
      tax: body.tax
    });

    if (bill.error) {
      return fail(res, 400, bill.error);
    }

    const now = new Date();

    const lineItems = bill.lineItems.map((item) => ({
      ...item,
      addedBy: req.user.id,
      addedAt: now
    }));

    const invoice = await Invoice.create({
      invoiceNumber: `INV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`,
      reservation: reservation._id,
      guest: reservation.guest,
      roomCharges: bill.roomCharges,
      serviceCharges: bill.serviceCharges,
      tax: bill.tax,
      discount: bill.discount,
      lineItems,
      totalAmount: bill.totalAmount,
      paidAmount: 0,
      dueAmount: bill.totalAmount,
      issueDate: now,
      dueDate,
      status: bill.totalAmount === 0 ? "paid" : "unpaid",
      notes: typeof body.notes === "string" ? body.notes : "",
      createdBy: req.user.id
    });

    const savedInvoice = await Invoice.findById(invoice._id)
      .populate("guest", "name email phone")
      .populate("reservation", "reservationNumber checkInDate checkOutDate");

    return res.status(201).json({
      success: true,
      message: "Bill generated successfully.",
      invoice: savedInvoice,
      printUrl: `/api/v1/front-desk/invoices/${invoice._id}/print`
    });
  } catch (error) {
    next(error);
  }
};

const loadEditableInvoice = async (invoiceId, res) => {
  if (!isValidId(invoiceId)) {
    fail(res, 404, "Invoice not found.");
    return null;
  }

  const invoice = await Invoice.findById(invoiceId);

  if (!invoice) {
    fail(res, 404, "Invoice not found.");
    return null;
  }

  if (invoice.status === "cancelled") {
    fail(res, 400, "Charges cannot be added to a cancelled invoice.");
    return null;
  }

  const reservation = await Reservation.findById(invoice.reservation);

  if (reservation && reservation.status === "cancelled") {
    fail(
      res,
      400,
      "This invoice belongs to a cancelled reservation and cannot receive new charges."
    );
    return null;
  }

  return invoice;
};

const addInvoiceCharges = async (req, res, next) => {
  try {
    const invoice = await loadEditableInvoice(req.params.id, res);

    if (!invoice) return;

    const body = req.body || {};

    const rawCharges = Array.isArray(body.charges) ? body.charges : [body];

    if (rawCharges.length < 1 || rawCharges.length > MAX_CHARGES_PER_REQUEST) {
      return fail(
        res,
        400,
        `Send between 1 and ${MAX_CHARGES_PER_REQUEST} charges.`
      );
    }

    const normalized = normalizeCharges(rawCharges);

    if (normalized.error) {
      return fail(res, 400, normalized.error);
    }

    if (invoice.lineItems.length + normalized.items.length > MAX_LINE_ITEMS) {
      return fail(
        res,
        400,
        `An invoice can have at most ${MAX_LINE_ITEMS} charge lines.`
      );
    }

    const taxRate = body.applyTax === false ? 0 : await getTaxRate();

    const result = applyChargesToInvoice(
      invoice,
      normalized.items,
      taxRate,
      req.user.id
    );

    await invoice.save();
    await syncReservationPaymentStatus(invoice);

    const saved = await Invoice.findById(invoice._id)
      .populate("guest", "name email phone")
      .populate("reservation", "reservationNumber");

    return res.status(201).json({
      success: true,
      message: "Service charge added to the invoice.",
      addedAmount: result.added,
      addedTax: result.taxAdded,
      invoice: saved
    });
  } catch (error) {
    next(error);
  }
};

const syncInvoiceServices = async (req, res, next) => {
  try {
    const invoice = await loadEditableInvoice(req.params.id, res);

    if (!invoice) return;

    const reservation = await Reservation.findById(invoice.reservation);

    if (!reservation) {
      return fail(res, 404, "Reservation not found.");
    }

    const stay = await Stay.findOne({ reservation: reservation._id });

    const billedIds = invoice.lineItems
      .filter((item) => item.serviceRequest)
      .map((item) => item.serviceRequest);

    const requests = await collectUnbilledServices(
      reservation,
      stay,
      billedIds
    );

    if (!requests.length) {
      return res.status(200).json({
        success: true,
        message: "No new completed services to add to this invoice.",
        addedCount: 0,
        invoice
      });
    }

    if (invoice.lineItems.length + requests.length > MAX_LINE_ITEMS) {
      return fail(
        res,
        400,
        `An invoice can have at most ${MAX_LINE_ITEMS} charge lines.`
      );
    }

    const taxRate = await getTaxRate();

    const result = applyChargesToInvoice(
      invoice,
      requests.map(serviceToLineItem),
      taxRate,
      req.user.id
    );

    await invoice.save();
    await syncReservationPaymentStatus(invoice);

    const saved = await Invoice.findById(invoice._id)
      .populate("guest", "name email phone")
      .populate("reservation", "reservationNumber");

    return res.status(200).json({
      success: true,
      message: `${requests.length} service charge(s) added to the invoice.`,
      addedCount: requests.length,
      addedAmount: result.added,
      addedTax: result.taxAdded,
      invoice: saved
    });
  } catch (error) {
    next(error);
  }
};

const printInvoice = async (req, res, next) => {
  try {
    const bundle = await loadInvoiceBundle(req.params.id);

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

const emailInvoice = async (req, res, next) => {
  try {
    const bundle = await loadInvoiceBundle(req.params.id);

    if (!bundle) {
      return fail(res, 404, "Invoice not found.");
    }

    const body = req.body || {};

    let recipient = bundle.guest && bundle.guest.email;

    if (body.to !== undefined && body.to !== null && body.to !== "") {
      recipient = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
    }

    if (!recipient) {
      return fail(
        res,
        400,
        "This guest has no email address. Send the recipient email in the \"to\" field."
      );
    }

    if (!EMAIL_REGEX.test(recipient)) {
      return fail(res, 400, "Please provide a valid email address.");
    }

    if (!process.env.SMTP_HOST) {
      return fail(
        res,
        503,
        "Email service is not configured on the server."
      );
    }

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
        "The invoice email could not be sent. Please check the email settings and try again."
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

module.exports = {
  getGuestHistory,
  checkSingleRoomAvailability,
  assignRoom,
  checkInWithRoom,
  getCheckoutSummary,
  previewBill,
  generateBill,
  addInvoiceCharges,
  syncInvoiceServices,
  printInvoice,
  emailInvoice
};