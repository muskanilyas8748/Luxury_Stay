export const ROLES = {
  ADMIN: "admin",
  MANAGER: "manager",
  RECEPTIONIST: "receptionist",
  HOUSEKEEPING: "housekeeping",
  MAINTENANCE: "maintenance",
  GUEST: "guest",
};

export const STAFF_ROLES = [ROLES.ADMIN, ROLES.MANAGER, ROLES.RECEPTIONIST, ROLES.HOUSEKEEPING, ROLES.MAINTENANCE];

export const FEEDBACK_CATEGORIES = ["room", "staff", "cleanliness", "food", "service", "overall"];
export const FEEDBACK_STATUSES = ["pending", "approved", "rejected"];

export const TOKEN_KEY = "luxurystay_token";
export const USER_KEY = "luxurystay_user";