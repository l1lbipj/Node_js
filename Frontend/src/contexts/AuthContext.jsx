
import { createContext, useState, useEffect } from "react";
import authService from "../services/auth.service";
import storage from "../utils/storage";

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => storage.getUser());
  const [token, setToken] = useState(() => storage.getToken());
  const [loading, setLoading] = useState(true);

  // ==============================
  // KHỞI TẠO VÀ XÁC THỰC ĐĂNG NHẬP
  // ==============================

  useEffect(() => {
    const initializeAuth = async () => {
      const savedToken = storage.getToken();
      const savedUser = storage.getUser();

      if (!savedToken || !savedUser) {
        storage.clearAuth();
        setToken(null);
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        // Kiểm tra token với Backend
        const result = await authService.getMe(savedToken);

        if (result.success && result.data) {
          // Cập nhật thông tin user mới nhất
          storage.setUser(result.data);
          setUser(result.data);
          setToken(savedToken);
        } else {
          // Token không hợp lệ
          storage.clearAuth();
          setToken(null);
          setUser(null);
        }
      } catch (error) {
        // Token hết hạn hoặc không xác thực được
        storage.clearAuth();
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // ==============================
  // ĐĂNG NHẬP
  // ==============================

  const login = async (credentials) => {
    const result = await authService.login(credentials);

    if (result.success) {
      const { user, token } = result.data;

      storage.setToken(token);
      storage.setUser(user);

      setToken(token);
      setUser(user);
    }

    return result;
  };

  // ==============================
  // ĐĂNG NHẬP GOOGLE
  // ==============================

  const googleLoginCallback = async (googleToken) => {
    const result = await authService.getMe(googleToken);

    if (result.success) {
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
    try {
      if (token) {
        await authService.logout(token);
      }
    } finally {
      storage.clearAuth();
      setToken(null);
      setUser(null);
    }
  };

  // ==============================
  // CẬP NHẬT THÔNG TIN USER
  // ==============================

  const updateUser = (userData) => {
    storage.setUser(userData);
    setUser(userData);
  };

  // ==============================
  // ĐỒNG BỘ USER TỪ BACKEND
  // ==============================

  const refreshUser = async () => {
    if (!token) {
      return null;
    }

    try {
      const result = await authService.getMe(token);

      if (result.success && result.data) {
        storage.setUser(result.data);
        setUser(result.data);

        return result.data;
      }

      return null;
    } catch (error) {
      console.error(
        "Không thể đồng bộ thông tin người dùng:",
        error
      );

      return null;
    }
  };

  // ==============================
  // TỰ ĐỘNG ĐỒNG BỘ MỖI 30 GIÂY
  // ==============================

  useEffect(() => {
    if (!token || !user) {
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
        // Không tự động đăng xuất khi xảy ra lỗi mạng tạm thời
        console.error(
          "Không thể đồng bộ thông tin tài khoản:",
          error
        );
      }
    };

    // Kiểm tra định kỳ mỗi 30 giây
    const intervalId = setInterval(syncUser, 30000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [token, user]);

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
