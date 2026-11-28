// Path: utils/notificationRules.js
// Admin-configurable notification rules.
// For every notification type the admin can switch it on/off and choose
// which staff roles receive it. "system" notifications are always delivered.

const NOTIFICATION_TYPES = [
  "reservation",
  "payment",
  "housekeeping",
  "maintenance",
  "service",
  "feedback",
  "system"
];

const RULE_ROLES = [
  "admin",
  "manager",
  "receptionist",
  "housekeeping",
  "maintenance"
];

const LOCKED_TYPES = ["system"];

// Defaults match the behaviour the system had before rules existed.
const DEFAULT_NOTIFICATION_RULES = {
  reservation: { enabled: true, roles: ["receptionist", "manager", "admin"] },
  payment: { enabled: true, roles: ["receptionist", "manager", "admin"] },
  housekeeping: {
    enabled: true,
    roles: ["housekeeping", "receptionist", "manager", "admin"]
  },
  maintenance: {
    enabled: true,
    roles: ["maintenance", "housekeeping", "receptionist", "manager", "admin"]
  },
  service: {
    enabled: true,
    roles: ["housekeeping", "receptionist", "manager", "admin"]
  },
  feedback: { enabled: true, roles: ["receptionist", "manager", "admin"] },
  system: { enabled: true, roles: [...RULE_ROLES] }
};

const cloneDefaults = () =>
  JSON.parse(JSON.stringify(DEFAULT_NOTIFICATION_RULES));

// Merge stored rules over defaults so missing/old data never breaks delivery.
const normalizeRules = (stored) => {
  const rules = cloneDefaults();

  if (!stored || typeof stored !== "object") return rules;

  for (const type of NOTIFICATION_TYPES) {
    const rule = stored[type];
    if (!rule || typeof rule !== "object") continue;

    if (typeof rule.enabled === "boolean") {
      rules[type].enabled = rule.enabled;
    }

    if (Array.isArray(rule.roles)) {
      rules[type].roles = rule.roles.filter((r) => RULE_ROLES.includes(r));
    }
  }

  for (const type of LOCKED_TYPES) {
    rules[type] = { enabled: true, roles: [...RULE_ROLES] };
  }

  return rules;
};

// Validate an admin request body. Returns { error } or { rules }.
const validateRulesInput = (input) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "notificationRules must be an object." };
  }

  const keys = Object.keys(input);

  if (!keys.length) {
    return { error: "Please provide at least one notification rule." };
  }

  const clean = {};

  for (const type of keys) {
    if (!NOTIFICATION_TYPES.includes(type)) {
      return { error: `Unknown notification type: ${type}.` };
    }

    if (LOCKED_TYPES.includes(type)) {
      return { error: `"${type}" notifications cannot be changed.` };
    }

    const rule = input[type];

    if (!rule || typeof rule !== "object" || Array.isArray(rule)) {
      return { error: `Rule for "${type}" must be an object.` };
    }

    const out = {};

    if (rule.enabled !== undefined) {
      if (typeof rule.enabled !== "boolean") {
        return { error: `"${type}.enabled" must be true or false.` };
      }
      out.enabled = rule.enabled;
    }

    if (rule.roles !== undefined) {
      if (
        !Array.isArray(rule.roles) ||
        rule.roles.some((r) => !RULE_ROLES.includes(r))
      ) {
        return {
          error: `"${type}.roles" must be a list of: ${RULE_ROLES.join(", ")}.`
        };
      }
      out.roles = [...new Set(rule.roles)];
    }

    if (!Object.keys(out).length) {
      return { error: `Rule for "${type}" needs "enabled" or "roles".` };
    }

    clean[type] = out;
  }

  return { rules: clean };
};

// Small in-memory cache so every notification does not hit the database.
let cache = { rules: null, at: 0 };
const CACHE_MS = 30 * 1000;

const invalidateRulesCache = () => {
  cache = { rules: null, at: 0 };
};

const getRules = async () => {
  if (cache.rules && Date.now() - cache.at < CACHE_MS) {
    return cache.rules;
  }

  try {
    const Setting = require("../models/Setting");
    const settings = await Setting.findOne().select("notificationRules").lean();
    cache = {
      rules: normalizeRules(settings && settings.notificationRules),
      at: Date.now()
    };
  } catch (error) {
    // If settings cannot be read, fall back to defaults (deliver as before).
    cache = { rules: cloneDefaults(), at: Date.now() };
  }

  return cache.rules;
};

const isTypeEnabled = (rules, type) => {
  const rule = rules[type || "system"];
  return rule ? rule.enabled : true;
};

// Roles allowed to receive a given type (used for role-based recipients).
const filterRoles = (rules, type, roles) => {
  const rule = rules[type || "system"];
  if (!rule) return roles;
  return roles.filter((role) => rule.roles.includes(role));
};

module.exports = {
  NOTIFICATION_TYPES,
  RULE_ROLES,
  LOCKED_TYPES,
  DEFAULT_NOTIFICATION_RULES,
  normalizeRules,
  validateRulesInput,
  getRules,
  invalidateRulesCache,
  isTypeEnabled,
  filterRoles
};