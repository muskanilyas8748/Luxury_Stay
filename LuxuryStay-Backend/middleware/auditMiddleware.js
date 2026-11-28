const AuditLog = require("../models/AuditLog");
const { describeRequest } = require("../utils/auditDescribe");

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Never log the audit screen itself or high-frequency polling writes.
const SKIP_PATTERNS = [
  /^\/api\/v\d+\/audit-logs/,
  /^\/api\/v\d+\/health/,
  /^\/api\/v\d+\/ai\/chat/
];

const clientIp = (req) =>
  String(req.ip || req.socket?.remoteAddress || "").replace(/^::ffff:/, "");

/*
  Records every state-changing API call after the response is sent.
  - Runs after the response, so it can never slow down or break a request.
  - Stores who / what / when / result. The request body is NOT stored.
*/
const auditTrail = (req, res, next) => {
  if (process.env.NODE_ENV === "test" || process.env.AUDIT_DISABLED === "true") {
    return next();
  }

  if (!WRITE_METHODS.has(req.method)) return next();
  if (SKIP_PATTERNS.some((pattern) => pattern.test(req.originalUrl))) return next();

  const startedAt = Date.now();

  res.on("finish", () => {
    try {
      const { resource, resourceId, action, summary } = describeRequest(
        req.method,
        req.originalUrl
      );

      const loginEmail =
        !req.user && action === "login" && typeof req.body?.email === "string"
          ? req.body.email.trim().toLowerCase().slice(0, 120)
          : "";

      AuditLog.create({
        user: req.user?.id || null,
        userName: req.user?.name || "",
        userEmail: req.user?.email || loginEmail,
        role: req.user?.role || "anonymous",
        method: req.method,
        path: String(req.originalUrl).split("?")[0].slice(0, 300),
        resource,
        resourceId,
        action,
        summary,
        statusCode: res.statusCode,
        success: res.statusCode < 400,
        ip: clientIp(req),
        userAgent: String(req.headers["user-agent"] || "").slice(0, 200),
        durationMs: Date.now() - startedAt
      }).catch((error) => {
        console.error("Audit log failed:", error.message);
      });
    } catch (error) {
      console.error("Audit log failed:", error.message);
    }
  });

  return next();
};

module.exports = { auditTrail };
