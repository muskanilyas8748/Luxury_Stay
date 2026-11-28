
import api from "./axiosInstance";


export const registerUser = (payload) =>
  api.post("/auth/register", payload).then((r) => r.data);


export const verifyEmail = (token) =>
  api
    .post("/auth/verify-email", { token })
    .then((r) => r.data);


export const resendVerificationEmail = (email) =>
  api
    .post("/auth/resend-verification", { email })
    .then((r) => r.data);


export const loginUser = (payload) =>
  api.post("/auth/login", payload).then((r) => r.data);


export const forgotPassword = (email) =>
  api
    .post("/auth/forgot-password", { email })
    .then((r) => r.data);


export const resetPassword = (payload) =>
  api
    .post("/auth/reset-password", payload)
    .then((r) => r.data);


export const getMe = () =>
  api.get("/auth/me").then((r) => r.data);


export const logoutUser = () =>
  api.post("/auth/logout").then((r) => r.data);


export const login = loginUser;
export const register = registerUser;
export const logout = logoutUser;
export const me = getMe;
