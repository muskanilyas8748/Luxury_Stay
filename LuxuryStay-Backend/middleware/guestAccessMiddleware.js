const { hasGuestCheckedIn } = require("../utils/guestAccess");

const CHECK_IN_REQUIRED_MESSAGE =
  "Your dashboard unlocks after your first check-in. You can book a room in the meantime.";

// Lets a guest through only after at least one check-in.
const requireCheckIn = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Please login first."
      });
    }

    if (req.user.role !== "guest") return next();

    if (await hasGuestCheckedIn(req.user)) return next();

    return res.status(403).json({
      success: false,
      code: "CHECK_IN_REQUIRED",
      message: CHECK_IN_REQUIRED_MESSAGE
    });
  } catch (error) {
    next(error);
  }
};

// GET /portal/access: tells the frontend whether the dashboard is unlocked.
const getMyAccess = async (req, res, next) => {
  try {
    const hasCheckedIn = await hasGuestCheckedIn(req.user);

    return res.status(200).json({
      success: true,
      hasCheckedIn
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  requireCheckIn,
  getMyAccess,
  CHECK_IN_REQUIRED_MESSAGE
};