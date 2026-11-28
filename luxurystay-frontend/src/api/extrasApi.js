import api from "./axiosInstance";

const unwrap = (promise) => promise.then((response) => response.data);

const clean = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== "" && value !== null && value !== undefined && value !== "all"
    )
  );

export const auditApi = {
  list: (params) => unwrap(api.get("/audit-logs", { params: clean(params) })),
  stats: () => unwrap(api.get("/audit-logs/stats")),
};

export const lostFoundApi = {
  list: (params) => unwrap(api.get("/lost-found", { params: clean(params) })),
  stats: () => unwrap(api.get("/lost-found/stats")),
  create: (payload) => unwrap(api.post("/lost-found", payload)),
  update: (id, payload) => unwrap(api.patch(`/lost-found/${id}`, payload)),
  setStatus: (id, payload) => unwrap(api.patch(`/lost-found/${id}/status`, payload)),
  remove: (id) => unwrap(api.delete(`/lost-found/${id}`)),
};

export const shiftsApi = {
  staff: () => unwrap(api.get("/shifts/staff")),
  list: (params) => unwrap(api.get("/shifts", { params: clean(params) })),
  mine: (params) => unwrap(api.get("/shifts/my", { params: clean(params) })),
  assign: (payload) => unwrap(api.post("/shifts", payload)),
  copyWeek: (payload) => unwrap(api.post("/shifts/copy-week", payload)),
  remove: (id) => unwrap(api.delete(`/shifts/${id}`)),
};

export const calendarApi = {
  get: (params) => unwrap(api.get("/calendar", { params: clean(params) })),
};

export const perksApi = {
  rewards: () => unwrap(api.get("/guest-perks/rewards")),
  redeem: (rewardId) => unwrap(api.post("/guest-perks/rewards/redeem", { rewardId })),
  wishlist: () => unwrap(api.get("/guest-perks/wishlist")),
  toggleSaved: (roomId) => unwrap(api.post(`/guest-perks/wishlist/${roomId}`)),
  discoverRooms: (params) => unwrap(api.get("/rooms", { params: clean(params) })),
};
