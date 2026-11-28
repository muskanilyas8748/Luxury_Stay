const mongoose = require("mongoose");

const CATEGORIES = [
  "electronics",
  "documents",
  "jewelry",
  "clothing",
  "bags",
  "keys",
  "cards",
  "other"
];

const STATUSES = ["stored", "claimed", "returned", "disposed"];

const lostItemSchema = new mongoose.Schema(
  {
    referenceCode: {
      type: String,
      unique: true,
      required: true,
      trim: true
    },

    itemName: {
      type: String,
      required: [true, "Item name is required"],
      trim: true,
      minlength: [2, "Item name must contain at least 2 characters"],
      maxlength: [100, "Item name cannot exceed 100 characters"]
    },

    category: { type: String, enum: CATEGORIES, default: "other" },

    description: {
      type: String,
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters"],
      default: ""
    },

    foundLocation: {
      type: String,
      trim: true,
      maxlength: [120, "Location cannot exceed 120 characters"],
      default: ""
    },

    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", default: null },
    guest: { type: mongoose.Schema.Types.ObjectId, ref: "Guest", default: null },

    foundAt: { type: Date, default: Date.now },
    foundBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    storageLocation: {
      type: String,
      trim: true,
      maxlength: [80, "Storage location cannot exceed 80 characters"],
      default: ""
    },

    status: { type: String, enum: STATUSES, default: "stored" },

    claimantName: { type: String, trim: true, maxlength: 100, default: "" },
    claimantContact: { type: String, trim: true, maxlength: 80, default: "" },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    notes: { type: String, trim: true, maxlength: 500, default: "" }
  },
  { timestamps: true }
);

lostItemSchema.index({ status: 1, foundAt: -1 });
lostItemSchema.index({ category: 1 });
lostItemSchema.index({ itemName: "text", description: "text" });

const LostItem = mongoose.model("LostItem", lostItemSchema);

module.exports = LostItem;
module.exports.CATEGORIES = CATEGORIES;
module.exports.STATUSES = STATUSES;
