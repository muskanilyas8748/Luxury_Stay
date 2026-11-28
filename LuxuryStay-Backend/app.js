const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const morgan = require("morgan");
const path = require("path");
const rateLimit = require("express-rate-limit");
const { auditTrail } = require("./middleware/auditMiddleware");

const app = express();

const isProduction = process.env.NODE_ENV === "production";

if (isProduction) {
  app.set("trust proxy", 1);
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
  })
);

app.use((req, res, next) => {
  const forceHttps = isProduction && process.env.FORCE_HTTPS !== "false";

  if (!forceHttps || req.secure || req.path === "/api/v1/health") {
    return next();
  }

  return res.redirect(308, `https://${req.headers.host}${req.originalUrl}`);
});

// CLIENT_URL may hold several addresses separated by commas.
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);

// General protection for the whole API: stops one client from flooding the
// server. Login and e-mail routes also have their own, stricter limits.
if (process.env.NODE_ENV !== "test") {
  app.use(
    "/api/",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: Number(process.env.API_RATE_LIMIT) || 1500,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      skip: (req) => req.path === "/v1/health",
      message: {
        success: false,
        message: "Too many requests. Please slow down and try again shortly."
      }
    })
  );
}

app.use(compression());
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(morgan(isProduction ? "combined" : "dev"));

// Records every create / update / delete call for the admin Audit Log screen.
app.use(auditTrail);

app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), {
    dotfiles: "deny",
    index: false,
    maxAge: "1d"
  })
);

app.use(
  "/public",
  express.static(path.join(__dirname, "public"), {
    dotfiles: "deny",
    index: false,
    maxAge: "7d"
  })
);

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to LuxuryStay Hospitality API"
  });
});

app.get("/api/v1/health", (req, res) => {
  const dbStates = ["disconnected", "connected", "connecting", "disconnecting"];
  const dbState = dbStates[require("mongoose").connection.readyState] || "unknown";

  const healthy = dbState === "connected" || process.env.NODE_ENV === "test";

  res.status(healthy ? 200 : 503).json({
    success: healthy,
    message: "LuxuryStay API is running",
    database: "MongoDB",
    databaseStatus: dbState,
    uptimeSeconds: Math.round(process.uptime()),
    environment: process.env.NODE_ENV || "development"
  });
});

app.use("/api/v1/auth", require("./routes/authRoutes"));
app.use("/api/v1/users", require("./routes/userRoutes"));
app.use("/api/v1/guests", require("./routes/guestRoutes"));
app.use("/api/v1/rooms", require("./routes/roomRoutes"));
app.use("/api/v1/room-types", require("./routes/roomTypeRoutes"));
app.use("/api/v1/reservations", require("./routes/reservationRoutes"));
app.use("/api/v1/stays", require("./routes/stayRoutes"));
app.use("/api/v1/invoices", require("./routes/invoiceRoutes"));
app.use("/api/v1/payments", require("./routes/paymentRoutes"));
app.use("/api/v1/housekeeping", require("./routes/housekeepingRoutes"));
app.use("/api/v1/maintenance", require("./routes/maintenanceRoutes"));
app.use("/api/v1/services", require("./routes/serviceRoutes"));
app.use("/api/v1/service-catalog", require("./routes/serviceCatalogRoutes"));
app.use("/api/v1/portal", require("./routes/portalRoutes"));
app.use("/api/v1/notifications", require("./routes/notificationRoutes"));
app.use("/api/v1/feedback", require("./routes/feedbackRoutes"));
app.use("/api/v1/reports", require("./routes/reportRoutes"));
app.use("/api/v1/analytics", require("./routes/analyticsRoutes"));
app.use("/api/v1/settings", require("./routes/settingRoutes"));
app.use("/api/v1/manager", require("./routes/managerRoutes"));
app.use("/api/v1/front-desk", require("./routes/frontDeskRoutes"));
app.use("/api/v1/about", require("./routes/aboutRoutes"));
app.use("/api/v1/coupons", require("./routes/couponRoutes"));
app.use("/api/v1/audit-logs", require("./routes/auditRoutes"));
app.use("/api/v1/lost-found", require("./routes/lostFoundRoutes"));
app.use("/api/v1/shifts", require("./routes/shiftRoutes"));
app.use("/api/v1/calendar", require("./routes/calendarRoutes"));
app.use("/api/v1/guest-perks", require("./routes/guestPerksRoutes"));
app.use("/api/v1/ai", require("./routes/aiRoutes"));

app.use((req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
});

app.use(require("./middleware/errorMiddleware"));

module.exports = app;
