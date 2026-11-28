const mongoose = require("mongoose");

const LostItem = require("../models/LostItem");
const generateCode = require("../utils/generateCode");
const { notifyGuest } = require("../utils/notify");

const { CATEGORIES, STATUSES } = LostItem;

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

const escapeRegex = (value) =>
  String(value).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const populateItem = (query) =>
  query
    .populate("room", "roomNumber floor")
    .populate("guest", "name phone email")
    .populate("foundBy", "name role")
    .populate("resolvedBy", "name role");

const cleanText = (value, max) =>
  value === undefined || value === null ? undefined : String(value).trim().slice(0, max);

const buildData = (body = {}) => {
  const data = {};

  const itemName = cleanText(body.itemName, 100);
  if (itemName !== undefined) data.itemName = itemName;

  if (body.category !== undefined) data.category = body.category;

  const description = cleanText(body.description, 500);
  if (description !== undefined) data.description = description;

  const foundLocation = cleanText(body.foundLocation, 120);
  if (foundLocation !== undefined) data.foundLocation = foundLocation;

  const storageLocation = cleanText(body.storageLocation, 80);
  if (storageLocation !== undefined) data.storageLocation = storageLocation;

  const notes = cleanText(body.notes, 500);
  if (notes !== undefined) data.notes = notes;

  if (body.room !== undefined) data.room = body.room || null;
  if (body.guest !== undefined) data.guest = body.guest || null;

  if (body.foundAt) data.foundAt = new Date(body.foundAt);

  return data;
};

const validateData = (data, { partial = false } = {}) => {
  if (!partial && !data.itemName) return "Item name is required.";
  if (data.itemName !== undefined && data.itemName.length < 2) {
    return "Item name must contain at least 2 characters.";
  }
  if (data.category !== undefined && !CATEGORIES.includes(data.category)) {
    return "Invalid category.";
  }
  if (data.room && !isValidId(data.room)) return "Invalid room.";
  if (data.guest && !isValidId(data.guest)) return "Invalid guest.";
  if (data.foundAt && Number.isNaN(data.foundAt.getTime())) {
    return "Invalid date found.";
  }
  if (data.foundAt && data.foundAt.getTime() > Date.now() + 5 * 60 * 1000) {
    return "Date found cannot be in the future.";
  }
  return null;
};

// GET /api/v1/lost-found
const getItems = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 12));

    const filter = {};

    if (req.query.status && req.query.status !== "all") {
      if (!STATUSES.includes(req.query.status)) {
        return fail(res, 400, "Invalid status.");
      }
      filter.status = req.query.status;
    }

    if (req.query.category && req.query.category !== "all") {
      if (!CATEGORIES.includes(req.query.category)) {
        return fail(res, 400, "Invalid category.");
      }
      filter.category = req.query.category;
    }

    if (req.query.search && String(req.query.search).trim()) {
      const rx = new RegExp(escapeRegex(req.query.search), "i");
      filter.$or = [
        { itemName: rx },
        { description: rx },
        { referenceCode: rx },
        { foundLocation: rx },
        { claimantName: rx }
      ];
    }

    const [items, total] = await Promise.all([
      populateItem(
        LostItem.find(filter)
          .sort({ foundAt: -1, createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      ),
      LostItem.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Lost and found items fetched successfully.",
      items,
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/lost-found/stats
const getStats = async (req, res, next) => {
  try {
    const rows = await LostItem.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]);

    const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
    rows.forEach((row) => {
      counts[row._id] = row.count;
    });

    const oldCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const oldStored = await LostItem.countDocuments({
      status: "stored",
      foundAt: { $lt: oldCutoff }
    });

    return res.status(200).json({
      success: true,
      stats: {
        ...counts,
        total: Object.values(counts).reduce((a, b) => a + b, 0),
        oldStored
      }
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/lost-found
const createItem = async (req, res, next) => {
  try {
    const data = buildData(req.body);
    const problem = validateData(data);
    if (problem) return fail(res, 400, problem);

    const item = await LostItem.create({
      ...data,
      referenceCode: generateCode("LF"),
      foundBy: req.user.id,
      foundAt: data.foundAt || new Date()
    });

    const saved = await populateItem(LostItem.findById(item._id));

    return res.status(201).json({
      success: true,
      message: "Item logged successfully.",
      item: saved
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/lost-found/:id
const updateItem = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 404, "Item not found.");

    const data = buildData(req.body);
    const problem = validateData(data, { partial: true });
    if (problem) return fail(res, 400, problem);

    const item = await LostItem.findById(req.params.id);
    if (!item) return fail(res, 404, "Item not found.");

    if (item.status !== "stored") {
      return fail(res, 400, "Only items that are still in storage can be edited.");
    }

    Object.assign(item, data);
    await item.save();

    const saved = await populateItem(LostItem.findById(item._id));

    return res.status(200).json({
      success: true,
      message: "Item updated successfully.",
      item: saved
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/lost-found/:id/status
const changeStatus = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 404, "Item not found.");

    const { status } = req.body || {};
    if (!STATUSES.includes(status)) return fail(res, 400, "Invalid status.");

    const item = await LostItem.findById(req.params.id).populate(
      "guest",
      "name email"
    );
    if (!item) return fail(res, 404, "Item not found.");

    if (status === "stored") {
      // Re-opening an item is allowed (e.g. a claim fell through).
      item.claimantName = "";
      item.claimantContact = "";
      item.resolvedAt = null;
      item.resolvedBy = null;
    } else {
      const claimantName = cleanText(req.body.claimantName, 100) || "";

      if (["claimed", "returned"].includes(status) && !claimantName) {
        return fail(res, 400, "Please enter who is collecting the item.");
      }

      item.claimantName = claimantName;
      item.claimantContact = cleanText(req.body.claimantContact, 80) || "";
      item.resolvedAt = new Date();
      item.resolvedBy = req.user.id;
    }

    if (req.body.notes !== undefined) {
      item.notes = cleanText(req.body.notes, 500) || "";
    }

    item.status = status;
    await item.save();

    if (item.guest && ["claimed", "returned"].includes(status)) {
      await notifyGuest(item.guest, {
        title: "Your item has been handed over",
        message: `${item.itemName} (${item.referenceCode}) is marked as ${status}.`,
        type: "system"
      });
    }

    const saved = await populateItem(LostItem.findById(item._id));

    return res.status(200).json({
      success: true,
      message: "Item status updated.",
      item: saved
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/v1/lost-found/:id
const deleteItem = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 404, "Item not found.");

    const item = await LostItem.findByIdAndDelete(req.params.id);
    if (!item) return fail(res, 404, "Item not found.");

    return res.status(200).json({
      success: true,
      message: "Item deleted successfully."
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getItems,
  getStats,
  createItem,
  updateItem,
  changeStatus,
  deleteItem
};
