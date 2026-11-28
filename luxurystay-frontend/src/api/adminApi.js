import api from "./axiosInstance";

export const ENDPOINTS = {
  users: "/users",
  rooms: "/rooms",
  roomTypes: "/room-types",
  services: "/service-catalog",
  about: "/about",
  feedback: "/feedback",
  reservations: "/reservations",
  payments: "/payments",
  settings: "/settings",
};

const UPDATE_METHOD = "put";
const LIST_LIMIT = 200;

const unwrap = (promise) => promise.then((response) => response.data);
const status = (error) => error?.response?.status;

const crud = (base) => ({
  list: (params) =>
    unwrap(api.get(base, { params: LIST_LIMIT ? { limit: LIST_LIMIT, ...params } : params })),
  get: (id) => unwrap(api.get(`${base}/${id}`)),
  create: (payload) => unwrap(api.post(base, payload)),
  update: (id, payload) =>
    unwrap(api.request({ method: UPDATE_METHOD, url: `${base}/${id}`, data: payload })),
  remove: (id) => unwrap(api.delete(`${base}/${id}`)),
});

const singleton = (base) => ({
  get: async () => {
    try {
      return await unwrap(api.get(base));
    } catch (error) {
      if (status(error) === 404) return null;
      throw error;
    }
  },
  save: async (payload) => {
    try {
      return await unwrap(api.request({ method: UPDATE_METHOD, url: base, data: payload }));
    } catch (error) {
      if ([404, 405].includes(status(error))) return unwrap(api.post(base, payload));
      throw error;
    }
  },
});

export const usersApi = crud(ENDPOINTS.users);
export const roomsApi = crud(ENDPOINTS.rooms);
export const roomTypesApi = crud(ENDPOINTS.roomTypes);
export const servicesApi = crud(ENDPOINTS.services);
export const reservationsApi = crud(ENDPOINTS.reservations);
export const paymentsApi = crud(ENDPOINTS.payments);

export const feedbackApi = {
  ...crud(ENDPOINTS.feedback),
  setStatus: (id, next) =>
    unwrap(
      api.request({
        method: UPDATE_METHOD,
        url: `${ENDPOINTS.feedback}/${id}`,
        data: { status: next, isApproved: next === "approved" },
      })
    ),
};

export const aboutApi = singleton(ENDPOINTS.about);
export const settingsApi = singleton(ENDPOINTS.settings);

export const toList = (payload, ...keys) => {
  const names = [...keys, "data", "items", "results", "docs"];
  const read = (node) => {
    if (Array.isArray(node)) return node;
    if (!node || typeof node !== "object") return null;
    for (const name of names) if (Array.isArray(node[name])) return node[name];
    return null;
  };
  return read(payload) ?? read(payload?.data) ?? read(payload?.data?.data) ?? [];
};

export const toItem = (payload, ...keys) => {
  const isObject = (value) => value && typeof value === "object" && !Array.isArray(value);
  for (const source of [payload, payload?.data]) {
    for (const key of keys) if (isObject(source?.[key])) return source[key];
  }
  if (isObject(payload?.data)) return payload.data;
  return isObject(payload) ? payload : null;
};