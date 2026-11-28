const User = require("../models/User");

/*
|--------------------------------------------------------------------------
| PASSWORD POLICY
|--------------------------------------------------------------------------
| Everyone changes their own password from their own profile
| (PATCH /users/profile/password, PATCH /portal/password).
|
| When the admin edits another account (PUT /users/:id) a password can be
| set only for STAFF accounts. The admin cannot change a guest's password
| (or another admin's).
*/

const STAFF_ROLES = ["manager", "receptionist", "housekeeping", "maintenance"];

const ADMIN_PASSWORD_MESSAGE =
  "The admin can change the password of staff accounts only. Guests and other admins change their own password from their profile.";

const adminPasswordPolicy = async (req, res, next) => {
  try {
    const body = req.body || {};

    if (body.password === undefined) return next();

    const target = await User.findById(req.params.id).select("role");

    // Unknown account: the controller answers with "User not found".
    if (!target) return next();

    // Own account is always fine.
    if (String(target._id) === String(req.user.id)) return next();

    if (STAFF_ROLES.includes(target.role)) return next();

    return res.status(403).json({
      success: false,
      message: ADMIN_PASSWORD_MESSAGE
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  adminPasswordPolicy,
  STAFF_ROLES,
  ADMIN_PASSWORD_MESSAGE
};