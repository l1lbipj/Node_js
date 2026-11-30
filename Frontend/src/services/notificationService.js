
import api from "./api";

const notificationService = {
  // Lấy danh sách thông báo
  getMyNotifications: async (params = {}) => {
    const response = await api.get("/notifications", {
      params,
    });

    return response.data;
  },

  // Đếm thông báo chưa đọc
  getUnreadCount: async () => {
    const response = await api.get(
      "/notifications/unread-count"
    );

    return response.data;
  },

  // Đánh dấu một thông báo đã đọc
  markAsRead: async (notificationId) => {
    const response = await api.patch(
      `/notifications/${notificationId}/read`
    );

    return response.data;
  },

  // Đánh dấu tất cả thông báo đã đọc
  markAllAsRead: async () => {
    const response = await api.patch(
      "/notifications/read-all"
    );

    return response.data;
  },

  // Xóa một thông báo
  deleteNotification: async (notificationId) => {
    const response = await api.delete(
      `/notifications/${notificationId}`
    );

    return response.data;
  },
};

export default notificationService;
