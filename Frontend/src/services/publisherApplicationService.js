
import api from "./api";

// ========================================
// READER - PUBLISHER APPLICATION
// ========================================

// 1. Reader gửi đơn đăng ký Publisher
export const createPublisherApplication = async (applicationData) => {
  const response = await api.post(
    "/publisher-applications",
    applicationData
  );

  return response.data;
};

// 2. Reader lấy lịch sử đơn đăng ký của mình
export const getMyPublisherApplications = async () => {
  const response = await api.get(
    "/publisher-applications/my"
  );

  return response.data;
};

// ========================================
// ADMIN - PUBLISHER APPLICATION
// ========================================

// 3. Admin lấy danh sách đơn đăng ký
export const getAllPublisherApplications = async (params = {}) => {
  const response = await api.get(
    "/publisher-applications",
    { params }
  );

  return response.data;
};

// 4. Admin xem chi tiết một đơn đăng ký
export const getPublisherApplicationById = async (id) => {
  const response = await api.get(
    `/publisher-applications/${encodeURIComponent(id)}`
  );

  return response.data;
};

// 5. Admin duyệt đơn đăng ký
export const approvePublisherApplication = async (id) => {
  const response = await api.patch(
    `/publisher-applications/${encodeURIComponent(id)}/approve`
  );

  return response.data;
};

// 6. Admin từ chối đơn đăng ký
export const rejectPublisherApplication = async (
  id,
  rejectionReason
) => {
  const response = await api.patch(
    `/publisher-applications/${encodeURIComponent(id)}/reject`,
    { rejectionReason }
  );

  return response.data;
};

// 7. Admin lấy số lượng đơn đang chờ duyệt
export const getPendingPublisherApplicationCount = async () => {
  const response = await api.get(
    "/publisher-applications/pending-count"
  );

  return response.data;
};
