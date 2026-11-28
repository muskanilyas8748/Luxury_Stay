const jwt = require("jsonwebtoken");

const generateToken = (user) => {
  if (!user || !user._id) {
    throw new Error("A valid user is required to generate a token.");
  }

  return jwt.sign(
    {
      id: user._id,
      tokenVersion: user.tokenVersion ?? 0,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
    }
  );
};

module.exports = generateToken;