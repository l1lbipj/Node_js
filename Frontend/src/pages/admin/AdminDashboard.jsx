import { useCallback, useEffect, useState } from "react";
import {
  Card,
  Col,
  Row,
  Statistic,
  Typography,
  Progress,
  Table,
  Tag,
  Spin,
  Alert,
  Button,
  Space,
  Empty,
  Tooltip,
} from "antd";

import {
  UserOutlined,
  BookOutlined,
  StarOutlined,
  CommentOutlined,
  ShopOutlined,
  FileTextOutlined,
  FlagOutlined,
  RiseOutlined,
  ReloadOutlined,
} from "@ant-design/icons";

import useAuth from "../../hooks/useAuth";
import dashboardService from "../../services/dashboardService";

const { Title, Text } = Typography;

// --- CÁC HÀM & TỪ ĐIỂN CHUẨN HÓA NHẬT KÝ HOẠT ĐỘNG ---
const entityLabels = {
  user: "Người dùng",
  book: "Sách",
  review: "Đánh giá",
  comment: "Bình luận",
  forumTopic: "Chủ đề diễn đàn",
  feedback: "Phản hồi",
  report: "Báo cáo",
  publisher: "Nhà xuất bản",
  system: "Hệ thống",
};

const entityColors = {
  user: "blue",
  book: "green",
  review: "gold",
  comment: "cyan",
  forumTopic: "purple",
  feedback: "geekblue",
  report: "red",
  publisher: "orange",
  system: "default",
};

const actionLabels = {
  CREATE: "Tạo mới",
  POST: "Tạo mới",
  UPDATE: "Cập nhật",
  PUT: "Cập nhật",
  PATCH: "Cập nhật",
  DELETE: "Xóa",
  LOGIN: "Đăng nhập",
  LOGOUT: "Đăng xuất",
  APPROVE: "Phê duyệt",
  REJECT: "Từ chối",
  BLOCK: "Khóa tài khoản",
  UNBLOCK: "Mở khóa tài khoản",
};

const actionColors = {
  CREATE: "green",
  POST: "green",
  UPDATE: "blue",
  PUT: "blue",
  PATCH: "blue",
  DELETE: "red",
  LOGIN: "cyan",
  LOGOUT: "default",
  APPROVE: "green",
  REJECT: "volcano",
  BLOCK: "red",
  UNBLOCK: "geekblue",
};

const actionVerbs = {
  CREATE: "đã tạo mới",
  POST: "đã tạo mới",
  UPDATE: "đã cập nhật",
  PUT: "đã cập nhật",
  PATCH: "đã cập nhật",
  DELETE: "đã xóa",
  LOGIN: "đã đăng nhập vào",
  LOGOUT: "đã đăng xuất khỏi",
  APPROVE: "đã phê duyệt",
  REJECT: "đã từ chối",
  BLOCK: "đã khóa",
  UNBLOCK: "đã mở khóa",
};

const customRouteRules = [
  { pattern: /\/login/i, text: "đã đăng nhập vào hệ thống" },
  { pattern: /\/logout/i, text: "đã đăng xuất khỏi hệ thống" },
  { pattern: /\/register|\/signup/i, text: "đã đăng ký tài khoản mới" },
  { pattern: /\/change-password|\/reset-password/i, text: "đã thay đổi mật khẩu" },
  { pattern: /\/profile/i, text: "đã cập nhật thông tin cá nhân" },
  { pattern: /\/approve/i, text: "đã phê duyệt nội dung" },
  { pattern: /\/reject/i, text: "đã từ chối nội dung" },
  { pattern: /\/ban|\/block|\/lock/i, text: "đã khóa tài khoản người dùng" },
  { pattern: /\/unban|\/unblock|\/unlock/i, text: "đã mở khóa tài khoản người dùng" },
  { pattern: /\/status/i, text: "đã thay đổi trạng thái" },
  { pattern: /\/role/i, text: "đã thay đổi phân quyền người dùng" },
];

const getEntityLabel = (value) => entityLabels[value] || "Dữ liệu hệ thống";

const getEntityColor = (value) => entityColors[value] || "default";

const normalizeActionKey = (action, description = "") => {
  if (action) {
    const upper = action.trim().toUpperCase();
    if (actionLabels[upper]) return upper;
  }

  const methodMatch = description.match(/\b(POST|PUT|PATCH|DELETE)\b/i);
  if (methodMatch) {
    return methodMatch[1].toUpperCase();
  }

  return "UPDATE";
};

const getActionLabel = (action, description) => {
  const key = normalizeActionKey(action, description);
  return actionLabels[key] || "Thao tác hệ thống";
};

const getActionColor = (action, description) => {
  const key = normalizeActionKey(action, description);
  return actionColors[key] || "default";
};

const formatActivityDescription = (
  description,
  action,
  entityType,
  actorName
) => {
  const actor = actorName || "Người dùng";
  const rawDesc = (description || "").trim();

  const isEndpoint =
    /(?:^|\s)(?:GET|POST|PUT|PATCH|DELETE)\s+\/[^\s]*/i.test(rawDesc) ||
    /^\/api\/[^\s]*/i.test(rawDesc) ||
    /^\/[a-z0-9-_]+\//i.test(rawDesc);

  if (rawDesc && !isEndpoint) {
    return rawDesc;
  }

  if (rawDesc) {
    const matchedRule = customRouteRules.find((rule) =>
      rule.pattern.test(rawDesc)
    );
    if (matchedRule) {
      return `${actor} ${matchedRule.text}`;
    }
  }

  const actionKey = normalizeActionKey(action, rawDesc);
  const verb = actionVerbs[actionKey] || "đã thao tác với";
  const target = getEntityLabel(entityType).toLocaleLowerCase("vi-VN");

  return `${actor} ${verb} ${target}`;
};

const formatDate = (date) => {
  if (!date || Number.isNaN(new Date(date).getTime())) {
    return "Không xác định";
  }

  return new Date(date).toLocaleString("vi-VN", {
    hour12: false,
  });
};

// --- COMPONENT CHÍNH ---
const AdminDashboard = () => {
  const { token } = useAuth();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Lấy dữ liệu Dashboard
  const fetchDashboardStats = useCallback(async () => {
    if (!token) {
      setError("Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const result = await dashboardService.getDashboardStats(token);

      if (!result?.success || !result?.data) {
        throw new Error(
          result?.message || "Không thể lấy dữ liệu Dashboard"
        );
      }

      setStats(result.data);
    } catch (err) {
      console.error("Dashboard Error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể kết nối đến máy chủ"
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchDashboardStats();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchDashboardStats]);

  // Loading
  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: 400,
        }}
      >
        <Spin size="large" tip="Đang tải dữ liệu Dashboard..." />
      </div>
    );
  }

  // Error
  if (error) {
    return (
      <div style={{ padding: 24 }}>
        <Alert
          message="Không thể tải dữ liệu Dashboard"
          description={error}
          type="error"
          showIcon
          action={
            <Button
              icon={<ReloadOutlined />}
              onClick={fetchDashboardStats}
            >
              Thử lại
            </Button>
          }
        />
      </div>
    );
  }

  // Dữ liệu
  const overview = stats?.overview || {};
  const users = stats?.users || {};
  const reports = stats?.reports || {};

  const recentActivityLogs = Array.isArray(stats?.recentActivityLogs)
    ? stats.recentActivityLogs
    : [];

  // Thống kê tổng quan
  const statisticCards = [
    {
      title: "Tổng người dùng",
      value: overview.totalUsers ?? 0,
      icon: <UserOutlined />,
      color: "#1677ff",
    },
    {
      title: "Tổng sách",
      value: overview.totalBooks ?? 0,
      icon: <BookOutlined />,
      color: "#52c41a",
    },
    {
      title: "Tổng đánh giá",
      value: overview.totalReviews ?? 0,
      icon: <StarOutlined />,
      color: "#faad14",
    },
    {
      title: "Tổng bình luận",
      value: overview.totalComments ?? 0,
      icon: <CommentOutlined />,
      color: "#722ed1",
    },
    {
      title: "Nhà xuất bản",
      value: overview.totalPublishers ?? 0,
      icon: <ShopOutlined />,
      color: "#13c2c2",
    },
    {
      title: "Chủ đề diễn đàn",
      value: overview.totalForumTopics ?? 0,
      icon: <FileTextOutlined />,
      color: "#eb2f96",
    },
    {
      title: "Tổng báo cáo",
      value: overview.totalReports ?? 0,
      icon: <FlagOutlined />,
      color: "#f5222d",
    },
    {
      title: "Rating trung bình",
      value: overview.averageRating ?? 0,
      precision: 2,
      suffix: "/ 5",
      icon: <RiseOutlined />,
      color: "#fa8c16",
    },
  ];

  // Thống kê người dùng
  const userRoleStats = users.byRole || {};
  const totalUsers = users.total ?? overview.totalUsers ?? 0;

  const getUserPercentage = (role) => {
    if (!totalUsers) return 0;

    return Math.min(
      100,
      Math.round(((userRoleStats[role] || 0) / totalUsers) * 100)
    );
  };

  // Thống kê báo cáo
  const reportStatusStats = reports.byStatus || {};
  const totalReports = reports.total ?? overview.totalReports ?? 0;

  const getReportPercentage = (status) => {
    if (!totalReports) return 0;

    return Math.min(
      100,
      Math.round(((reportStatusStats[status] || 0) / totalReports) * 100)
    );
  };

  // Bảng hoạt động gần đây
  const activityColumns = [
    {
      title: "Người dùng",
      key: "user",
      width: 200,
      render: (_, record) => (
        <Space>
          <UserOutlined />
          <Text strong>{record.userId?.fullName || "Không xác định"}</Text>
        </Space>
      ),
    },
    {
      title: "Hoạt động",
      dataIndex: "action",
      key: "action",
      width: 140,
      render: (action, record) => (
        <Tag color={getActionColor(action, record.description)}>
          {getActionLabel(action, record.description)}
        </Tag>
      ),
    },
    {
      title: "Loại đối tượng",
      dataIndex: "entityType",
      key: "entityType",
      width: 150,
      render: (entityType) => (
        <Tag color={getEntityColor(entityType)}>
          {getEntityLabel(entityType)}
        </Tag>
      ),
    },
    {
      title: "Mô tả",
      dataIndex: "description",
      key: "description",
      ellipsis: true,
      render: (description, record) => {
        const readableText = formatActivityDescription(
          description,
          record.action,
          record.entityType,
          record.userId?.fullName
        );

        return (
          <Tooltip title={readableText}>
            <span>{readableText}</span>
          </Tooltip>
        );
      },
    },
    {
      title: "Thời gian",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 180,
      render: (date) => formatDate(date),
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      {/* HEADER */}
      <Row
        justify="space-between"
        align="middle"
        gutter={[16, 16]}
        style={{ marginBottom: 24 }}
      >
        <Col>
          <Title level={2} style={{ marginBottom: 8 }}>
            Admin Dashboard
          </Title>

          <Text type="secondary">
            Tổng quan hoạt động của hệ thống Book Review & Publisher Portal
          </Text>
        </Col>

        <Col>
          <Button
            icon={<ReloadOutlined />}
            onClick={fetchDashboardStats}
            loading={loading}
          >
            Làm mới
          </Button>
        </Col>
      </Row>

      {/* STATISTICS CARDS */}
      <Row gutter={[16, 16]}>
        {statisticCards.map((item) => (
          <Col xs={24} sm={12} lg={6} key={item.title}>
            <Card
              bordered={false}
              style={{
                height: "100%",
                borderRadius: 12,
                boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
              }}
            >
              <Statistic
                title={item.title}
                value={item.value}
                precision={item.precision}
                suffix={item.suffix}
                prefix={
                  <span style={{ color: item.color }}>
                    {item.icon}
                  </span>
                }
              />
            </Card>
          </Col>
        ))}
      </Row>

      {/* STATISTICS DETAILS */}
      <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
        {/* USERS */}
        <Col xs={24} lg={12}>
          <Card
            title="Thống kê người dùng"
            bordered={false}
            style={{ borderRadius: 12 }}
          >
            {["admin", "reader", "publisher"].map((role) => {
              const roleLabels = {
                admin: "Admin",
                reader: "Reader",
                publisher: "Publisher",
              };

              const roleColors = {
                admin: "#1677ff",
                reader: "#52c41a",
                publisher: "#faad14",
              };

              return (
                <div key={role} style={{ marginBottom: 24 }}>
                  <Text strong>
                    {roleLabels[role]} ({userRoleStats[role] || 0})
                  </Text>

                  <Progress
                    percent={getUserPercentage(role)}
                    strokeColor={roleColors[role]}
                  />
                </div>
              );
            })}
          </Card>
        </Col>

        {/* REPORTS */}
        <Col xs={24} lg={12}>
          <Card
            title="Trạng thái báo cáo"
            bordered={false}
            style={{ borderRadius: 12 }}
          >
            {["pending", "resolved", "rejected"].map((status) => {
              const statusLabels = {
                pending: "Đang chờ xử lý",
                resolved: "Đã giải quyết",
                rejected: "Đã từ chối",
              };

              const statusColors = {
                pending: "#faad14",
                resolved: "#52c41a",
                rejected: "#ff4d4f",
              };

              return (
                <div key={status} style={{ marginBottom: 24 }}>
                  <Text strong>
                    {statusLabels[status]} ({reportStatusStats[status] || 0})
                  </Text>

                  <Progress
                    percent={getReportPercentage(status)}
                    strokeColor={statusColors[status]}
                  />
                </div>
              );
            })}
          </Card>
        </Col>
      </Row>

      {/* RECENT ACTIVITIES */}
      <Card
        title="Hoạt động gần đây"
        bordered={false}
        style={{
          marginTop: 24,
          borderRadius: 12,
        }}
      >
        <Table
          columns={activityColumns}
          dataSource={recentActivityLogs}
          rowKey="_id"
          pagination={{
            pageSize: 10,
            showSizeChanger: false,
          }}
          scroll={{ x: 850 }}
          locale={{
            emptyText: (
              <Empty description="Chưa có hoạt động nào" />
            ),
          }}
        />
      </Card>
    </div>
  );
};

export default AdminDashboard;