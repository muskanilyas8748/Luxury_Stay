const Guest = require("../models/Guest");
const Stay = require("../models/Stay");

/*
|--------------------------------------------------------------------------
| GUEST CHECK-IN ACCESS
|--------------------------------------------------------------------------
| A guest may sign in and book rooms right away, but the guest dashboard
| (services, maintenance, feedback ...) opens only after the hotel has
| checked the guest in at least once. A stay that is checked in, or was
| already checked out, counts.
*/

const hasGuestCheckedIn = async (user) => {
  if (!user || !user.email) return false;

  const guest = await Guest.findOne({
    email: String(user.email).toLowerCase()
  }).select("_id");

  if (!guest) return false;

  const stay = await Stay.exists({
    guest: guest._id,
    actualCheckIn: { $ne: null },
    status: { $in: ["checked_in", "checked_out"] }
  });

  return Boolean(stay);
};

module.exports = { hasGuestCheckedIn };