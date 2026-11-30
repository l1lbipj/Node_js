
import {
  createContext,
  useState,
  useEffect,
  useCallback,
} from "react";

import authService from "../services/auth.service";
import storage from "../utils/storage";

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => storage.getUser());
  const [token, setToken] = useState(() => storage.getToken());
  const [loading, setLoading] = useState(true);

  // ==============================
  // XÓA THÔNG TIN ĐĂNG NHẬP
  // ==============================

  const clearAuth = useCallback(() => {
    storage.clearAuth();
    setToken(null);
    setUser(null);
  }, []);

  // ==============================
  // CẬP NHẬT THÔNG TIN USER
  // ==============================

  const updateUser = useCallback((userData) => {
    if (!userData) return;

    storage.setUser(userData);
    setUser(userData);
  }, []);

  // ==============================
  // KHỞI TẠO VÀ XÁC THỰC ĐĂNG NHẬP
  // ==============================

  useEffect(() => {
    let isMounted = true;

    const initializeAuth = async () => {
      const savedToken = storage.getToken();
      const savedUser = storage.getUser();

      if (!savedToken || !savedUser) {
        storage.clearAuth();

        if (isMounted) {
          setToken(null);
          setUser(null);
          setLoading(false);
        }

        return;
      }

      try {
        const result = await authService.getMe(savedToken);

        if (!isMounted) return;

        if (result.success && result.data) {
          storage.setUser(result.data);

          setUser(result.data);
          setToken(savedToken);
        } else {
          clearAuth();
        }
      } catch (error) {
        if (!isMounted) return;

        const status = error.response?.status;

        if (status === 401 || status === 403) {
          clearAuth();
        } else {
          // Giữ phiên đăng nhập khi lỗi mạng tạm thời
          setUser(savedUser);
          setToken(savedToken);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    initializeAuth();

    return () => {
      isMounted = false;
    };
  }, [clearAuth]);

  // ==============================
  // ĐĂNG NHẬP
  // ==============================

  const login = async (credentials) => {
    const result = await authService.login(credentials);

    if (result.success && result.data) {
      const {
        user: userData,
        token: accessToken,
      } = result.data;

      storage.setToken(accessToken);
      storage.setUser(userData);

      setToken(accessToken);
      setUser(userData);
    }

    return result;
  };

  // ==============================
  // ĐĂNG NHẬP GOOGLE
  // ==============================

  const googleLoginCallback = async (googleToken) => {
    const result = await authService.getMe(googleToken);

    if (result.success && result.data) {
      const userData = result.data;

      storage.setToken(googleToken);
      storage.setUser(userData);

      setToken(googleToken);
      setUser(userData);
    }

    return result;
  };

  // ==============================
  // ĐĂNG KÝ
  // ==============================

  const register = async (userData) => {
    return await authService.register(userData);
  };

  // ==============================
  // ĐĂNG XUẤT
  // ==============================

  const logout = async () => {
    const currentToken = storage.getToken();

    try {
      if (currentToken) {
        await authService.logout(currentToken);
      }
    } finally {
      clearAuth();
    }
  };

  // ==============================
  // ĐỒNG BỘ USER TỪ BACKEND
  // ==============================

  const refreshUser = useCallback(async () => {
    const currentToken = storage.getToken();

    if (!currentToken) {
      clearAuth();
      return null;
    }

    try {
      const result = await authService.getMe(currentToken);

      if (result.success && result.data) {
        storage.setUser(result.data);
        storage.setToken(currentToken);

        setUser(result.data);
        setToken(currentToken);

        return result.data;
      }

      return null;
    } catch (error) {
      const status = error.response?.status;

      if (status === 401 || status === 403) {
        clearAuth();
      } else {
        console.error(
          "Không thể đồng bộ thông tin người dùng:",
          error
        );
      }

      return null;
    }
  }, [clearAuth]);

  // ==============================
  // TỰ ĐỘNG ĐỒNG BỘ MỖI 30 GIÂY
  // ==============================

  useEffect(() => {
    if (!token) {
      return;
    }

    let isMounted = true;

    const syncUser = async () => {
      try {
        const result = await authService.getMe(token);

        if (isMounted && result.success && result.data) {
          storage.setUser(result.data);
          setUser(result.data);
        }
      } catch (error) {
        if (!isMounted) return;

        const status = error.response?.status;

        if (status === 401 || status === 403) {
          clearAuth();
        } else {
          console.error(
            "Không thể đồng bộ thông tin tài khoản:",
            error
          );
        }
      }
    };

    const intervalId = setInterval(syncUser, 30000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [token, clearAuth]);

  // ==============================
  // CONTEXT VALUE
  // ==============================

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(token && user),
    login,
    googleLoginCallback,
    register,
    logout,
    updateUser,
    refreshUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
