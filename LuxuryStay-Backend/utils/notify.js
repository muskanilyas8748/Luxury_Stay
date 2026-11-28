const User = require("../models/User");
const Notification = require("../models/Notification");
const {
  getRules,
  isTypeEnabled,
  filterRoles
} = require("./notificationRules");

const clip = (text, max) => String(text || "").trim().slice(0, max);

const buildDoc = (
  recipient,
  { title, message, type, priority, relatedId, relatedModel }
) => ({
  recipient,
  title: clip(title, 100),
  message: clip(message, 500),
  type: type || "system",
  priority: priority === "critical" ? "critical" : "normal",
  relatedId: relatedId || null,
  relatedModel: relatedModel || null
});

const notifyUser = async (userId, payload) => {
  try {
    if (!userId) return;

    const rules = await getRules();
    if (!isTypeEnabled(rules, payload.type)) return;

    await Notification.create(buildDoc(userId, payload));
  } catch (error) {
    console.error("Notification failed:", error.message);
  }
};

const notifyRoles = async (roles, payload) => {
  try {
    const rules = await getRules();
    if (!isTypeEnabled(rules, payload.type)) return;

    const allowedRoles = filterRoles(rules, payload.type, roles);
    if (!allowedRoles.length) return;

    const users = await User.find({
      role: { $in: allowedRoles },
      isActive: true
    }).select("_id");

    if (!users.length) return;

    await Notification.insertMany(
      users.map((user) => buildDoc(user._id, payload))
    );
  } catch (error) {
    console.error("Notification failed:", error.message);
  }
};

const notifyAudience = async (
  { userIds = [], roles = [], exclude = null } = {},
  payload
) => {
  try {
    const rules = await getRules();
    if (!isTypeEnabled(rules, payload.type)) return;

    const ids = new Set(
      userIds.filter(Boolean).map((id) => String(id))
    );

    const allowedRoles = filterRoles(rules, payload.type, roles);

    if (allowedRoles.length) {
      const users = await User.find({
        role: { $in: allowedRoles },
        isActive: true
      }).select("_id");

      users.forEach((user) => ids.add(String(user._id)));
    }

    if (exclude) {
      ids.delete(String(exclude));
    }

    if (!ids.size) return;

    await Notification.insertMany(
      [...ids].map((id) => buildDoc(id, payload))
    );
  } catch (error) {
    console.error("Notification failed:", error.message);
  }
};

const notifyGuest = async (guest, payload) => {
  try {
    if (!guest || !guest.email) return;

    const rules = await getRules();
    if (!isTypeEnabled(rules, payload.type)) return;

    const user = await User.findOne({
      email: String(guest.email).toLowerCase(),
      role: "guest",
      isActive: true
    }).select("_id");

    if (!user) return;

    await Notification.create(buildDoc(user._id, payload));
  } catch (error) {
    console.error("Notification failed:", error.message);
  }
};

// Critical alerts always reach the manager and admin. They use the locked
// "system" type, so an admin notification rule can never switch them off.
const notifyCritical = async (payload, exclude = null) => {
  try {
    const users = await User.find({
      role: { $in: ["manager", "admin"] },
      isActive: true
    }).select("_id");

    const recipients = users.filter(
      (user) => !exclude || String(user._id) !== String(exclude)
    );

    if (!recipients.length) return;

    await Notification.insertMany(
      recipients.map((user) =>
        buildDoc(user._id, {
          ...payload,
          title: `CRITICAL: ${payload.title}`,
          type: "system",
          priority: "critical"
        })
      )
    );
  } catch (error) {
    console.error("Critical notification failed:", error.message);
  }
};

module.exports = {
  notifyUser,
  notifyRoles,
  notifyAudience,
  notifyGuest,
  notifyCritical
};