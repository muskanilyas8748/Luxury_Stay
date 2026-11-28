const Invoice = require("../models/Invoice");

const applyCancellationToInvoice = async (reservation, fee, userId) => {
  const cancellationFee = Number(fee) || 0;

  let invoice = await Invoice.findOne({ reservation: reservation._id });

  if (invoice && invoice.status === "cancelled") {
    return { invoice, refundDue: 0 };
  }

  if (cancellationFee <= 0) {
    if (!invoice) {
      return { invoice: null, refundDue: 0 };
    }

    if (invoice.paidAmount === 0) {
      invoice.status = "cancelled";
      await invoice.save();
      return { invoice, refundDue: 0 };
    }

    return { invoice, refundDue: invoice.paidAmount };
  }

  if (!invoice) {
    invoice = new Invoice({
      invoiceNumber: `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      reservation: reservation._id,
      guest: reservation.guest,
      paidAmount: 0,
      issueDate: new Date(),
      createdBy: userId || null
    });
  }

  invoice.roomCharges = 0;
  invoice.serviceCharges = 0;
  invoice.tax = 0;
  invoice.discount = 0;
  invoice.cancellationFee = cancellationFee;
  invoice.totalAmount = cancellationFee;
  invoice.dueAmount = Math.max(0, cancellationFee - invoice.paidAmount);

  const refundDue = Math.max(0, invoice.paidAmount - cancellationFee);

  if (invoice.dueAmount === 0) {
    invoice.status = "paid";
  } else if (invoice.paidAmount > 0) {
    invoice.status = "partially_paid";
  } else {
    invoice.status = "unpaid";
  }

  const note = `Cancellation fee for reservation ${reservation.reservationNumber}.`;
  invoice.notes = invoice.notes ? `${invoice.notes} ${note}` : note;

  await invoice.save();

  reservation.paymentStatus =
    invoice.status === "paid"
      ? "paid"
      : invoice.status === "partially_paid"
      ? "partially_paid"
      : "unpaid";

  await reservation.save();

  return { invoice, refundDue };
};

module.exports = { applyCancellationToInvoice };