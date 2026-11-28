const mongoose = require("mongoose");

const lineItemSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: [true, "Charge description is required"],
      trim: true,
      maxlength: [200, "Charge description cannot exceed 200 characters"]
    },

    quantity: {
      type: Number,
      default: 1,
      min: [1, "Quantity must be at least 1"]
    },

    unitPrice: {
      type: Number,
      default: 0,
      min: [0, "Unit price cannot be negative"]
    },

    amount: {
      type: Number,
      required: [true, "Charge amount is required"],
      min: [0, "Charge amount cannot be negative"]
    },

    serviceRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceRequest",
      default: null
    },

    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    addedAt: {
      type: Date,
      default: Date.now
    }
  }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: [true, "Invoice number is required"],
      unique: true,
      trim: true
    },

    reservation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Reservation",
      required: [true, "Reservation is required"]
    },

    guest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Guest",
      required: [true, "Guest is required"]
    },

    roomCharges: {
      type: Number,
      required: true,
      min: [0, "Room charges cannot be negative"]
    },

    serviceCharges: {
      type: Number,
      default: 0,
      min: [0, "Service charges cannot be negative"]
    },

    tax: {
      type: Number,
      default: 0,
      min: [0, "Tax cannot be negative"]
    },

    discount: {
      type: Number,
      default: 0,
      min: [0, "Discount cannot be negative"]
    },

    cancellationFee: {
      type: Number,
      default: 0,
      min: [0, "Cancellation fee cannot be negative"]
    },

    lineItems: {
      type: [lineItemSchema],
      default: []
    },

    totalAmount: {
      type: Number,
      required: [true, "Total amount is required"],
      min: [0, "Total amount cannot be negative"]
    },

    paidAmount: {
      type: Number,
      default: 0,
      min: [0, "Paid amount cannot be negative"]
    },

    dueAmount: {
      type: Number,
      required: [true, "Due amount is required"],
      min: [0, "Due amount cannot be negative"]
    },

    issueDate: {
      type: Date,
      default: Date.now
    },

    dueDate: {
      type: Date,
      default: null
    },

    status: {
      type: String,
      enum: [
        "unpaid",
        "partially_paid",
        "paid",
        "cancelled"
      ],
      default: "unpaid"
    },

    notes: {
      type: String,
      trim: true,
      default: ""
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  {
    timestamps: true
  }
);

invoiceSchema.index({ invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ reservation: 1 });
// One live (not cancelled) invoice per reservation, enforced by the database,
// so a double click on "Generate bill" can never create two invoices.
invoiceSchema.index(
  { reservation: 1 },
  {
    unique: true,
    name: "one_live_invoice_per_reservation",
    partialFilterExpression: {
      status: { $in: ["unpaid", "partially_paid", "paid"] }
    }
  }
);
invoiceSchema.index({ guest: 1 });
invoiceSchema.index({ status: 1 });
invoiceSchema.index({ issueDate: -1 });

const Invoice = mongoose.model("Invoice", invoiceSchema);

module.exports = Invoice;