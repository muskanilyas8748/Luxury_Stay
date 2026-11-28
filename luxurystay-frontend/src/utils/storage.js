import { TOKEN_KEY, USER_KEY } from "./constants";

const attempt = (action, fallback = null) => {
  try {
    return action();
  } catch {
    return fallback;
  }
};


export const getToken = () => attempt(() => localStorage.getItem(TOKEN_KEY));

export const setToken = (token) =>
  attempt(() => {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  });

export const removeToken = () => attempt(() => localStorage.removeItem(TOKEN_KEY));

export const getStoredUser = () =>
  attempt(() => {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  });

export const setStoredUser = (user) =>
  attempt(() => {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  });

export const clearSession = () =>
  attempt(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  });


export const storage = {
  getToken,
  setToken,
  removeToken,
  getUser: getStoredUser,
  setUser: setStoredUser,
  clear: clearSession,
};