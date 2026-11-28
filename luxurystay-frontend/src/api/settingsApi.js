
import api from "./axiosInstance";

export const getSettings = () => api.get("/settings").then((r) => r.data);
export const updateSettings = (payload) => api.put("/settings", payload).then((r) => r.data);
export const getNotifications = (params) => api.get("/notifications", { params }).then((r) => r.data);
export const markNotificationRead = (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data);
export const markAllNotificationsRead = () => api.patch("/notifications/read-all").then((r) => r.data);
export const deleteNotification = (id) => api.delete(`/notifications/${id}`).then((r) => r.data);
export const clearReadNotifications = () => api.delete("/notifications/read").then((r) => r.data);