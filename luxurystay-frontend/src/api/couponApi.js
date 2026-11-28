import api from "./axiosInstance";

const unwrap = (promise) => promise.then((response) => response.data);

export const couponsApi = {
  list: () => unwrap(api.get("/coupons")),
  create: (payload) => unwrap(api.post("/coupons", payload)),
  update: (id, payload) => unwrap(api.patch(`/coupons/${id}`, payload)),
  remove: (id) => unwrap(api.delete(`/coupons/${id}`)),
  duplicate: (id) => unwrap(api.post(`/coupons/${id}/duplicate`)),
  bulk: (action, ids) => unwrap(api.post("/coupons/bulk", { action, ids })),
  usage: (id) => unwrap(api.get(`/coupons/${id}/usage`)),
};

// Public offers (no login needed) - shown to guests and on the landing page.
export const getPublicOffers = () => unwrap(api.get("/coupons/offers"));

// Used by the guest booking screen to preview a discount.
export const validatePromoCode = (payload) =>
  unwrap(api.post("/coupons/validate", payload));
