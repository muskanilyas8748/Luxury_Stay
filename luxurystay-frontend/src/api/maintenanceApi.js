import api from "./axiosInstance";


const unwrap = (request) => request.then((r) => r.data);

export const getMaintenanceRequests = (params) => unwrap(api.get("/maintenance", { params }));

export const getMaintenanceRequestById = (id) => unwrap(api.get(`/maintenance/${id}`));

export const createMaintenanceRequest = (payload) => unwrap(api.post("/maintenance", payload));

export const assignMaintenanceRequest = (id, assignedTo) =>
  unwrap(api.patch(`/maintenance/${id}/assign`, { assignedTo }));

export const acceptMaintenanceRequest = (id) => unwrap(api.patch(`/maintenance/${id}/accept`, {}));

export const startMaintenanceRequest = (id) => unwrap(api.patch(`/maintenance/${id}/start`, {}));

export const completeMaintenanceRequest = (id, payload = {}) =>
  unwrap(api.patch(`/maintenance/${id}/complete`, payload));

export const cancelMaintenanceRequest = (id) => unwrap(api.patch(`/maintenance/${id}/cancel`, {}));

export const getAllMaintenanceRequests = async (filters = {}) => {
  const limit = 100;
  const first = await getMaintenanceRequests({ ...filters, limit, page: 1 });
  const requests = [...(first?.requests ?? [])];
  const totalPages = Math.min(Number(first?.totalPages) || 1, 10);

  for (let page = 2; page <= totalPages; page += 1) {
    const next = await getMaintenanceRequests({ ...filters, limit, page });
    requests.push(...(next?.requests ?? []));
  }

  return { requests, totalRequests: Number(first?.totalRequests) || requests.length };
};

export const getMyMaintenanceJobs = (userId) => getAllMaintenanceRequests({ assignedTo: userId });

export const getRoomsForReport = async () => {
  const limit = 100;
  const first = await unwrap(api.get("/rooms", { params: { limit, page: 1 } }));
  const rooms = [...(first?.rooms ?? [])];
  const totalPages = Math.min(Number(first?.pagination?.totalPages ?? first?.totalPages) || 1, 5);

  for (let page = 2; page <= totalPages; page += 1) {
    const next = await unwrap(api.get("/rooms", { params: { limit, page } }));
    rooms.push(...(next?.rooms ?? []));
  }

  return rooms;
};