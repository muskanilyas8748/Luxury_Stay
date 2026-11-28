const mongoose = require("mongoose");

/*
|--------------------------------------------------------------------------
| AUDIT LOG
|--------------------------------------------------------------------------
| One document per state-changing API request (create / update / delete ...).
| Request bodies are never stored, so passwords and tokens cannot leak here.
| Old entries are removed automatically by the TTL index below.
*/

const RETENTION_DAYS = Number(process.env.AUDIT_RETENTION_DAYS) || 180;

const auditLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    userName: { type: String, trim: true, default: "" },
    userEmail: { type: String, trim: true, lowercase: true, default: "" },
    role: { type: String, trim: true, default: "anonymous" },

    method: {
      type: String,
      enum: ["POST", "PUT", "PATCH", "DELETE"],
      required: true
    },

    path: { type: String, trim: true, required: true },
    resource: { type: String, trim: true, default: "" },
    resourceId: { type: String, trim: true, default: "" },

    action: { type: String, trim: true, default: "" },
    summary: { type: String, trim: true, default: "" },

    statusCode: { type: Number, default: 0 },
    success: { type: Boolean, default: true },

    ip: { type: String, trim: true, default: "" },
    userAgent: { type: String, trim: true, default: "" },
    durationMs: { type: Number, default: 0 },

    createdAt: { type: Date, default: Date.now }
  },
  { versionKey: false }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ user: 1, createdAt: -1 });
auditLogSchema.index({ resource: 1, createdAt: -1 });
auditLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: RETENTION_DAYS * 24 * 60 * 60 }
);

module.exports = mongoose.model("AuditLog", auditLogSchema);
