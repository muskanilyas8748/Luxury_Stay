
import api from "./axiosInstance";

const ENDPOINTS = {
  about: ["/about"],
  roomTypes: ["/room-types"],
  rooms: ["/rooms"],
  room: (id) => [`/rooms/${encodeURIComponent(id)}`],
  services: ["/service-catalog", "/services"],
  feedback: ["/feedback/approved", "/feedback/public", "/feedback"],
  gallery: ["/gallery"],
};

const isMissingRoute = (error) =>
  [404, 405].includes(error?.response?.status);

const clean = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) =>
        value !== undefined &&
        value !== null &&
        value !== ""
    )
  );

async function requestFirst(paths, config = {}) {
  let lastError = null;

  for (const path of paths) {
    try {
      const response = await api.get(path, config);
      return response.data;
    } catch (error) {
      if (!isMissingRoute(error)) {
        throw error;
      }

      lastError = error;
    }
  }

  throw lastError;
}

export async function getAbout(config = {}) {
  try {
    return await requestFirst(ENDPOINTS.about, config);
  } catch (error) {
    if (isMissingRoute(error)) return null;
    throw error;
  }
}

export function getRoomTypes(config = {}) {
  return requestFirst(ENDPOINTS.roomTypes, config);
}

export function getRooms(params = {}, config = {}) {
  return requestFirst(ENDPOINTS.rooms, {
    ...config,
    params: clean(params),
  });
}

export function getRoom(id, config = {}) {
  if (!id) {
    return Promise.reject(new Error("Room id is required"));
  }

  return requestFirst(ENDPOINTS.room(id), config);
}

export function getServices(params = {}, config = {}) {
  return requestFirst(ENDPOINTS.services, {
    ...config,
    params: clean(params),
  });
}

export function getApprovedFeedback(params = {}, config = {}) {
  return requestFirst(ENDPOINTS.feedback, {
    ...config,
    params: clean({
      status: "approved",
      ...params,
    }),
  });
}

export async function getGallery(config = {}) {
  try {
    return await requestFirst(ENDPOINTS.gallery, config);
  } catch (error) {
    if (isMissingRoute(error)) return null;
    throw error;
  }
}
