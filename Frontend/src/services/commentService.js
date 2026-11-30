import api from "./api";

const commentService = {
  // Publisher lấy bình luận trên đánh giá thuộc sách của mình
  getPublisherComments: async (token, params = {}) => {
    const response = await api.get("/comments/publisher", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      params,
    });

    return response.data;
  },

  // Publisher trả lời bình luận trên sách của mình
  replyPublisherComment: async (token, commentId, content) => {
    const response = await api.post(
      `/comments/${commentId}/reply`,
      { content },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  },

  // ========================================
  // FORUM COMMENT
  // ========================================

  // Lấy danh sách bình luận theo chủ đề Forum
  getCommentsByTarget: async (token, targetType, targetId) => {
    const response = await api.get(
      `/comments/target/${targetType}/${targetId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  },

  // Tạo bình luận hoặc trả lời bình luận
  createComment: async (token, data) => {
    const response = await api.post("/comments", data, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  },

  // Xem chi tiết bình luận
  getCommentById: async (token, commentId) => {
    const response = await api.get(`/comments/${commentId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  },

  // Chỉnh sửa bình luận
  updateComment: async (token, commentId, data) => {
    const response = await api.put(
      `/comments/${commentId}`,
      data,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  },

  // Xóa bình luận
  deleteComment: async (token, commentId) => {
    const response = await api.delete(`/comments/${commentId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  },

  // Báo cáo bình luận
  createCommentReport: async (token, commentId, data) => {
    const response = await api.post(
      `/comments/${commentId}/report`,
      data,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  },

  // ========================================
  // ADMIN COMMENT MANAGEMENT
  // ========================================

  // Admin lấy danh sách Comment
  getAllComments: async (token, params = {}) => {
    const response = await api.get("/comments/admin", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      params,
    });

    return response.data;
  },

  // Admin xem chi tiết Comment
  getAdminCommentById: async (token, commentId) => {
    const response = await api.get(
      `/comments/admin/${commentId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  },
};

export default commentService;
