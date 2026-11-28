
import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Modal,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import {
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";

import {
  getMyPublisherApplications,
} from "../../services/publisherApplicationService";

const { Title, Text } = Typography;

const statusConfig = {
  pending: {
    label: "Đang chờ duyệt",
    color: "processing",
  },
  approved: {
    label: "Đã được duyệt",
    color: "success",
  },
  rejected: {
    label: "Bị từ chối",
    color: "error",
  },
};

const formatDate = (date) => {
  if (!date) return "Chưa có";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Không xác định";
  }

  return parsedDate.toLocaleString("vi-VN");
};

const getApplicationsFromResponse = (result) => {
  if (Array.isArray(result?.data)) {
    return result.data;
  }

  if (Array.isArray(result?.data?.applications)) {
    return result.data.applications;
  }

  if (Array.isArray(result?.data?.items)) {
    return result.data.items;
  }

  return [];
};

const PublisherApplicationHistory = () => {
  const navigate = useNavigate();

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedApplication, setSelectedApplication] =
    useState(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const fetchApplications = async () => {
    setLoading(true);

    try {
      const result = await getMyPublisherApplications();

      if (!result?.success) {
        throw new Error(
          result?.message || "Không thể tải lịch sử đăng ký"
        );
      }

      const data = getApplicationsFromResponse(result);

      setApplications(
        [...data].sort(
          (a, b) =>
            new Date(b.createdAt) - new Date(a.createdAt)
        )
      );
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          error.message ||
          "Không thể tải lịch sử đăng ký"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const handleViewDetail = (record) => {
    setSelectedApplication(record);
    setDetailOpen(true);
  };

  const columns = [
    {
      title: "STT",
      key: "index",
      width: 65,
      align: "center",
      render: (_, __, index) => index + 1,
    },
    {
      title: "Tên Nhà xuất bản",
      dataIndex: "publisherName",
      key: "publisherName",
      render: (value) => (
        <Text strong>{value || "Chưa có"}</Text>
      ),
    },
    {
      title: "Ngày đăng ký",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (value) => formatDate(value),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      align: "center",
      render: (status) => {
        const config = statusConfig[status];

        return config ? (
          <Tag color={config.color}>{config.label}</Tag>
        ) : (
          <Tag>{status || "Không xác định"}</Tag>
        );
      },
    },
    {
      title: "Lý do từ chối",
      dataIndex: "rejectionReason",
      key: "rejectionReason",
      render: (value, record) =>
        record.status === "rejected"
          ? value || "Không có lý do"
          : "—",
    },
    {
      title: "Thao tác",
      key: "action",
      align: "center",
      render: (_, record) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => handleViewDetail(record)}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  const hasPendingApplication = applications.some(
    (item) => item.status === "pending"
  );

  return (
    <div>
      <Card>
        <Space
          align="center"
          style={{
            width: "100%",
            justifyContent: "space-between",
            flexWrap: "wrap",
          }}
        >
          <div>
            <Title level={3}>
              Lịch sử đăng ký Nhà xuất bản
            </Title>

            <Text type="secondary">
              Theo dõi trạng thái và thông tin các đơn đăng ký
              Publisher của bạn.
            </Text>
          </div>

          <Space wrap>
            <Button
              icon={<ReloadOutlined />}
              onClick={fetchApplications}
              loading={loading}
            >
              Làm mới
            </Button>

            {!hasPendingApplication && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() =>
                  navigate("/reader/publisher-application")
                }
              >
                Đăng ký Publisher
              </Button>
            )}
          </Space>
        </Space>

        {hasPendingApplication && (
          <Alert
            style={{ marginTop: 20, marginBottom: 20 }}
            type="info"
            showIcon
            message="Bạn có đơn đăng ký đang chờ duyệt"
            description="Vui lòng chờ Admin xem xét. Bạn không thể gửi thêm đơn khi đơn hiện tại chưa được xử lý."
          />
        )}

        <div style={{ marginTop: 24 }}>
          <Spin spinning={loading}>
            {applications.length > 0 ? (
              <Table
                rowKey={(record) => record._id}
                columns={columns}
                dataSource={applications}
                pagination={{
                  pageSize: 10,
                  showSizeChanger: true,
                  showTotal: (total) =>
                    `Tổng cộng ${total} đơn đăng ký`,
                }}
                scroll={{ x: 850 }}
              />
            ) : (
              !loading && (
                <Empty
                  description="Bạn chưa có đơn đăng ký Publisher nào"
                >
                  <Button
                    type="primary"
                    onClick={() =>
                      navigate("/reader/publisher-application")
                    }
                  >
                    Đăng ký ngay
                  </Button>
                </Empty>
              )
            )}
          </Spin>
        </div>
      </Card>

      <Modal
        title="Chi tiết đơn đăng ký Publisher"
        open={detailOpen}
        onCancel={() => {
          setDetailOpen(false);
          setSelectedApplication(null);
        }}
        footer={[
          <Button
            key="close"
            onClick={() => setDetailOpen(false)}
          >
            Đóng
          </Button>,
        ]}
        width={750}
      >
        {selectedApplication && (
          <Descriptions
            bordered
            column={1}
            size="middle"
          >
            <Descriptions.Item label="Họ và tên">
              {selectedApplication.fullName || "Chưa có"}
            </Descriptions.Item>

            <Descriptions.Item label="Email">
              {selectedApplication.email || "Chưa có"}
            </Descriptions.Item>

            <Descriptions.Item label="Số điện thoại">
              {selectedApplication.phone || "Chưa có"}
            </Descriptions.Item>

            <Descriptions.Item label="Tên Nhà xuất bản">
              {selectedApplication.publisherName || "Chưa có"}
            </Descriptions.Item>

            <Descriptions.Item label="Địa chỉ">
              {selectedApplication.address || "Chưa có"}
            </Descriptions.Item>

            <Descriptions.Item label="Lý do đăng ký">
              {selectedApplication.reason || "Chưa có"}
            </Descriptions.Item>

            <Descriptions.Item label="Ngày đăng ký">
              {formatDate(selectedApplication.createdAt)}
            </Descriptions.Item>

            <Descriptions.Item label="Trạng thái">
              <Tag
                color={
                  statusConfig[selectedApplication.status]?.color
                }
              >
                {
                  statusConfig[selectedApplication.status]?.label ||
                  selectedApplication.status
                }
              </Tag>
            </Descriptions.Item>

            {selectedApplication.status === "rejected" && (
              <Descriptions.Item label="Lý do từ chối">
                {selectedApplication.rejectionReason ||
                  "Không có lý do từ chối"}
              </Descriptions.Item>
            )}

            {selectedApplication.reviewedAt && (
              <Descriptions.Item label="Ngày xử lý">
                {formatDate(selectedApplication.reviewedAt)}
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>
    </div>
  );
};

export default PublisherApplicationHistory;
