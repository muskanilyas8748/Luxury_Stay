const mongoose = require("mongoose");

const Invoice = require("../models/Invoice");
const Guest = require("../models/Guest");
const Reservation = require("../models/Reservation");
const Payment = require("../models/Payment");
const Setting = require("../models/Setting");

const loadInvoiceBundle = async (invoiceId) => {
  if (!mongoose.Types.ObjectId.isValid(String(invoiceId))) return null;

  const invoice = await Invoice.findById(invoiceId).lean();

  if (!invoice) return null;

  const [guest, reservation, payments, settings] = await Promise.all([
    Guest.findById(invoice.guest).lean(),

    Reservation.findById(invoice.reservation)
      .populate("room", "roomNumber floor")
      .lean(),

    Payment.find({
      invoice: invoice._id,
      status: { $in: ["completed", "refunded"] }
    })
      .sort({ paymentDate: 1 })
      .lean(),

    Setting.findOne().lean()
  ]);

  return { invoice, guest, reservation, payments, settings: settings || {} };
};

module.exports = { loadInvoiceBundle };