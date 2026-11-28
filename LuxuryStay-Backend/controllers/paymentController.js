const Payment = require("../models/Payment");
const Invoice = require("../models/Invoice");
const Reservation = require("../models/Reservation");
const generateCode = require("../utils/generateCode");
const { notifyAudience } = require("../utils/notify");

// Money is rounded to 2 decimals so values like 0.1 + 0.2 never leave an
// invoice stuck as "partially paid" by a floating point error.
const roundMoney = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const updateInvoicePaymentStatus = async (invoice) => {
  invoice.paidAmount = roundMoney(invoice.paidAmount);
  invoice.totalAmount = roundMoney(invoice.totalAmount);

  if (invoice.paidAmount >= invoice.totalAmount) {
    invoice.status = "paid";
  } else if (invoice.paidAmount > 0) {
    invoice.status = "partially_paid";
  } else {
    invoice.status = "unpaid";
  }

  invoice.dueAmount = roundMoney(
    Math.max(0, invoice.totalAmount - invoice.paidAmount)
  );

  await invoice.save();

  const reservation = await Reservation.findById(
    invoice.reservation
  );

  if (reservation) {
    if (invoice.paidAmount >= invoice.totalAmount) {
      reservation.paymentStatus = "paid";
    } else if (invoice.paidAmount > 0) {
      reservation.paymentStatus = "partially_paid";
    } else if (reservation.paymentStatus === "refunded") {
      reservation.paymentStatus = "refunded";
    } else {
      reservation.paymentStatus = "unpaid";
    }

    await reservation.save();
  }
};

const createPayment = async (req, res, next) => {
  try {
    const {
      invoice,
      amount,
      paymentMethod,
      transactionId,
      status,
      notes
    } = req.body;

    if (
      !invoice ||
      amount === undefined ||
      !paymentMethod
    ) {
      return res.status(400).json({
        success: false,
        message: "Invoice, amount and payment method are required."
      });
    }

    const paymentAmount = roundMoney(amount);

    if (
      !Number.isFinite(paymentAmount) ||
      paymentAmount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment amount must be greater than zero."
      });
    }

    const allowedMethods = [
      "cash",
      "card",
      "bank_transfer",
      "online",
      "other"
    ];

    if (!allowedMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method."
      });
    }

    const paymentStatus = status || "completed";

    const allowedStatuses = [
      "pending",
      "completed",
      "failed"
    ];

    if (!allowedStatuses.includes(paymentStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status."
      });
    }

    const existingInvoice = await Invoice.findById(invoice);

    if (!existingInvoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found."
      });
    }

    if (existingInvoice.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cannot receive payment for a cancelled invoice."
      });
    }

    if (paymentAmount > roundMoney(existingInvoice.dueAmount)) {
      return res.status(400).json({
        success: false,
        message: `Payment cannot exceed the remaining balance of ${existingInvoice.dueAmount}.`
      });
    }

    // A completed payment is applied to the invoice FIRST, in one atomic step
    // that only succeeds while enough balance is still due. Two cashiers
    // paying the same invoice at the same time can therefore never overpay it.
    let updatedInvoice = existingInvoice;

    if (paymentStatus === "completed") {
      updatedInvoice = await Invoice.findOneAndUpdate(
        {
          _id: existingInvoice._id,
          status: { $ne: "cancelled" },
          dueAmount: { $gte: paymentAmount }
        },
        { $inc: { paidAmount: paymentAmount } },
        { new: true }
      );

      if (!updatedInvoice) {
        return res.status(409).json({
          success: false,
          message:
            "This invoice was just updated by someone else. Please refresh and check the remaining balance."
        });
      }
    }

    let payment;

    try {
      payment = await Payment.create({
        paymentNumber: generateCode("PAY"),
        invoice: existingInvoice._id,
        reservation: existingInvoice.reservation,
        guest: existingInvoice.guest,
        amount: paymentAmount,
        paymentMethod,
        transactionId: transactionId || "",
        status: paymentStatus,
        paymentDate: new Date(),
        receivedBy: req.user.id,
        notes: notes || ""
      });
    } catch (createError) {
      // Undo the balance change so a failed save never loses money.
      if (paymentStatus === "completed") {
        await Invoice.updateOne(
          { _id: existingInvoice._id },
          { $inc: { paidAmount: -paymentAmount } }
        );
      }

      throw createError;
    }

    if (paymentStatus === "completed") {
      await updateInvoicePaymentStatus(updatedInvoice);
    }

    await notifyAudience(
      {
        roles: ["manager", "admin"],
        exclude: req.user.id
      },
      {
        title:
          paymentStatus === "completed"
            ? "Payment received"
            : paymentStatus === "failed"
            ? "Payment failed"
            : "Payment pending",
        message: `${payment.paymentNumber}: ${paymentAmount} via ${paymentMethod} for invoice ${existingInvoice.invoiceNumber} (${paymentStatus}).`,
        type: "payment",
        relatedId: payment._id,
        relatedModel: "Payment"
      }
    );

    const savedPayment = await Payment.findById(payment._id)
      .populate("invoice", "invoiceNumber totalAmount dueAmount")
      .populate("guest", "name email phone")
      .populate("receivedBy", "name");

    return res.status(201).json({
      success: true,
      message: "Payment recorded successfully.",
      payment: savedPayment
    });

  } catch (error) {
    next(error);
  }
};

const getPayments = async (req, res, next) => {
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
      "completed",
      "failed",
      "refunded"
    ];

    if (req.query.status) {
      if (!allowedStatuses.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment status."
        });
      }

      filter.status = req.query.status;
    }

    const allowedMethods = [
      "cash",
      "card",
      "bank_transfer",
      "online",
      "other"
    ];

    if (req.query.paymentMethod) {
      if (!allowedMethods.includes(req.query.paymentMethod)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment method."
        });
      }

      filter.paymentMethod = req.query.paymentMethod;
    }

    if (req.query.invoice) {
      filter.invoice = req.query.invoice;
    }

    if (req.query.guest) {
      filter.guest = req.query.guest;
    }

    if (req.query.reservation) {
      filter.reservation = req.query.reservation;
    }

    if (req.query.search) {
      const escapedSearch = req.query.search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.paymentNumber = {
        $regex: escapedSearch,
        $options: "i"
      };
    }

    const [payments, totalPayments] = await Promise.all([
      Payment.find(filter)
        .populate("invoice", "invoiceNumber totalAmount")
        .populate("guest", "name email phone")
        .populate("reservation", "reservationNumber")
        .populate("receivedBy", "name")
        .sort({ paymentDate: -1 })
        .skip(skip)
        .limit(limit),

      Payment.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Payments fetched successfully.",
      totalPayments,
      currentPage: page,
      totalPages: Math.ceil(totalPayments / limit),
      payments
    });

  } catch (error) {
    next(error);
  }
};

const getPaymentById = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate("invoice", "invoiceNumber totalAmount paidAmount dueAmount")
      .populate("guest", "name email phone")
      .populate("reservation", "reservationNumber")
      .populate("receivedBy", "name email");

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Payment details fetched successfully.",
      payment
    });

  } catch (error) {
    next(error);
  }
};

const refundPayment = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found."
      });
    }

    if (payment.status !== "completed") {
      return res.status(400).json({
        success: false,
        message: "Only completed payments can be refunded."
      });
    }

    const invoice = await Invoice.findById(payment.invoice);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Related invoice not found."
      });
    }

    if (invoice.paidAmount < payment.amount) {
      return res.status(400).json({
        success: false,
        message: "Invoice payment balance is inconsistent. Refund cannot be processed."
      });
    }

    payment.status = "refunded";

    if (req.body.notes !== undefined) {
      payment.notes = req.body.notes;
    }

    await payment.save();

    invoice.paidAmount = roundMoney(
      Math.max(0, invoice.paidAmount - payment.amount)
    );

    await updateInvoicePaymentStatus(invoice);

    await notifyAudience(
      {
        roles: ["manager", "admin"],
        exclude: req.user.id
      },
      {
        title: "Payment refunded",
        message: `${payment.paymentNumber}: ${payment.amount} refunded for invoice ${invoice.invoiceNumber}.`,
        type: "payment",
        relatedId: payment._id,
        relatedModel: "Payment"
      }
    );

    const savedPayment = await Payment.findById(payment._id)
      .populate("invoice", "invoiceNumber totalAmount paidAmount dueAmount")
      .populate("guest", "name email phone");

    return res.status(200).json({
      success: true,
      message: "Payment refund recorded successfully.",
      payment: savedPayment
    });

  } catch (error) {
    next(error);
  }
};

module.exports = {
  createPayment,
  getPayments,
  getPaymentById,
  refundPayment
};