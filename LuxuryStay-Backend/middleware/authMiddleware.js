const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Guest = require("../models/Guest");

const protect = async (req, res, next) => {
  try {
    let token;

    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer ")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Access denied. Please login first.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated.",
      });
    }

    if (user.role === "guest") {
      const blockedGuest = await Guest.findOne({
        email: String(user.email).toLowerCase(),
        isBlocked: true,
      }).select("_id");

      if (blockedGuest) {
        return res.status(403).json({
          success: false,
          blocked: true,
          message:
            "Your account has been blocked. Please contact the hotel.",
        });
      }
    }

    const currentTokenVersion = user.tokenVersion ?? 0;
    const jwtTokenVersion = decoded.tokenVersion ?? 0;

    if (jwtTokenVersion !== currentTokenVersion) {
      return res.status(401).json({
        success: false,
        message: "Session expired. Please login again.",
      });
    }

    req.user = {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified === true,
      permissions: user.permissions || [],
    };

    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Session expired. Please login again.",
      });
    }

    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    next(error);
  }
};

module.exports = { protect };