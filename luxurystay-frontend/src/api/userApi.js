import api from "./axiosInstance";

export const getUsers = (params) => api.get("/users", { params }).then((r) => r.data);
export const getUserById = (id) => api.get(`/users/${id}`).then((r) => r.data);
export const createUser = (payload) => api.post("/users", payload).then((r) => r.data);
export const updateUser = (id, payload) => api.put(`/users/${id}`, payload).then((r) => r.data);
export const deleteUser = (id) => api.delete(`/users/${id}`).then((r) => r.data);
export const getGuests = (params) => api.get("/guests", { params }).then((r) => r.data);
export const createGuest = (payload) => api.post("/guests", payload).then((r) => r.data);
export const updateGuest = (id, payload) => api.put(`/guests/${id}`, payload).then((r) => r.data);

const multipart = { headers: { "Content-Type": "multipart/form-data" } };

export const getMyAccount = () => api.get("/users/profile/me").then((r) => r.data);
export const updateMyAccount = (payload) => api.patch("/users/profile/me", payload).then((r) => r.data);
export const changeMyAccountPassword = (payload) => api.patch("/users/profile/password", payload).then((r) => r.data);
export const uploadMyImage = (file) => {
  const formData = new FormData();
  formData.append("image", file);
  return api.patch("/users/profile/image", formData, multipart).then((r) => r.data);
};
export const removeMyImage = () => api.delete("/users/profile/image").then((r) => r.data);