const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const User = require("../models/User");
const Guest = require("../models/Guest");
const generateToken = require("../utils/generateToken");
const sendEmail = require("../utils/sendEmail");
const { getEffectivePermissions } = require("../utils/permissions");

const {
  verificationEmail,
  passwordResetEmail,
} = require("../utils/emailTemplates");

const VERIFICATION_TOKEN_EXPIRY = 30 * 60 * 1000;
const PASSWORD_RESET_TOKEN_EXPIRY = 15 * 60 * 1000;

const API_BASE_URL =
  process.env.API_BASE_URL || "http://localhost:5000/api/v1";

const BACKGROUND_IMAGE_URL = "/public/background.webp";

const normalizeEmail = (email) =>
  String(email || "").trim().toLowerCase();

const createSecureToken = () =>
  crypto.randomBytes(32).toString("hex");

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const isValidPassword = (password) =>
  typeof password === "string" &&
  password.length >= 8 &&
  password.length <= 128;

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });

const getPageStyles = () => `
  * {
    box-sizing: border-box;
  }

  html {
    min-height: 100%;
  }

  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 28px 18px;
    position: relative;
    overflow-x: hidden;

    background-color: #0F0B10;
    background-image:
      url("${BACKGROUND_IMAGE_URL}");

    background-size: cover;
    background-position: center;
    background-repeat: no-repeat;
    background-attachment: fixed;

    color: #E3D0C4;
    font-family: Arial, Helvetica, sans-serif;
  }

  body::before {
    content: "";
    position: fixed;
    inset: 0;
    pointer-events: none;

    background:
      radial-gradient(
        circle at 15% 20%,
        rgba(142, 100, 64, 0.18),
        transparent 35%
      ),
      radial-gradient(
        circle at 85% 80%,
        rgba(29, 18, 31, 0.20),
        transparent 40%
      ),
      linear-gradient(
        rgba(29, 18, 31, 0.20),
        rgba(29, 18, 31, 0.20)
      );
  }

  .page-wrapper {
    position: relative;
    z-index: 1;
    width: 100%;
    display: flex;
    justify-content: center;
  }

  .luxury-card {
    position: relative;
    width: 100%;
    max-width: 530px;
    padding: 48px 42px 40px;

    text-align: center;

    background:
      linear-gradient(
        rgba(29, 18, 31, 0.20),
        rgba(29, 18, 31, 0.20)
      ),
      linear-gradient(
        145deg,
        rgba(44, 34, 38, 0.94),
        rgba(23, 17, 22, 0.95)
      );

    border: 1px solid rgba(190, 165, 149, 0.38);
    border-radius: 26px;

    box-shadow:
      0 40px 100px rgba(8, 3, 10, 0.68),
      0 0 0 6px rgba(29, 18, 31, 0.20),
      0 0 60px rgba(142, 100, 64, 0.12),
      inset 0 1px 0 rgba(227, 208, 196, 0.12),
      inset 0 0 40px rgba(29, 18, 31, 0.20);

    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
  }

  .luxury-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 15%;
    width: 70%;
    height: 1px;

    background: linear-gradient(
      90deg,
      transparent,
      #BEA595,
      transparent
    );
  }

  .brand-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;

    width: 76px;
    height: 76px;
    margin-bottom: 25px;

    border: 1px solid rgba(190, 165, 149, 0.6);
    border-radius: 50%;

    background:
      radial-gradient(circle at 30% 25%, rgba(190, 165, 149, 0.18), transparent 60%),
      rgba(15, 11, 16, 0.55);

    color: #BEA595;
    font-family: Georgia, serif;
    font-size: 37px;

    box-shadow:
      0 0 35px rgba(142, 100, 64, 0.15),
      inset 0 0 20px rgba(142, 100, 64, 0.08);
  }

  .eyebrow {
    margin-bottom: 13px;

    color: #BEA595;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 4px;
    text-transform: uppercase;
  }

  h1 {
    margin: 0 0 17px;

    color: #E3D0C4;
    font-family: Georgia, "Times New Roman", serif;
    font-size: clamp(27px, 5vw, 37px);
    font-weight: 400;
    line-height: 1.25;

    background: linear-gradient(110deg, #BEA595 0%, #F4E8DE 50%, #BEA595 100%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .description {
    max-width: 390px;
    margin: 0 auto;

    color: rgba(227, 208, 196, 0.82);
    font-size: 14px;
    line-height: 1.9;
  }

  .gold-divider {
    width: 65px;
    height: 1px;
    margin: 27px auto;

    background: linear-gradient(
      90deg,
      transparent,
      #8E6440,
      #BEA595,
      transparent
    );
  }

  .status-label {
    display: inline-block;
    margin-top: 22px;
    padding: 9px 17px;

    border: 1px solid rgba(190, 165, 149, 0.38);
    border-radius: 50px;

    color: #BEA595;
    background: linear-gradient(rgba(29, 18, 31, 0.20), rgba(29, 18, 31, 0.20)), rgba(142, 100, 64, 0.16);

    font-size: 10px;
    font-weight: 600;
    letter-spacing: 2px;
    text-transform: uppercase;
  }

  .brand-name {
    margin-top: 34px;

    color: #BEA595;
    font-family: Georgia, serif;
    font-size: 12px;
    letter-spacing: 4px;
    text-transform: uppercase;
  }

  .brand-subtitle {
    margin-top: 8px;

    color: rgba(227, 208, 196, 0.55);
    font-size: 9px;
    letter-spacing: 2px;
    text-transform: uppercase;
  }

  .form-intro {
    margin: 0 auto 25px;
    max-width: 370px;

    color: rgba(227, 208, 196, 0.8);
    font-size: 13px;
    line-height: 1.8;
  }

  .form-group {
    margin-top: 19px;
    text-align: left;
  }

  label {
    display: block;
    margin-bottom: 9px;

    color: #BEA595;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 1px;
  }

  input {
    display: block;
    width: 100%;
    height: 52px;
    padding: 0 16px;

    border: 1px solid rgba(190, 165, 149, 0.3);
    border-radius: 9px;

    outline: none;
    background: rgba(15, 11, 16, 0.72);

    color: #E3D0C4;
    font-size: 14px;

    transition: border-color 0.25s, box-shadow 0.25s;
  }

  input::placeholder {
    color: rgba(227, 208, 196, 0.4);
  }

  input:focus {
    border-color: #BEA595;
    box-shadow: 0 0 0 3px rgba(190, 165, 149, 0.1);
  }

  button {
    width: 100%;
    min-height: 54px;
    margin-top: 27px;
    padding: 14px 20px;

    border: 1px solid #BEA595;
    border-radius: 9px;

    background: linear-gradient(
      120deg,
      #8E6440,
      #BEA595,
      #8E6440
    );

    color: #0F0B10;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 2px;
    text-transform: uppercase;

    cursor: pointer;

    transition:
      transform 0.25s,
      box-shadow 0.25s,
      filter 0.25s;
  }

  button:hover {
    transform: translateY(-2px);
    filter: brightness(1.08);

    box-shadow:
      0 10px 30px rgba(142, 100, 64, 0.28);
  }

  button:active {
    transform: translateY(0);
  }

  .security-note {
    margin-top: 20px;

    color: rgba(227, 208, 196, 0.52);
    font-size: 11px;
    line-height: 1.7;
  }

  @media (max-width: 520px) {
    body {
      padding: 18px 13px;
      background-attachment: scroll;
    }

    .luxury-card {
      padding: 39px 23px 32px;
      border-radius: 17px;
    }

    .brand-mark {
      width: 67px;
      height: 67px;
      font-size: 32px;
    }

    .brand-name {
      font-size: 10px;
      letter-spacing: 3px;
    }
  }
`;

const renderLuxuryPage = (title, content) => `
  <!DOCTYPE html>
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta
        name="viewport"
        content="width=device-width, initial-scale=1.0"
      />

      <meta
        name="theme-color"
        content="#1D121F"
      />

      <title>${escapeHtml(title)} | LuxuryStay Hospitality</title>

      <style>
        ${getPageStyles()}
      </style>
    </head>

    <body>
      <div class="page-wrapper">
        ${content}
      </div>
    </body>
  </html>
`;

const sendVerificationPage = (res, success, message) => {
  const title = success
    ? "Email Verified"
    : "Verification Failed";

  const symbol = success ? "✓" : "!";

  const status = success
    ? "VERIFICATION COMPLETE"
    : "VERIFICATION UNSUCCESSFUL";

  const content = `
    <main class="luxury-card">

      <div class="brand-mark">
        ${symbol}
      </div>

      <div class="eyebrow">
        LUXURY HOSPITALITY EXPERIENCE
      </div>

      <h1>${title}</h1>

      <div class="gold-divider"></div>

      <p class="description">
        ${escapeHtml(message)}
      </p>

      <div class="status-label">
        ${status}
      </div>

      <div class="brand-name">
        LuxuryStay
      </div>

      <div class="brand-subtitle">
        Hospitality & Excellence
      </div>

    </main>
  `;

  return res
    .status(success ? 200 : 400)
    .send(renderLuxuryPage(title, content));
};

const sendPasswordResetResultPage = (
  res,
  success,
  message,
  statusCode
) => {
  const title = success
    ? "Password Reset Successful"
    : "Password Reset Failed";

  const symbol = success ? "✓" : "!";

  const status = success
    ? "PASSWORD UPDATED"
    : "ACTION REQUIRED";

  const content = `
    <main class="luxury-card">

      <div class="brand-mark">
        ${symbol}
      </div>

      <div class="eyebrow">
        ACCOUNT SECURITY
      </div>

      <h1>${title}</h1>

      <div class="gold-divider"></div>

      <p class="description">
        ${escapeHtml(message)}
      </p>

      <div class="status-label">
        ${status}
      </div>

      <div class="brand-name">
        LuxuryStay
      </div>

      <div class="brand-subtitle">
        Hospitality & Excellence
      </div>

    </main>
  `;

  return res
    .status(statusCode)
    .send(renderLuxuryPage(title, content));
};

const sendPasswordResetPage = (res, token) => {
  const safeToken = escapeHtml(token);

  const content = `
    <main class="luxury-card">

      <div class="brand-mark">
        ✦
      </div>

      <div class="eyebrow">
        SECURE ACCOUNT RECOVERY
      </div>

      <h1>Reset Your Password</h1>

      <div class="gold-divider"></div>

      <p class="form-intro">
        Create a new secure password for your
        LuxuryStay Hospitality account.
        Your security is our priority.
      </p>

      <form
        method="POST"
        action="/api/v1/auth/reset-password"
      >

        <input
          type="hidden"
          name="token"
          value="${safeToken}"
        />

        <div class="form-group">
          <label for="password">
            NEW PASSWORD
          </label>

          <input
            id="password"
            name="password"
            type="password"
            minlength="8"
            maxlength="128"
            autocomplete="new-password"
            placeholder="Enter your new password"
            required
          />
        </div>

        <div class="form-group">
          <label for="confirmPassword">
            CONFIRM PASSWORD
          </label>

          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            minlength="8"
            maxlength="128"
            autocomplete="new-password"
            placeholder="Confirm your new password"
            required
          />
        </div>

        <button type="submit">
          Reset Password
        </button>

      </form>

      <p class="security-note">
        This secure password reset link can only be
        used once and expires after 15 minutes.
      </p>

      <div class="brand-name">
        LuxuryStay
      </div>

      <div class="brand-subtitle">
        Hospitality & Excellence
      </div>

    </main>
  `;

  return res
    .status(200)
    .send(renderLuxuryPage("Reset Password", content));
};

const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required.",
      });
    }

    const trimmedName = String(name).trim();
    const normalizedEmail = normalizeEmail(email);

    if (trimmedName.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Name must be at least 2 characters long.",
      });
    }

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    if (!isValidPassword(password)) {
      return res.status(400).json({
        success: false,
        message: "Password must be between 8 and 128 characters.",
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const verificationToken = createSecureToken();

    const user = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
      phone: phone ? String(phone).trim() : undefined,
      role: "guest",
      isActive: true,
      isEmailVerified: false,
      emailVerificationToken: hashToken(verificationToken),
      emailVerificationExpires: new Date(
        Date.now() + VERIFICATION_TOKEN_EXPIRY
      ),
      tokenVersion: 0,
    });

    const verificationUrl =
      `${API_BASE_URL}/auth/verify-email?token=${encodeURIComponent(verificationToken)}`;

    let emailSent = false;

    try {
      const emailContent = verificationEmail({
        name: user.name,
        verificationUrl,
      });

      await sendEmail({
        to: user.email,
        subject: emailContent.subject,
        html: emailContent.html,
      });

      emailSent = true;
    } catch (emailError) {
      console.error(
        "Registration verification email failed:",
        emailError
      );
    }

    return res.status(201).json({
      success: true,
      message: emailSent
        ? "Registration successful. Please verify your email address."
        : "Registration successful, but verification email could not be sent. Please request a new verification email.",
      emailSent,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    next(error);
  }
};

const verifyEmail = async (req, res, next) => {
  const isBrowserRequest = req.method === "GET";

  try {
    const token = isBrowserRequest
      ? req.query.token
      : req.body.token;

    if (!token) {
      if (isBrowserRequest) {
        return sendVerificationPage(
          res,
          false,
          "The verification token is missing. Please use the latest verification email."
        );
      }

      return res.status(400).json({
        success: false,
        message: "Verification token is required.",
      });
    }

    const hashedToken = hashToken(token);

    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpires: { $gt: new Date() },
    }).select(
      "+emailVerificationToken +emailVerificationExpires"
    );

    if (!user) {
      if (isBrowserRequest) {
        return sendVerificationPage(
          res,
          false,
          "This verification link is invalid or has expired. Please request a new verification email."
        );
      }

      return res.status(400).json({
        success: false,
        message: "Verification link is invalid or has expired.",
      });
    }

    if (!user.isActive) {
      if (isBrowserRequest) {
        return sendVerificationPage(
          res,
          false,
          "This account has been deactivated. Please contact support."
        );
      }

      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated.",
      });
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;

    await user.save();

    if (isBrowserRequest) {
      return sendVerificationPage(
        res,
        true,
        "Your email address has been successfully verified. You can now return to LuxuryStay and log in to your account."
      );
    }

    return res.status(200).json({
      success: true,
      message: "Email verified successfully. You can now login.",
    });
  } catch (error) {
    if (isBrowserRequest) {
      console.error(
        "Browser email verification failed:",
        error
      );

      return sendVerificationPage(
        res,
        false,
        "Something went wrong while verifying your email. Please try again later."
      );
    }

    next(error);
  }
};

const resendVerification = async (req, res, next) => {
  try {
    const normalizedEmail = normalizeEmail(req.body.email);

    if (!normalizedEmail || !isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    const genericMessage =
      "If an unverified account exists with this email, a verification email will be sent.";

    const user = await User.findOne({
      email: normalizedEmail,
    });

    if (
      !user ||
      user.isEmailVerified === true ||
      !user.isActive
    ) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
      });
    }

    const verificationToken = createSecureToken();

    user.emailVerificationToken = hashToken(verificationToken);

    user.emailVerificationExpires = new Date(
      Date.now() + VERIFICATION_TOKEN_EXPIRY
    );

    await user.save();

    const verificationUrl =
      `${API_BASE_URL}/auth/verify-email?token=${encodeURIComponent(verificationToken)}`;

    try {
      const emailContent = verificationEmail({
        name: user.name,
        verificationUrl,
      });

      await sendEmail({
        to: user.email,
        subject: emailContent.subject,
        html: emailContent.html,
      });
    } catch (emailError) {
      console.error(
        "Resend verification email failed:",
        emailError
      );

      return res.status(500).json({
        success: false,
        message: "Unable to send verification email. Please try again later.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Verification email sent successfully. Please check your inbox.",
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const normalizedEmail = normalizeEmail(req.body.email);
    const { password } = req.body;

    if (!normalizedEmail || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated. Please contact support.",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (user.isEmailVerified !== true) {
      return res.status(403).json({
        success: false,
        emailNotVerified: true,
        message: "Please verify your email address before logging in.",
      });
    }

    if (user.role === "guest") {
      const blockedGuest = await Guest.findOne({
        email: normalizedEmail,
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

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        profileImage: user.profileImage,
        role: user.role,
        permissions: getEffectivePermissions(user),
        isEmailVerified: user.isEmailVerified,
      },
    });
  } catch (error) {
    next(error);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    const normalizedEmail = normalizeEmail(req.body.email);

    if (!normalizedEmail || !isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    const genericMessage =
      "If an eligible account exists with this email, a password reset link will be sent.";

    const user = await User.findOne({
      email: normalizedEmail,
      isActive: true,
      isEmailVerified: true,
    });

    if (!user) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
      });
    }

    const resetToken = createSecureToken();

    user.passwordResetToken = hashToken(resetToken);

    user.passwordResetExpires = new Date(
      Date.now() + PASSWORD_RESET_TOKEN_EXPIRY
    );

    await user.save();

    const resetUrl =
      `${API_BASE_URL}/auth/reset-password?token=${encodeURIComponent(resetToken)}`;

    try {
      const emailContent = passwordResetEmail({
        name: user.name,
        resetUrl,
      });

      await sendEmail({
        to: user.email,
        subject: emailContent.subject,
        html: emailContent.html,
      });
    } catch (emailError) {
      console.error(
        "Password reset email failed:",
        emailError
      );

      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;

      await user.save();

      return res.status(500).json({
        success: false,
        message: "Unable to send password reset email. Please try again later.",
      });
    }

    return res.status(200).json({
      success: true,
      message: genericMessage,
    });
  } catch (error) {
    next(error);
  }
};

const resetPassword = async (req, res, next) => {
  const isBrowserRequest = req.method === "GET";

  const isBrowserFormSubmission =
    req.method === "POST" &&
    req.is("application/x-www-form-urlencoded");

  try {
    const token = isBrowserRequest
      ? req.query.token
      : req.body.token;

    if (!token) {
      const message =
        "Reset token is missing. Please request a new password reset email.";

      if (isBrowserRequest || isBrowserFormSubmission) {
        return sendPasswordResetResultPage(
          res,
          false,
          message,
          400
        );
      }

      return res.status(400).json({
        success: false,
        message: "Reset token is required.",
      });
    }

    const hashedToken = hashToken(token);

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
    }).select(
      "+passwordResetToken +passwordResetExpires"
    );

    if (!user) {
      const message =
        "This password reset link is invalid or has expired. Please request a new reset email.";

      if (isBrowserRequest || isBrowserFormSubmission) {
        return sendPasswordResetResultPage(
          res,
          false,
          message,
          400
        );
      }

      return res.status(400).json({
        success: false,
        message: "Password reset link is invalid or has expired.",
      });
    }

    if (!user.isActive) {
      const message =
        "Your account has been deactivated. Please contact support.";

      if (isBrowserRequest || isBrowserFormSubmission) {
        return sendPasswordResetResultPage(
          res,
          false,
          message,
          403
        );
      }

      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated.",
      });
    }

    if (isBrowserRequest) {
      return sendPasswordResetPage(res, token);
    }

    const { password, confirmPassword } = req.body;

    if (!password || !confirmPassword) {
      const message =
        "New password and confirm password are required.";

      if (isBrowserFormSubmission) {
        return sendPasswordResetResultPage(
          res,
          false,
          message,
          400
        );
      }

      return res.status(400).json({
        success: false,
        message,
      });
    }

    if (!isValidPassword(password)) {
      const message =
        "Password must be between 8 and 128 characters.";

      if (isBrowserFormSubmission) {
        return sendPasswordResetResultPage(
          res,
          false,
          message,
          400
        );
      }

      return res.status(400).json({
        success: false,
        message,
      });
    }

    if (password !== confirmPassword) {
      const message =
        "Password and confirm password do not match.";

      if (isBrowserFormSubmission) {
        return sendPasswordResetResultPage(
          res,
          false,
          message,
          400
        );
      }

      return res.status(400).json({
        success: false,
        message,
      });
    }

    user.password = await bcrypt.hash(password, 12);

    user.tokenVersion = (user.tokenVersion ?? 0) + 1;

    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;

    await user.save();

    if (isBrowserFormSubmission) {
      return sendPasswordResetResultPage(
        res,
        true,
        "Your password has been changed successfully. You can now log in using your new password.",
        200
      );
    }

    return res.status(200).json({
      success: true,
      message: "Password reset successful. Please login with your new password.",
    });
  } catch (error) {
    if (isBrowserRequest || isBrowserFormSubmission) {
      console.error(
        "Browser password reset failed:",
        error
      );

      return sendPasswordResetResultPage(
        res,
        false,
        "Something went wrong. Please try again later.",
        500
      );
    }

    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        profileImage: user.profileImage,
        role: user.role,
        permissions: getEffectivePermissions(user),
        isActive: user.isActive,
        isEmailVerified: user.isEmailVerified,
      },
    });
  } catch (error) {
    next(error);
  }
};

const logout = async (req, res, next) => {
  try {
    // Bumping tokenVersion invalidates every token issued before this
    // moment (authMiddleware compares it with the version inside the JWT),
    // so the token used for this request stops working immediately.
    await User.findByIdAndUpdate(req.user.id, {
      $inc: { tokenVersion: 1 },
    });

    return res.status(200).json({
      success: true,
      message: "Logout successful. Your session has been ended.",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  verifyEmail,
  resendVerification,
  login,
  forgotPassword,
  resetPassword,
  getMe,
  logout,
};