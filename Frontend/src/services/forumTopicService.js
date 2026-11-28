
import api from "./api";

const forumTopicService = {
  // Lấy danh sách chủ đề Forum
  getAllForumTopics: async (token, params = {}) => {
    const response = await api.get("/forum-topics", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      params,
    });

    return response.data;
  },

  // Xem chi tiết chủ đề Forum
  getForumTopicById: async (token, topicId) => {
    const response = await api.get(`/forum-topics/${topicId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  },

  // Tạo chủ đề Forum
  // Chờ Backend hỗ trợ API
  createForumTopic: async (token, data) => {
    const response = await api.post("/forum-topics", data, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  },

  // Chỉnh sửa chủ đề Forum
  // Chờ Backend hỗ trợ API
  updateForumTopic: async (token, topicId, data) => {
    const response = await api.put(`/forum-topics/${topicId}`, data, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  },

  // Xóa chủ đề Forum
  deleteForumTopic: async (token, topicId) => {
    const response = await api.delete(`/forum-topics/${topicId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  },
};

export default forumTopicService;
