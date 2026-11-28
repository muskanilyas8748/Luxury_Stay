import api from "./axiosInstance";

const unwrap = (promise) => promise.then((response) => response.data);

const clean = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "" && value !== "all"
    )
  );

export const RESERVATION_STATUSES = ["pending", "confirmed", "checked_in", "checked_out", "cancelled", "no_show"];
export const BOOKING_SOURCES = ["admin", "walk_in", "phone", "website"];
export const ROOM_STATUSES = ["available", "occupied", "reserved", "cleaning", "maintenance", "inactive"];
export const TASK_STATUSES = ["pending", "assigned", "in_progress", "completed", "cancelled"];
export const SERVICE_STATUSES = ["pending", "accepted", "in_progress", "completed", "cancelled"];
export const PRIORITIES = ["low", "medium", "high", "urgent"];
export const TASK_TYPES = [
  "room_cleaning",
  "deep_cleaning",
  "bed_sheet_change",
  "bathroom_cleaning",
  "maintenance_cleaning",
  "other",
];
export const MAINTENANCE_CATEGORIES = ["electrical", "plumbing", "air_conditioning", "furniture", "appliance", "internet", "other"];
export const SERVICE_TYPES = ["room_service", "food_order", "laundry", "airport_pickup", "wake_up_call", "spa", "extra_bed", "other"];
export const INVOICE_STATUSES = ["unpaid", "partially_paid", "paid", "cancelled"];
export const PAYMENT_STATUSES = ["pending", "completed", "failed", "refunded"];
export const PAYMENT_METHODS = ["cash", "card", "bank_transfer", "online", "other"];
export const FEEDBACK_STATUSES = ["pending", "approved", "rejected"];
export const FEEDBACK_CATEGORIES = ["room", "staff", "cleanliness", "food", "service", "overall"];
export const STAFF_ROLES = ["manager", "receptionist", "housekeeping", "maintenance"];

export const reservationsApi = {
  list: (params) => unwrap(api.get("/reservations", { params: clean(params) })),
  get: (id) => unwrap(api.get(`/reservations/${id}`)),
  create: (payload) => unwrap(api.post("/reservations", payload)),
  update: (id, payload) => unwrap(api.put(`/reservations/${id}`, payload)),
  confirm: (id) => unwrap(api.patch(`/reservations/${id}/confirm`)),
  cancel: (id, waiveFee = false) => unwrap(api.patch(`/reservations/${id}/cancel`, { waiveFee })),
  terms: (id) => unwrap(api.get(`/reservations/${id}/cancellation-terms`)),
  availability: (params) => unwrap(api.get("/reservations/availability", { params: clean(params) })),
};

export const staysApi = {
  list: (params) => unwrap(api.get("/stays", { params: clean(params) })),
  checkIn: (payload) => unwrap(api.post("/stays/check-in", payload)),
  checkOut: (id, payload = {}) => unwrap(api.post(`/stays/check-out/${id}`, payload)),
  issueKey: (id, payload) => unwrap(api.patch(`/stays/${id}/key`, payload)),
  returnKey: (id) => unwrap(api.patch(`/stays/${id}/key/return`, {})),
};

export const guestsApi = {
  list: (params) => unwrap(api.get("/guests", { params: clean(params) })),
  get: (id) => unwrap(api.get(`/guests/${id}`)),
  create: (payload) => unwrap(api.post("/guests", payload)),
  update: (id, payload) => unwrap(api.put(`/guests/${id}`, payload)),
  block: (id, reason) => unwrap(api.patch(`/guests/${id}/block`, { reason })),
  unblock: (id) => unwrap(api.patch(`/guests/${id}/unblock`, {})),
  remove: (id) => unwrap(api.delete(`/guests/${id}`)),
};

export const roomsApi = {
  list: (params) => unwrap(api.get("/rooms", { params: clean(params) })),
};

export const roomTypesApi = {
  list: (params) => unwrap(api.get("/room-types", { params: clean(params) })),
};

export const housekeepingApi = {
  list: (params) => unwrap(api.get("/housekeeping", { params: clean(params) })),
  board: (params) => unwrap(api.get("/housekeeping/board", { params: clean(params) })),
  create: (payload) => unwrap(api.post("/housekeeping", payload)),
  assign: (id, assignedTo) => unwrap(api.patch(`/housekeeping/${id}/assign`, { assignedTo })),
  cancel: (id) => unwrap(api.patch(`/housekeeping/${id}/cancel`, {})),
};

export const maintenanceApi = {
  list: (params) => unwrap(api.get("/maintenance", { params: clean(params) })),
  get: (id) => unwrap(api.get(`/maintenance/${id}`)),
  create: (payload) => unwrap(api.post("/maintenance", payload)),
  assign: (id, assignedTo) => unwrap(api.patch(`/maintenance/${id}/assign`, { assignedTo })),
  cancel: (id) => unwrap(api.patch(`/maintenance/${id}/cancel`, {})),
};

export const serviceRequestsApi = {
  list: (params) => unwrap(api.get("/services", { params: clean(params) })),
  assign: (id, assignedTo) => unwrap(api.patch(`/services/${id}/assign`, { assignedTo })),
};

export const invoicesApi = {
  list: (params) => unwrap(api.get("/invoices", { params: clean(params) })),
  get: (id) => unwrap(api.get(`/invoices/${id}`)),
  cancel: (id) => unwrap(api.patch(`/invoices/${id}/cancel`, {})),
};

export const paymentsApi = {
  list: (params) => unwrap(api.get("/payments", { params: clean(params) })),
  refund: (id, notes) => unwrap(api.patch(`/payments/${id}/refund`, notes ? { notes } : {})),
};

export const feedbackApi = {
  list: (params) => unwrap(api.get("/feedback", { params: clean(params) })),
  setStatus: (id, status) => unwrap(api.patch(`/feedback/${id}/status`, { status })),
  respond: (id, response) => unwrap(api.patch(`/feedback/${id}/respond`, { response })),
  stats: () => unwrap(api.get("/feedback/stats")),
};

export const reportsApi = {
  dashboard: () => unwrap(api.get("/reports/dashboard")),
  revenue: (params) => unwrap(api.get("/reports/revenue", { params: clean(params) })),
  reservations: (params) => unwrap(api.get("/reports/reservations", { params: clean(params) })),
  occupancy: () => unwrap(api.get("/reports/occupancy")),
  operations: () => unwrap(api.get("/reports/operations")),
  staffPerformance: (params) => unwrap(api.get("/reports/staff-performance", { params: clean(params) })),
  feedback: (params) => unwrap(api.get("/reports/feedback", { params: clean(params) })),
};

export const analyticsApi = {
  forecast: (params) => unwrap(api.get("/analytics/forecast", { params: clean(params) })),
  pricingInsights: (params) => unwrap(api.get("/analytics/pricing-insights", { params: clean(params) })),
  suggestions: (params) => unwrap(api.get("/analytics/rate-suggestions", { params: clean(params) })),
  suggest: (payload) => unwrap(api.post("/analytics/rate-suggestions", payload)),
};

export const managerApi = {
  staff: (params) => unwrap(api.get("/manager/staff", { params: clean(params) })),
  occupancy: (params) => unwrap(api.get("/manager/occupancy", { params: clean(params) })),
  complaints: (params) => unwrap(api.get("/manager/complaints", { params: clean(params) })),
};