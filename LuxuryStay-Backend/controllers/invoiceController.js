const Invoice = require("../models/Invoice");
const Reservation = require("../models/Reservation");
const Guest = require("../models/Guest");
const Payment = require("../models/Payment");
const Setting = require("../models/Setting");

const createInvoice = async (req, res, next) => {
  try {
    const {
      reservation,
      serviceCharges = 0,
      tax,
      discount = 0,
      dueDate,
      notes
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

    if (existingReservation.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This reservation is cancelled. Any cancellation fee is added to its invoice automatically."
      });
    }

    const existingInvoice = await Invoice.findOne({
      reservation: existingReservation._id
    });

    if (existingInvoice) {
      return res.status(409).json({
        success: false,
        message: "An invoice already exists for this reservation."
      });
    }

    const roomCharges = Number(existingReservation.totalAmount);
    const services = Number(serviceCharges);
    const discountAmount = Number(discount);

    let taxAmount;

    if (tax === undefined || tax === null || tax === "") {
      const settings = await Setting.findOne().select("taxPercentage");
      const taxRate = settings?.taxPercentage || 0;

      taxAmount = Number(
        (((roomCharges + services) * taxRate) / 100).toFixed(2)
      );
    } else {
      taxAmount = Number(tax);
    }

    if (
      !Number.isFinite(services) ||
      !Number.isFinite(taxAmount) ||
      !Number.isFinite(discountAmount) ||
      services < 0 ||
      taxAmount < 0 ||
      discountAmount < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Charges, tax and discount must be valid non-negative amounts."
      });
    }

    const totalAmount =
      roomCharges + services + taxAmount - discountAmount;

    if (totalAmount < 0) {
      return res.status(400).json({
        success: false,
        message: "Discount cannot exceed the total charges."
      });
    }

    let invoiceDueDate = null;

    if (dueDate !== undefined && dueDate !== null && dueDate !== "") {
      invoiceDueDate = new Date(dueDate);

      if (Number.isNaN(invoiceDueDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid invoice due date."
        });
      }
    }

    const invoice = await Invoice.create({
      invoiceNumber: `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      reservation: existingReservation._id,
      guest: existingReservation.guest,
      roomCharges,
      serviceCharges: services,
      tax: taxAmount,
      discount: discountAmount,
      totalAmount,
      paidAmount: 0,
      dueAmount: totalAmount,
      issueDate: new Date(),
      dueDate: invoiceDueDate,
      status: totalAmount === 0 ? "paid" : "unpaid",
      notes: notes || "",
      createdBy: req.user.id
    });

    const savedInvoice = await Invoice.findById(invoice._id)
      .populate("guest", "name email phone")
      .populate("reservation", "reservationNumber checkInDate checkOutDate");

    return res.status(201).json({
      success: true,
      message: "Invoice created successfully.",
      invoice: savedInvoice
    });

  } catch (error) {
    next(error);
  }
};

const getInvoices = async (req, res, next) => {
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
      "unpaid",
      "partially_paid",
      "paid",
      "cancelled"
    ];

    if (req.query.status) {
      if (!allowedStatuses.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid invoice status."
        });
      }

      filter.status = req.query.status;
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

      filter.invoiceNumber = {
        $regex: escapedSearch,
        $options: "i"
      };
    }

    const [invoices, totalInvoices] = await Promise.all([
      Invoice.find(filter)
        .populate("guest", "name email phone")
        .populate("reservation", "reservationNumber")
        .populate("createdBy", "name")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      Invoice.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Invoices fetched successfully.",
      totalInvoices,
      currentPage: page,
      totalPages: Math.ceil(totalInvoices / limit),
      invoices
    });

  } catch (error) {
    next(error);
  }
};

const getInvoiceById = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id)
      .populate("guest", "name email phone address")
      .populate("reservation", "reservationNumber checkInDate checkOutDate numberOfNights")
      .populate("createdBy", "name email");

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found."
      });
    }

    const payments = await Payment.find({
      invoice: invoice._id
    }).sort({ paymentDate: -1 });

    return res.status(200).json({
      success: true,
      message: "Invoice details fetched successfully.",
      invoice,
      payments
    });

  } catch (error) {
    next(error);
  }
};

const updateInvoice = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found."
      });
    }

    if (invoice.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cancelled invoices cannot be updated."
      });
    }

    const {
      serviceCharges,
      tax,
      discount,
      dueDate,
      notes
    } = req.body;

    const newServiceCharges =
      serviceCharges !== undefined
        ? Number(serviceCharges)
        : invoice.serviceCharges;

    const newTax =
      tax !== undefined
        ? Number(tax)
        : invoice.tax;

    const newDiscount =
      discount !== undefined
        ? Number(discount)
        : invoice.discount;

    if (
      !Number.isFinite(newServiceCharges) ||
      !Number.isFinite(newTax) ||
      !Number.isFinite(newDiscount) ||
      newServiceCharges < 0 ||
      newTax < 0 ||
      newDiscount < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Charges, tax and discount must be valid non-negative amounts."
      });
    }

    const totalAmount =
      invoice.roomCharges +
      (invoice.cancellationFee || 0) +
      newServiceCharges +
      newTax -
      newDiscount;

    if (totalAmount < invoice.paidAmount) {
      return res.status(400).json({
        success: false,
        message: "New invoice total cannot be less than the amount already paid."
      });
    }

    invoice.serviceCharges = newServiceCharges;
    invoice.tax = newTax;
    invoice.discount = newDiscount;
    invoice.totalAmount = totalAmount;
    invoice.dueAmount = totalAmount - invoice.paidAmount;

    if (dueDate !== undefined) {
      if (dueDate === null || dueDate === "") {
        invoice.dueDate = null;
      } else {
        const parsedDate = new Date(dueDate);

        if (Number.isNaN(parsedDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Invalid invoice due date."
          });
        }

        invoice.dueDate = parsedDate;
      }
    }

    if (notes !== undefined) {
      invoice.notes = notes;
    }

    if (invoice.dueAmount === 0) {
      invoice.status = "paid";
    } else if (invoice.paidAmount > 0) {
      invoice.status = "partially_paid";
    } else {
      invoice.status = "unpaid";
    }

    await invoice.save();

    return res.status(200).json({
      success: true,
      message: "Invoice updated successfully.",
      invoice
    });

  } catch (error) {
    next(error);
  }
};

const cancelInvoice = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found."
      });
    }

    if (invoice.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Invoice is already cancelled."
      });
    }

    const successfulPayment = await Payment.findOne({
      invoice: invoice._id,
      status: "completed"
    });

    if (successfulPayment) {
      return res.status(400).json({
        success: false,
        message: "Cannot cancel an invoice with completed payments. Refund or reverse the payment first."
      });
    }

    invoice.status = "cancelled";
    await invoice.save();

    return res.status(200).json({
      success: true,
      message: "Invoice cancelled successfully.",
      invoice
    });

  } catch (error) {
    next(error);
  }
};

module.exports = {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoice,
  cancelInvoice
};