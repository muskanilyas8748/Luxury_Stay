const AuditLog = require("../models/AuditLog");

const escapeRegex = (value) =>
  String(value).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseDate = (value, endOfDay = false) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  if (endOfDay) date.setHours(23, 59, 59, 999);
  return date;
};

const buildFilter = (query) => {
  const filter = {};

  if (query.role && query.role !== "all") filter.role = String(query.role);
  if (query.method && query.method !== "all") {
    filter.method = String(query.method).toUpperCase();
  }
  if (query.resource && query.resource !== "all") {
    filter.resource = String(query.resource);
  }
  if (query.result === "success") filter.success = true;
  if (query.result === "failed") filter.success = false;
  if (query.user) filter.user = query.user;

  const from = parseDate(query.from);
  const to = parseDate(query.to, true);

  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = from;
    if (to) filter.createdAt.$lte = to;
  }

  if (query.search && String(query.search).trim()) {
    const rx = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [
      { userName: rx },
      { userEmail: rx },
      { summary: rx },
      { path: rx },
      { ip: rx }
    ];
  }

  return filter;
};

// GET /api/v1/audit-logs
const getAuditLogs = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const filter = buildFilter(req.query);

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Audit logs fetched successfully.",
      logs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/audit-logs/stats
const getAuditStats = async (req, res, next) => {
  try {
    const now = Date.now();
    const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);

    const [total, last24h, failed24h, byRole, byResource, byDay, topUsers, resources] =
      await Promise.all([
        AuditLog.estimatedDocumentCount(),
        AuditLog.countDocuments({ createdAt: { $gte: dayAgo } }),
        AuditLog.countDocuments({ createdAt: { $gte: dayAgo }, success: false }),
        AuditLog.aggregate([
          { $match: { createdAt: { $gte: weekAgo } } },
          { $group: { _id: "$role", count: { $sum: 1 } } },
          { $sort: { count: -1 } }
        ]),
        AuditLog.aggregate([
          { $match: { createdAt: { $gte: weekAgo }, resource: { $ne: "" } } },
          { $group: { _id: "$resource", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 6 }
        ]),
        AuditLog.aggregate([
          { $match: { createdAt: { $gte: weekAgo } } },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m-%d", date: "$createdAt" }
              },
              count: { $sum: 1 }
            }
          },
          { $sort: { _id: 1 } }
        ]),
        AuditLog.aggregate([
          {
            $match: {
              createdAt: { $gte: weekAgo },
              userEmail: { $ne: "" }
            }
          },
          {
            $group: {
              _id: "$userEmail",
              name: { $last: "$userName" },
              role: { $last: "$role" },
              count: { $sum: 1 }
            }
          },
          { $sort: { count: -1 } },
          { $limit: 5 }
        ]),
        AuditLog.distinct("resource")
      ]);

    return res.status(200).json({
      success: true,
      stats: {
        total,
        last24h,
        failed24h,
        byRole: byRole.map((row) => ({ role: row._id, count: row.count })),
        byResource: byResource.map((row) => ({ resource: row._id, count: row.count })),
        byDay: byDay.map((row) => ({ date: row._id, count: row.count })),
        topUsers: topUsers.map((row) => ({
          email: row._id,
          name: row.name,
          role: row.role,
          count: row.count
        })),
        resources: resources.filter(Boolean).sort()
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getAuditLogs, getAuditStats, buildFilter };
