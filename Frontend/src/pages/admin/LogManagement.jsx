import { useCallback, useEffect, useState } from "react";
import {
  Card,
  Table,
  Input,
  Select,
  Tag,
  Space,
  Button,
  Modal,
  Descriptions,
  Typography,
  Avatar,
  Tooltip,
  message,
  Spin,
  Empty,
} from "antd";
import {
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  HistoryOutlined,
  UserOutlined,
} from "@ant-design/icons";

import useAuth from "../../hooks/useAuth";
import logService from "../../services/logService";

const { Title, Text } = Typography;

const entityOptions = [
  { value: "user", label: "Người dùng" },
  { value: "book", label: "Sách" },
  { value: "review", label: "Đánh giá" },
  { value: "comment", label: "Bình luận" },
  { value: "forumTopic", label: "Chủ đề diễn đàn" },
  { value: "feedback", label: "Phản hồi" },
  { value: "report", label: "Báo cáo" },
  { value: "publisher", label: "Nhà xuất bản" },
  { value: "system", label: "Hệ thống" },
];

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

const roleLabels = {
  admin: "Quản trị viên",
  publisher: "Nhà xuất bản",
  reader: "Độc giả",
};

// Từ điển ánh xạ các endpoint đặc thù sang ngôn ngữ nghiệp vụ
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

const getEntityLabel = (value) => {
  return (
    entityOptions.find((item) => item.value === value)?.label ||
    "dữ liệu hệ thống"
  );
};

const normalizeActionKey = (action, description = "") => {
  if (action) {
    const upper = action.trim().toUpperCase();
    if (actionLabels[upper]) return upper;
  }

  // Fallback trích xuất từ HTTP Method trong description nếu action không rõ ràng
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

/**
 * Chuyển đổi mọi mô tả kỹ thuật / endpoint thành câu tiếng Việt tự nhiên
 */
const formatActivityDescription = (
  description,
  action,
  entityType,
  actorName
) => {
  const actor = actorName || "Người dùng";
  const rawDesc = (description || "").trim();

  // Kiểm tra xem description có chứa endpoint hoặc HTTP method không
  const isEndpoint =
    /(?:^|\s)(?:GET|POST|PUT|PATCH|DELETE)\s+\/[^\s]*/i.test(rawDesc) ||
    /^\/api\/[^\s]*/i.test(rawDesc) ||
    /^\/[a-z0-9-_]+\//i.test(rawDesc);

  // Nếu description đã là văn bản mô tả tự nhiên từ backend (không chứa endpoint)
  if (rawDesc && !isEndpoint) {
    return rawDesc;
  }

  // 1. Kiểm tra các rule nghiệp vụ đặc thù từ đường dẫn endpoint
  if (rawDesc) {
    const matchedRule = customRouteRules.find((rule) =>
      rule.pattern.test(rawDesc)
    );
    if (matchedRule) {
      return `${actor} ${matchedRule.text}`;
    }
  }

  // 2. Ghép câu chuẩn theo cấu trúc: [Người thực hiện] + [Động từ] + [Đối tượng]
  const actionKey = normalizeActionKey(action, rawDesc);
  const verb = actionVerbs[actionKey] || "đã thao tác với";
  const target = getEntityLabel(entityType).toLocaleLowerCase("vi-VN");

  return `${actor} ${verb} ${target}`;
};

const getRoleLabel = (value) =>
  roleLabels[value] || value || "Không có dữ liệu";

const formatDate = (date) => {
  if (!date) return "Không có dữ liệu";

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) {
    return "Không hợp lệ";
  }

  return parsedDate.toLocaleString("vi-VN", {
    hour12: false,
  });
};

const LogManagement = () => {
  const { token, loading: authLoading } = useAuth();

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  // Bộ lọc
  const [search, setSearch] = useState("");
  const [entityType, setEntityType] = useState(undefined);

  // Phân trang
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });

  // Chi tiết nhật ký
  const [selectedLog, setSelectedLog] = useState(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  // Lấy danh sách nhật ký
  const fetchLogs = useCallback(
    async (page = 1, pageSize = 20, filters = {}) => {
      if (!token) return;

      try {
        setLoading(true);

        const params = {
          page,
          limit: pageSize,
        };

        if (filters.search?.trim()) {
          params.search = filters.search.trim();
        }

        if (filters.entityType) {
          params.entityType = filters.entityType;
        }

        const response = await logService.getAllActivityLogs(token, params);
        const result = response?.data;

        setLogs(result?.activityLogs || []);

        setPagination({
          current: result?.pagination?.page || page,
          pageSize: result?.pagination?.limit || pageSize,
          total: result?.pagination?.total || 0,
        });
      } catch (error) {
        console.error("Fetch Activity Logs Error:", error);
        message.error(
          error.response?.data?.message ||
            "Không thể tải danh sách nhật ký hoạt động"
        );
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  // Chờ AuthContext xác thực xong
  useEffect(() => {
    if (authLoading || !token) return undefined;

    const timer = window.setTimeout(() => {
      fetchLogs(1, 20, {
        search: "",
        entityType: undefined,
      });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [authLoading, token, fetchLogs]);

  // Tìm kiếm và lọc
  const handleSearch = () => {
    fetchLogs(1, pagination.pageSize, {
      search,
      entityType,
    });
  };

  // Đặt lại bộ lọc
  const handleReset = () => {
    setSearch("");
    setEntityType(undefined);

    fetchLogs(1, pagination.pageSize, {
      search: "",
      entityType: undefined,
    });
  };

  // Làm mới danh sách
  const handleRefresh = () => {
    fetchLogs(pagination.current, pagination.pageSize, {
      search,
      entityType,
    });
  };

  // Xem chi tiết nhật ký
  const handleViewDetail = async (record) => {
    if (!token) {
      message.error("Vui lòng đăng nhập lại");
      return;
    }

    try {
      setDetailVisible(true);
      setDetailLoading(true);
      setSelectedLog(null);

      const response = await logService.getActivityLogById(token, record._id);
      setSelectedLog(response?.data || null);
    } catch (error) {
      console.error("Get Activity Log Detail Error:", error);
      message.error(
        error.response?.data?.message || "Không thể tải chi tiết nhật ký"
      );
      setDetailVisible(false);
    } finally {
      setDetailLoading(false);
    }
  };

  // Đóng modal chi tiết
  const handleCloseDetail = () => {
    setDetailVisible(false);
    setSelectedLog(null);
  };

  // Cấu hình cột bảng
  const columns = [
    {
      title: "STT",
      key: "index",
      width: 65,
      align: "center",
      render: (_, __, index) =>
        (pagination.current - 1) * pagination.pageSize + index + 1,
    },
    {
      title: "Người thực hiện",
      dataIndex: "userId",
      key: "user",
      width: 220,
      render: (user) => (
        <Space>
          <Avatar src={user?.avatar} icon={<UserOutlined />} />
          <div>
            <Text strong>{user?.fullName || "Người dùng không tồn tại"}</Text>
            <br />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {user?.email || "Không có email"}
            </Text>
          </div>
        </Space>
      ),
    },
    {
      title: "Hành động",
      dataIndex: "action",
      key: "action",
      width: 150,
      render: (action, record) => (
        <Tag color={getActionColor(action, record.description)}>
          {getActionLabel(action, record.description)}
        </Tag>
      ),
    },
    {
      title: "Đối tượng tác động",
      dataIndex: "entityType",
      key: "entityType",
      width: 160,
      render: (value) => (
        <Tag color={entityColors[value] || "default"}>
          {getEntityLabel(value)}
        </Tag>
      ),
    },
    {
      title: "Nội dung hoạt động",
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
      width: 185,
      render: (date) => formatDate(date),
    },
    {
      title: "Thao tác",
      key: "operations",
      width: 90,
      align: "center",
      render: (_, record) => (
        <Tooltip title="Xem chi tiết">
          <Button
            type="primary"
            ghost
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          />
        </Tooltip>
      ),
    },
  ];

  if (authLoading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: 400,
        }}
      >
        <Spin size="large" tip="Đang xác thực tài khoản..." />
      </div>
    );
  }

  if (!token) {
    return (
      <Card>
        <Empty description="Vui lòng đăng nhập để xem nhật ký hoạt động" />
      </Card>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      <Card>
        {/* Tiêu đề */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 16,
            marginBottom: 24,
          }}
        >
          <Space>
            <HistoryOutlined style={{ fontSize: 26 }} />
            <Title level={3} style={{ margin: 0 }}>
              Quản lý nhật ký hoạt động
            </Title>
          </Space>

          <Button
            icon={<ReloadOutlined />}
            onClick={handleRefresh}
            loading={loading}
          >
            Làm mới
          </Button>
        </div>

        <Text type="secondary" style={{ display: "block", marginBottom: 20 }}>
          Theo dõi lịch sử thao tác của người dùng và quản trị viên trên hệ thống.
        </Text>

        {/* Bộ lọc */}
        <Space
          wrap
          style={{
            display: "flex",
            marginBottom: 20,
          }}
        >
          <Input
            placeholder="Tìm kiếm theo nội dung hoặc hành động..."
            prefix={<SearchOutlined />}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onPressEnter={handleSearch}
            allowClear
            style={{ width: 320 }}
          />

          <Select
            placeholder="Lọc theo đối tượng"
            allowClear
            value={entityType}
            onChange={setEntityType}
            options={entityOptions}
            style={{ width: 210 }}
          />

          <Button
            type="primary"
            icon={<SearchOutlined />}
            onClick={handleSearch}
          >
            Tìm kiếm
          </Button>

          <Button onClick={handleReset}>Đặt lại</Button>
        </Space>

        {/* Bảng nhật ký */}
        <Table
          rowKey="_id"
          columns={columns}
          dataSource={logs}
          loading={loading}
          scroll={{ x: 1150 }}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            showTotal: (total) => `Tổng cộng ${total} nhật ký`,
            onChange: (page, pageSize) => {
              fetchLogs(page, pageSize, {
                search,
                entityType,
              });
            },
          }}
          locale={{
            emptyText: "Chưa có nhật ký hoạt động",
          }}
        />
      </Card>

      {/* Modal chi tiết */}
      <Modal
        title={
          <Space>
            <HistoryOutlined />
            Chi tiết nhật ký hoạt động
          </Space>
        }
        open={detailVisible}
        onCancel={handleCloseDetail}
        footer={[
          <Button key="close" onClick={handleCloseDetail}>
            Đóng
          </Button>,
        ]}
        width={680}
        destroyOnHidden
      >
        {detailLoading ? (
          <div style={{ textAlign: "center", padding: 40 }}>
            <Spin tip="Đang tải chi tiết..." />
          </div>
        ) : selectedLog ? (
          <Descriptions bordered column={1} size="middle">
            <Descriptions.Item label="Mã nhật ký">
              {selectedLog._id}
            </Descriptions.Item>

            <Descriptions.Item label="Người thực hiện">
              <Space>
                <Avatar
                  src={selectedLog.userId?.avatar}
                  icon={<UserOutlined />}
                />
                <div>
                  <Text strong>
                    {selectedLog.userId?.fullName || "Người dùng không tồn tại"}
                  </Text>
                  <br />
                  <Text type="secondary">
                    {selectedLog.userId?.email || "Không có email"}
                  </Text>
                </div>
              </Space>
            </Descriptions.Item>

            <Descriptions.Item label="Vai trò">
              {getRoleLabel(selectedLog.userId?.role)}
            </Descriptions.Item>

            <Descriptions.Item label="Hành động">
              <Tag
                color={getActionColor(
                  selectedLog.action,
                  selectedLog.description
                )}
              >
                {getActionLabel(selectedLog.action, selectedLog.description)}
              </Tag>
            </Descriptions.Item>

            <Descriptions.Item label="Đối tượng tác động">
              <Tag color={entityColors[selectedLog.entityType] || "default"}>
                {getEntityLabel(selectedLog.entityType)}
              </Tag>
            </Descriptions.Item>

            <Descriptions.Item label="Nội dung hoạt động">
              {formatActivityDescription(
                selectedLog.description,
                selectedLog.action,
                selectedLog.entityType,
                selectedLog.userId?.fullName
              )}
            </Descriptions.Item>

            <Descriptions.Item label="Địa chỉ IP">
              {selectedLog.ipAddress || "Không có dữ liệu"}
            </Descriptions.Item>

            <Descriptions.Item label="Thời gian thực hiện">
              {formatDate(selectedLog.createdAt)}
            </Descriptions.Item>
          </Descriptions>
        ) : (
          <Empty description="Không có dữ liệu nhật ký" />
        )}
      </Modal>
    </div>
  );
};

export default LogManagement;