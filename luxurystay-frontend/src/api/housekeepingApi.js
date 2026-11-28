import api from "./axiosInstance";


const PAGE_LIMIT = 100;
const MAX_PAGES = 10;

export const OPEN_TASK_STATUSES = ["pending", "assigned", "in_progress"];
export const OPEN_SERVICE_STATUSES = ["pending", "accepted", "in_progress"];

const walkPages = async (fetchPage, listKey, totalKey) => {
  const first = await fetchPage({ limit: PAGE_LIMIT, page: 1 });
  const rows = [...(first?.[listKey] ?? [])];
  const totalPages = Math.min(Number(first?.totalPages) || 1, MAX_PAGES);

  for (let page = 2; page <= totalPages; page += 1) {
    const next = await fetchPage({ limit: PAGE_LIMIT, page });
    rows.push(...(next?.[listKey] ?? []));
  }

  return { [listKey]: rows, [totalKey]: Number(first?.[totalKey]) || rows.length };
};

const mergeById = (lists) => {
  const seen = new Map();
  lists.flat().forEach((row) => seen.set(row?._id ?? row?.id, row));
  return [...seen.values()];
};


export const getCleaningTasks = (params) => api.get("/housekeeping", { params }).then((r) => r.data);

export const getCleaningTaskById = (id) => api.get(`/housekeeping/${id}`).then((r) => r.data);

export const startCleaningTask = (id) => api.patch(`/housekeeping/${id}/start`, {}).then((r) => r.data);

export const completeCleaningTask = (id, notes) =>
  api.patch(`/housekeeping/${id}/complete`, notes === undefined ? {} : { notes }).then((r) => r.data);

export const getAllCleaningTasks = (filters = {}) =>
  walkPages((paging) => getCleaningTasks({ ...filters, ...paging }), "tasks", "totalTasks");

export const getOpenCleaningTasks = async () => {
  const parts = await Promise.all(OPEN_TASK_STATUSES.map((status) => getAllCleaningTasks({ status })));
  const tasks = mergeById(parts.map((part) => part.tasks));
  return { tasks, totalTasks: tasks.length };
};

export const getMyCompletedTasks = () =>
  getCleaningTasks({ mine: true, status: "completed", limit: PAGE_LIMIT, page: 1 }).then((data) => ({
    tasks: data?.tasks ?? [],
    totalTasks: Number(data?.totalTasks) || (data?.tasks ?? []).length,
  }));


export const getRoomBoard = (params) => api.get("/housekeeping/board", { params }).then((r) => r.data);


export const getServiceRequests = (params) => api.get("/services", { params }).then((r) => r.data);

export const startServiceRequest = (id) => api.patch(`/services/${id}/start`, {}).then((r) => r.data);

export const completeServiceRequest = (id, notes) =>
  api.patch(`/services/${id}/complete`, notes === undefined ? {} : { notes }).then((r) => r.data);

export const getAllServiceRequests = (filters = {}) =>
  walkPages((paging) => getServiceRequests({ ...filters, ...paging }), "requests", "totalRequests");

export const getOpenServiceRequests = async () => {
  const parts = await Promise.all(OPEN_SERVICE_STATUSES.map((status) => getAllServiceRequests({ status })));
  const requests = mergeById(parts.map((part) => part.requests));
  return { requests, totalRequests: requests.length };
};

export const getMyCompletedServiceRequests = (userId) =>
  getServiceRequests({ assignedTo: userId, status: "completed", limit: PAGE_LIMIT, page: 1 }).then((data) => ({
    requests: data?.requests ?? [],
    totalRequests: Number(data?.totalRequests) || (data?.requests ?? []).length,
  }));
