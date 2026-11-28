import axios from "axios";
import { clearSession, getToken } from "../utils/storage";

const DEFAULT_API_URL = "http://localhost:5000/api/v1";
const baseURL = (import.meta.env.VITE_API_URL || DEFAULT_API_URL).replace(/\/+$/, "");

const axiosInstance = axios.create({
  baseURL,
  timeout: 20000,
});

axiosInstance.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && getToken()) {
      clearSession();
      window.dispatchEvent(new Event("auth:unauthorized"));
    }
    return Promise.reject(error);
  }
);

export const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  (error?.request && !error?.response ? "Unable to reach the server. Please check your connection." : null) ||
  error?.message ||
  "Something went wrong.";

export default axiosInstance;