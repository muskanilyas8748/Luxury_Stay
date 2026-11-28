const User = require("../models/User");
const Guest = require("../models/Guest");
const Reservation = require("../models/Reservation");
const Invoice = require("../models/Invoice");
const Payment = require("../models/Payment");
const Feedback = require("../models/Feedback");
const ServiceRequest = require("../models/ServiceRequest");
const MaintenanceRequest = require("../models/MaintenanceRequest");

/*
|--------------------------------------------------------------------------
| EXPORT MY DATA (GDPR "right of access / data portability")
|--------------------------------------------------------------------------
| A signed-in guest can download everything the hotel stores about them.
| The frontend turns this response into a readable Excel and PDF file, so
| room ids, invoice ids and booking ids are replaced here by the room number,
| invoice number and booking number the guest actually knows.
| Passwords and security tokens are never included.
*/

const roomPopulate = {
  path: "room",
  select: "roomNumber floor",
  populate: { path: "roomType", select: "name" }
};

const exportMyData = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found."
      });
    }

    const guest = await Guest.findOne({
      email: String(user.email).toLowerCase()
    }).lean();

    const guestId = guest?._id;

    const [
      reservations,
      invoices,
      payments,
      feedback,
      serviceRequests,
      maintenance
    ] = await Promise.all([
      guestId
        ? Reservation.find({ guest: guestId })
            .populate(roomPopulate)
            .sort({ createdAt: -1 })
            .lean()
        : [],
      guestId
        ? Invoice.find({ guest: guestId })
            .populate("reservation", "reservationNumber")
            .sort({ issueDate: -1 })
            .lean()
        : [],
      guestId
        ? Payment.find({ guest: guestId })
            .populate("invoice", "invoiceNumber")
            .populate("reservation", "reservationNumber")
            .sort({ paymentDate: -1 })
            .lean()
        : [],
      guestId
        ? Feedback.find({ guest: guestId })
            .populate("reservation", "reservationNumber")
            .sort({ createdAt: -1 })
            .lean()
        : [],
      guestId
        ? ServiceRequest.find({ guest: guestId })
            .populate(roomPopulate)
            .sort({ requestedAt: -1 })
            .lean()
        : [],
      MaintenanceRequest.find({ reportedBy: user._id })
        .populate(roomPopulate)
        .sort({ reportedAt: -1 })
        .lean()
    ]);

    const account = {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone || "",
      role: user.role,
      isEmailVerified: user.isEmailVerified === true,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    };

    const payload = {
      exportedAt: new Date().toISOString(),
      hotelName: process.env.HOTEL_NAME || "LuxuryStay Hospitality",
      currency: process.env.HOTEL_CURRENCY || "PKR",
      note: "This file contains the personal data LuxuryStay Hospitality stores about you.",
      account,
      guestProfile: guest || null,
      reservations,
      invoices,
      payments,
      feedback,
      serviceRequests,
      maintenanceRequests: maintenance
    };

    return res.status(200).json({ success: true, data: payload });
  } catch (error) {
    next(error);
  }
};

module.exports = { exportMyData };