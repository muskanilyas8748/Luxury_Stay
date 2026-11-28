
const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api/v1";

const API_ORIGIN = API_URL
  .replace(/\/api\/v1\/?$/, "")
  .replace(/\/$/, "");

export const fileUrl = (path) => {
  if (!path || typeof path !== "string") {
    return "";
  }

  const cleanPath = path.trim();

  if (!cleanPath) {
    return "";
  }

  if (/^https?:\/\//i.test(cleanPath)) {
    return cleanPath;
  }

  const normalizedPath = cleanPath.startsWith("/")
    ? cleanPath
    : `/${cleanPath}`;

  return `${API_ORIGIN}${normalizedPath}`;
};
