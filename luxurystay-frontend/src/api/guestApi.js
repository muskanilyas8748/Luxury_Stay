import api from "./axiosInstance";

const unwrap = (promise) => promise.then((response) => response.data);

const multipart = {
  headers: { "Content-Type": "multipart/form-data" },
};

export const getMyAccess = () => unwrap(api.get("/portal/access"));

export const getBookingPolicy = () => unwrap(api.get("/portal/booking-policy"));

export const getRoomTypes = () =>
  unwrap(api.get("/room-types", { params: { limit: 100 } }));

export const getAvailableRooms = (params) =>
  unwrap(api.get("/portal/rooms/available", { params }));

export const getMyReservations = () => unwrap(api.get("/portal/reservations"));

export const bookRoom = (payload) =>
  unwrap(api.post("/portal/reservations", payload));

export const getCancellationTerms = (id) =>
  unwrap(api.get(`/portal/reservations/${id}/cancellation-terms`));

export const cancelMyReservation = (id) =>
  unwrap(api.patch(`/portal/reservations/${id}/cancel`, {}));

export const getMyInvoices = () => unwrap(api.get("/portal/invoices"));

export const getInvoiceHtml = (id, { autoPrint = false } = {}) =>
  api
    .get(`/portal/invoices/${id}/print`, {
      params: autoPrint ? { autoprint: "true" } : undefined,
      responseType: "text",
      transformResponse: [(data) => data],
    })
    .then((response) => response.data);

export const emailMyInvoice = (id) =>
  unwrap(api.post(`/portal/invoices/${id}/email`, {}));

export const getServiceCatalog = () => unwrap(api.get("/service-catalog"));

export const getMyServiceRequests = () =>
  unwrap(api.get("/portal/service-requests"));

export const createMyServiceRequest = (payload) =>
  unwrap(api.post("/portal/service-requests", payload));

export const cancelMyServiceRequest = (id) =>
  unwrap(api.patch(`/portal/service-requests/${id}/cancel`, {}));

export const getMyMaintenanceRequests = () =>
  unwrap(api.get("/portal/maintenance"));

export const createMyMaintenanceRequest = (payload) =>
  unwrap(api.post("/portal/maintenance", payload));

export const getMyFeedback = () => unwrap(api.get("/portal/feedback"));

export const createMyFeedback = (payload) =>
  unwrap(api.post("/portal/feedback", payload));

export const getMyProfile = () => unwrap(api.get("/portal/profile"));

export const updateMyProfile = (payload) =>
  unwrap(api.patch("/portal/profile", payload));

export const changeMyPassword = (payload) =>
  unwrap(api.patch("/portal/password", payload));

export const exportMyData = () => unwrap(api.get("/portal/my-data"));

export const uploadProfileImage = (file) => {
  const formData = new FormData();
  formData.append("image", file);
  return unwrap(api.patch("/users/profile/image", formData, multipart));
};

export const removeProfileImage = () => unwrap(api.delete("/users/profile/image"));

export const getRecentNotifications = (limit = 5) =>
  unwrap(api.get("/notifications", { params: { limit } }));

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

const FILES_ORIGIN = (
  import.meta.env.VITE_FILES_URL || API_URL.replace(/\/api\/v\d+\/?$/, "")
).replace(/\/+$/, "");

export const mediaUrl = (path) => {
  if (!path || typeof path !== "string") return "";
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return `${FILES_ORIGIN}${path.startsWith("/") ? "" : "/"}${path}`;
};