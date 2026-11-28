import api from "./axiosInstance";


const unwrap = (promise) => promise.then((response) => response.data);
const multipart = { headers: { "Content-Type": "multipart/form-data" } };


export const USER_ROLES = ["admin", "manager", "receptionist", "housekeeping", "maintenance", "guest"];
export const STAFF_ROLES_ONLY = ["manager", "receptionist", "housekeeping", "maintenance"];
export const ROOM_STATUSES = ["available", "occupied", "reserved", "cleaning", "maintenance", "inactive"];
export const BED_TYPES = ["single", "double", "queen", "king", "twin", "multiple"];
export const SERVICE_TYPES = ["room_service", "food_order", "laundry", "airport_pickup", "spa", "extra_bed", "other"];
export const FEEDBACK_STATUSES = ["pending", "approved", "rejected"];
export const FEEDBACK_CATEGORIES = ["room", "staff", "cleanliness", "food", "service", "overall"];
export const NOTIFICATION_TYPES = ["system", "reservation", "payment", "housekeeping", "maintenance", "service", "feedback", "other"];

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;


const flag = (value) => (value ? "true" : "false");

export const parseList = (value) => {
  const source = Array.isArray(value) ? value : String(value ?? "").split(/[\n,]+/);
  return [...new Set(source.map((item) => String(item).trim()).filter(Boolean))];
};

export const dayStartIso = (value) => (value ? new Date(`${value}T00:00:00`).toISOString() : undefined);
export const dayEndIso = (value) => (value ? new Date(`${value}T23:59:59.999`).toISOString() : undefined);

const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== "all"));


export const usersApi = {
  list: (params) => unwrap(api.get("/users", { params: clean(params) })),
  get: (id) => unwrap(api.get(`/users/${id}`)),
  create: (payload) => unwrap(api.post("/users", payload)),
  update: (id, payload) => unwrap(api.put(`/users/${id}`, payload)),
  remove: (id) => unwrap(api.delete(`/users/${id}`)),
  removePermanently: (id) => unwrap(api.delete(`/users/${id}`, { params: { permanent: "true" } })),
  restore: (id) => unwrap(api.patch(`/users/${id}/restore`)),
  permissionCatalog: () => unwrap(api.get("/users/permissions/catalog")),
  getPermissions: (id) => unwrap(api.get(`/users/${id}/permissions`)),
  setPermissions: (id, permissions) => unwrap(api.put(`/users/${id}/permissions`, { permissions })),
};


export const buildRoomForm = (values, { isEdit = false, image = null } = {}) => {
  const form = new FormData();
  form.append("roomNumber", String(values.roomNumber).trim());
  form.append("roomType", values.roomType);
  form.append("floor", String(values.floor));
  form.append("capacity", String(values.capacity));
  form.append("pricePerNight", String(values.pricePerNight));
  form.append("description", String(values.description ?? "").trim());
  form.append("amenities", JSON.stringify(parseList(values.amenities)));
  if (isEdit) {
    form.append("status", values.status);
    form.append("isActive", flag(values.isActive));
  }
  if (image) form.append("image", image);
  return form;
};

export const roomsApi = {
  list: (params) => unwrap(api.get("/rooms", { params: clean(params) })),
  create: (form) => unwrap(api.post("/rooms", form, multipart)),
  update: (id, form) => unwrap(api.put(`/rooms/${id}`, form, multipart)),
  remove: (id) => unwrap(api.delete(`/rooms/${id}`)),
};


export const buildRoomTypeForm = (values, { image = null } = {}) => {
  const form = new FormData();
  form.append("name", String(values.name).trim());
  form.append("description", String(values.description ?? "").trim());
  form.append("basePrice", String(values.basePrice));
  form.append("capacity", String(values.capacity));
  form.append("bedType", values.bedType);
  form.append("amenities", JSON.stringify(parseList(values.amenities)));
  form.append("isActive", flag(values.isActive));
  if (image) form.append("image", image);
  return form;
};

export const roomTypesApi = {
  list: (params) => unwrap(api.get("/room-types", { params: clean(params) })),
  create: (form) => unwrap(api.post("/room-types", form, multipart)),
  update: (id, form) => unwrap(api.put(`/room-types/${id}`, form, multipart)),
  remove: (id) => unwrap(api.delete(`/room-types/${id}`)),
};


export const buildServiceForm = (values, { isEdit = false, image = null } = {}) => {
  const form = new FormData();
  if (!isEdit) form.append("serviceType", values.serviceType);
  form.append("name", String(values.name).trim());
  form.append("description", String(values.description ?? "").trim());
  form.append("price", String(values.price === "" || values.price == null ? 0 : values.price));
  if (isEdit) form.append("isActive", flag(values.isActive));
  if (image) form.append("image", image);
  return form;
};

export const servicesApi = {
  list: (params) => unwrap(api.get("/service-catalog", { params: clean(params) })),
  create: (form) => unwrap(api.post("/service-catalog", form, multipart)),
  update: (id, form) => unwrap(api.patch(`/service-catalog/${id}`, form, multipart)),
  remove: (id) => unwrap(api.delete(`/service-catalog/${id}`)),
  setActive: (id, isActive) => {
    const form = new FormData();
    form.append("isActive", flag(isActive));
    return unwrap(api.patch(`/service-catalog/${id}`, form, multipart));
  },
};


export const buildAboutForm = (values, { image = null } = {}) => {
  const form = new FormData();
  form.append("hotelName", String(values.hotelName).trim());
  form.append("tagline", String(values.tagline ?? "").trim());
  form.append("description", String(values.description).trim());
  form.append("ourStory", String(values.ourStory ?? "").trim());
  form.append("mission", String(values.mission ?? "").trim());
  form.append("vision", String(values.vision ?? "").trim());
  form.append("isActive", flag(values.isActive));
  form.append("coreValues", JSON.stringify(values.coreValues));
  form.append("achievements", JSON.stringify(values.achievements));
  form.append("gallery", JSON.stringify(values.gallery));
  form.append("statistics", JSON.stringify(values.statistics));
  form.append("contact", JSON.stringify(values.contact));
  if (image) form.append("image", image);
  return form;
};

export const aboutApi = {
  get: async () => {
    try {
      const data = await unwrap(api.get("/about"));
      return data?.about ?? null;
    } catch (error) {
      if (error?.response?.status === 404) return null;
      throw error;
    }
  },
  save: (form) => unwrap(api.post("/about", form, multipart)),
  remove: (id) => unwrap(api.delete(`/about/${id}`)),
};


export const feedbackApi = {
  list: (params) => unwrap(api.get("/feedback", { params: clean(params) })),
  stats: () => unwrap(api.get("/feedback/stats")),
  setStatus: (id, status) => unwrap(api.patch(`/feedback/${id}/status`, { status })),
  respond: (id, response) => unwrap(api.patch(`/feedback/${id}/respond`, { response })),
  remove: (id) => unwrap(api.delete(`/feedback/${id}`)),
};


export const settingsApi = {
  get: () => unwrap(api.get("/settings")),
  update: (payload) => unwrap(api.put("/settings", payload)),
  reset: () => unwrap(api.patch("/settings/reset")),
  taxes: () => unwrap(api.get("/settings/taxes")),
  saveTaxes: (taxes) => unwrap(api.put("/settings/taxes", { taxes })),
  notificationRules: () => unwrap(api.get("/settings/notification-rules")),
  saveNotificationRules: (notificationRules) => unwrap(api.put("/settings/notification-rules", { notificationRules })),
};

export const RULE_TYPES = ["reservation", "payment", "housekeeping", "maintenance", "service", "feedback"];
export const RULE_ROLES = ["admin", "manager", "receptionist", "housekeeping", "maintenance"];


export const ratesApi = {
  list: () => unwrap(api.get("/settings/rates")),
  setRoomTypeRate: (id, basePrice, applyToRooms = false) =>
    unwrap(api.put(`/settings/rates/room-types/${id}`, { basePrice: Number(basePrice), applyToRooms })),
  setRoomRate: (id, pricePerNight) => unwrap(api.put(`/settings/rates/rooms/${id}`, { pricePerNight: Number(pricePerNight) })),
};


export const analyticsApi = {
  forecast: (days = 14) => unwrap(api.get("/analytics/forecast", { params: { days } })),
  insights: (days = 14) => unwrap(api.get("/analytics/pricing-insights", { params: { days } })),
  suggestions: (status) => unwrap(api.get("/analytics/rate-suggestions", { params: clean({ status }) })),
  suggest: (payload) => unwrap(api.post("/analytics/rate-suggestions", payload)),
  approve: (id, payload = {}) => unwrap(api.patch(`/analytics/rate-suggestions/${id}/approve`, payload)),
  reject: (id, payload = {}) => unwrap(api.patch(`/analytics/rate-suggestions/${id}/reject`, payload)),
};


export const reportsApi = {
  dashboard: () => unwrap(api.get("/reports/dashboard")),
  revenue: (year) => unwrap(api.get("/reports/revenue", { params: clean({ year }) })),
  reservations: (range) => unwrap(api.get("/reports/reservations", { params: clean(range) })),
  occupancy: () => unwrap(api.get("/reports/occupancy")),
  operations: () => unwrap(api.get("/reports/operations")),
  staffPerformance: (params) => unwrap(api.get("/reports/staff-performance", { params: clean(params) })),
  feedback: (range) => unwrap(api.get("/reports/feedback", { params: clean(range) })),
};


export const notificationsApi = {
  broadcast: (payload) => unwrap(api.post("/notifications/broadcast", payload)),
};