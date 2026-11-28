
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import * as authApi from "../api/authApi";

import {
  clearSession as clearStoredSession,
  getStoredUser,
  getToken,
  setStoredUser,
  setToken,
} from "../utils/storage";

import { TOKEN_KEY, USER_KEY } from "../utils/constants";

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext(null);


const normalizeUser = (raw) => {
  if (!raw) return null;

  let data = raw;

  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (!data || typeof data !== "object") return null;

  const id = data._id ?? data.id;

  return {
    ...data,
    id,
    _id: id,
  };
};

const unwrap = (response) => response?.data ?? response;

const toError = (error, fallback) => {
  const data = error?.response?.data;

  const message =
    data?.message ||
    data?.error ||
    (error?.request && !error?.response
      ? "Unable to reach the server. Please check your connection."
      : null) ||
    error?.message ||
    fallback;

  const nextError = new Error(message);

  nextError.status = error?.response?.status;
  nextError.emailNotVerified = Boolean(data?.emailNotVerified);
  nextError.code = data?.code;
  nextError.responseData = data;

  return nextError;
};


export function AuthProvider({ children }) {
  const [user, setUser] = useState(() =>
    normalizeUser(getStoredUser())
  );

  const [token, setTokenState] = useState(() =>
    getToken() || null
  );

  const [initializing, setInitializing] = useState(() =>
    Boolean(getToken())
  );

  const [actionLoading, setActionLoading] = useState(false);

  const mounted = useRef(true);
  const userRef = useRef(user);
  const tokenRef = useRef(token);


  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);


  const clearSession = useCallback(() => {
    clearStoredSession();

    userRef.current = null;
    tokenRef.current = null;

    setTokenState(null);
    setUser(null);
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    if (!nextToken || !nextUser) {
      throw new Error(
        "Invalid login response. Token or user information is missing."
      );
    }

    const normalized = normalizeUser(nextUser);

    if (!normalized) {
      throw new Error(
        "Invalid user information received from the server."
      );
    }

    setToken(nextToken);
    setStoredUser(normalized);

    tokenRef.current = nextToken;
    userRef.current = normalized;

    setTokenState(nextToken);
    setUser(normalized);

    return normalized;
  }, []);


  useEffect(() => {
    const savedToken = getToken();

    if (!savedToken) return undefined;

    let cancelled = false;

    const restoreSession = async () => {
      try {
        const response = unwrap(await authApi.getMe());

        if (cancelled) return;

        const freshUser = normalizeUser(response?.user);

        if (freshUser) {
          setStoredUser(freshUser);

          userRef.current = freshUser;
          tokenRef.current = savedToken;

          setUser(freshUser);
          setTokenState(savedToken);
        } else {
          clearSession();
        }
      } catch (error) {
        if (!cancelled && error?.response?.status === 401) {
          clearSession();
        }
      } finally {
        if (!cancelled && mounted.current) {
          setInitializing(false);
        }
      }
    };

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, [clearSession]);


  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };

    window.addEventListener(
      "auth:unauthorized",
      handleUnauthorized
    );

    window.addEventListener(
      "auth:logout",
      handleUnauthorized
    );

    return () => {
      window.removeEventListener(
        "auth:unauthorized",
        handleUnauthorized
      );

      window.removeEventListener(
        "auth:logout",
        handleUnauthorized
      );
    };
  }, [clearSession]);


  useEffect(() => {
    const handleStorage = (event) => {
      if (
        event.key !== null &&
        event.key !== TOKEN_KEY &&
        event.key !== USER_KEY
      ) {
        return;
      }

      const currentToken = getToken() || null;

      if (!currentToken) {
        if (tokenRef.current) {
          clearSession();
        }

        return;
      }

      if (currentToken !== tokenRef.current) {
        const storedUser = normalizeUser(getStoredUser());

        tokenRef.current = currentToken;
        userRef.current = storedUser;

        setTokenState(currentToken);
        setUser(storedUser);
      }
    };

    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, [clearSession]);


  const register = useCallback(async (formData) => {
    setActionLoading(true);

    try {
      const response = unwrap(
        await authApi.register(formData)
      );

      if (!response?.success) {
        throw new Error(
          response?.message ||
            "Registration could not be completed."
        );
      }

      return response;
    } catch (error) {
      throw toError(
        error,
        "Registration failed. Please try again."
      );
    } finally {
      if (mounted.current) {
        setActionLoading(false);
      }
    }
  }, []);


  const login = useCallback(
    async (credentials) => {
      setActionLoading(true);

      try {
        const response = unwrap(
          await authApi.login(credentials)
        );

        return persistSession(
          response?.token,
          response?.user
        );
      } catch (error) {
        throw toError(
          error,
          "Login failed. Please try again."
        );
      } finally {
        if (mounted.current) {
          setActionLoading(false);
        }
      }
    },
    [persistSession]
  );


  const resendVerification = useCallback(async (email) => {
    try {
      const response = unwrap(
        await authApi.resendVerificationEmail(email)
      );

      return response;
    } catch (error) {
      throw toError(
        error,
        "Unable to resend verification email. Please try again."
      );
    }
  }, []);


  const logout = useCallback(async () => {
    setActionLoading(true);

    try {
      await authApi.logout();
    } catch {
    } finally {
      clearSession();

      if (mounted.current) {
        setActionLoading(false);
      }
    }
  }, [clearSession]);


  const refreshUser = useCallback(async () => {
    try {
      const response = unwrap(
        await authApi.getMe()
      );

      const freshUser = normalizeUser(response?.user);

      if (freshUser) {
        setStoredUser(freshUser);

        userRef.current = freshUser;
        setUser(freshUser);
      }

      return freshUser;
    } catch (error) {
      if (error?.response?.status === 401) {
        clearSession();
      }

      throw toError(
        error,
        "Unable to refresh your profile."
      );
    }
  }, [clearSession]);


  const updateUser = useCallback((partial) => {
    const current = userRef.current;

    if (!current) return;

    const updated = normalizeUser({
      ...current,
      ...partial,
    });

    userRef.current = updated;

    setStoredUser(updated);
    setUser(updated);
  }, []);


  const hasRole = useCallback(
    (...roles) => {
      if (!user?.role) return false;

      return roles.flat().includes(user.role);
    },
    [user]
  );


  const value = useMemo(
    () => ({
      user,
      token,

      role: user?.role ?? null,

      isAuthenticated: Boolean(token && user),

      initializing,
      actionLoading,

      login,
      register,
      resendVerification,
      logout,

      refreshUser,
      updateUser,
      hasRole,
    }),
    [
      user,
      token,
      initializing,
      actionLoading,
      login,
      register,
      resendVerification,
      logout,
      refreshUser,
      updateUser,
      hasRole,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
