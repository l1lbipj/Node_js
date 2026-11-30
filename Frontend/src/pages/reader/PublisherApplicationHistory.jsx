
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  Modal,
  Spin,
  Table,
  Tag,
  Typography,
  message,
  Divider,
} from "antd";

import useAuth from "../../hooks/useAuth";

import {
  createPublisherApplication,
  getMyPublisherApplications,
} from "../../services/publisherApplicationService";

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

// ======================================
// CẤU HÌNH TRẠNG THÁI
// ======================================

const statusConfig = {
  pending: {
    color: "processing",
    label: "Đang chờ duyệt",
  },
  approved: {
    color: "success",
    label: "Đã phê duyệt",
  },
  rejected: {
    color: "error",
    label: "Đã từ chối",
  },
};

// ======================================
// FORMAT NGÀY
// ======================================

const formatDate = (date) => {
  if (!date) return "—";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "—";
  }

  return parsedDate.toLocaleString("vi-VN");
};

// ======================================
// COMPONENT
// ======================================

const PublisherApplication = () => {
  const {
    user,
    token,
    loading: authLoading,
    refreshUser,
  } = useAuth();

  const [form] = Form.useForm();

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [detailApplication, setDetailApplication] = useState(null);

  // ======================================
  // LẤY LỊCH SỬ ĐƠN ĐĂNG KÝ
  // ======================================

  const fetchApplications = useCallback(async () => {
    setLoading(true);

    try {
      const result = await getMyPublisherApplications();

      if (!result.success) {
        message.error(
          result.message || "Không thể tải lịch sử đăng ký"
        );

        return null;
      }

      const data = Array.isArray(result.data)
        ? result.data
        : result.data?.applications || [];

      const sortedData = [...data].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      );

      setApplications(sortedData);

      return sortedData;
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Lỗi khi tải lịch sử đăng ký"
      );

      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // ======================================
  // KHỞI TẠO TRANG VÀ ĐỒNG BỘ USER
  // ======================================

  useEffect(() => {
    if (authLoading) return;

    let isMounted = true;

    const initializePage = async () => {
      if (!token || !user) {
        setApplications([]);
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        // Đồng bộ thông tin tài khoản mới nhất
        await refreshUser();

        if (isMounted) {
          await fetchApplications();
        }
      } catch (error) {
        console.error(
          "Không thể khởi tạo trang đăng ký Publisher:",
          error
        );
      }
    };

    initializePage();

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, token, fetchApplications]);

  // ======================================
  // XÁC ĐỊNH TRẠNG THÁI ĐƠN
  // ======================================

  const pendingApplication = applications.find(
    (application) => application.status === "pending"
  );

  const approvedApplication = applications.find(
    (application) => application.status === "approved"
  );

  // ======================================
  // HIỂN THỊ TRẠNG THÁI
  // ======================================

  const getStatusTag = (status) => {
    const config = statusConfig[status] || {
      color: "default",
      label: "Không xác định",
    };

    return <Tag color={config.color}>{config.label}</Tag>;
  };

  // ======================================
  // GỬI ĐƠN ĐĂNG KÝ
  // ======================================

  const handleSubmit = async (values) => {
    if (submitting) return;

    if (pendingApplication || approvedApplication) {
      message.warning(
        "Bạn không thể gửi thêm đơn đăng ký Publisher"
      );

      return;
    }

    setSubmitting(true);

    try {
      const result = await createPublisherApplication({
        phone: values.phone.trim(),
        publisherName: values.publisherName.trim(),
        address: values.address.trim(),
        reason: values.reason.trim(),
      });

      if (!result.success) {
        message.error(
          result.message || "Không thể gửi đơn đăng ký"
        );

        return;
      }

      message.success("Gửi đơn đăng ký thành công");

      form.resetFields();

      // Đồng bộ thông tin người dùng
      await refreshUser();

      // Tải lại lịch sử đăng ký
      await fetchApplications();
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Đã xảy ra lỗi khi gửi đơn đăng ký"
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ======================================
  // CỘT LỊCH SỬ
  // ======================================

  const columns = [
    {
      title: "STT",
      key: "index",
      width: 70,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Tên nhà xuất bản",
      dataIndex: "publisherName",
      key: "publisherName",
    },
    {
      title: "Ngày đăng ký",
      dataIndex: "createdAt",
      key: "createdAt",
      render: formatDate,
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      render: getStatusTag,
    },
    {
      title: "Thao tác",
      key: "action",
      width: 100,
      render: (_, record) => (
        <Button
          type="link"
          onClick={() => setDetailApplication(record)}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  // ======================================
  // LOADING
  // ======================================

  if (authLoading || loading) {
    return (
      <div style={{ textAlign: "center", padding: 50 }}>
        <Spin size="large" />
      </div>
    );
  }

  // ======================================
  // KIỂM TRA ĐĂNG NHẬP
  // ======================================

  if (!user) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Vui lòng đăng nhập"
        description="Bạn cần đăng nhập để sử dụng chức năng đăng ký Publisher."
      />
    );
  }

  // ======================================
  // GIAO DIỆN CHÍNH
  // ======================================

  return (
    <div>
      <Title level={3}>
        Đăng ký trở thành Nhà xuất bản
      </Title>

      <Paragraph type="secondary">
        Đăng ký tài khoản Nhà xuất bản để có thể quản lý và
        phát hành sách trên Book Nest.
      </Paragraph>

      {/* THÔNG BÁO ĐÃ ĐƯỢC DUYỆT */}

      {approvedApplication && (
        <Card style={{ marginBottom: 20 }}>
          <Alert
            type="success"
            showIcon
            message="Bạn đã trở thành Publisher"
            description="Đơn đăng ký của bạn đã được phê duyệt. Bạn có thể sử dụng các chức năng dành cho Nhà xuất bản."
          />

          <Divider />

          <Descriptions bordered column={1}>
            <Descriptions.Item label="Tên nhà xuất bản">
              {approvedApplication.publisherId?.name ||
                approvedApplication.publisherName}
            </Descriptions.Item>

            <Descriptions.Item label="Ngày phê duyệt">
              {formatDate(approvedApplication.reviewedAt)}
            </Descriptions.Item>

            <Descriptions.Item label="Trạng thái">
              {getStatusTag(approvedApplication.status)}
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      {/* THÔNG BÁO ĐƠN ĐANG CHỜ */}

      {pendingApplication && (
        <Alert
          type="warning"
          showIcon
          message="Đơn đăng ký đang chờ phê duyệt"
          description={
            <div>
              <Paragraph>
                Bạn đã gửi đơn đăng ký vào{" "}
                {formatDate(pendingApplication.createdAt)}.
              </Paragraph>

              <Paragraph>
                Tên nhà xuất bản:{" "}
                <Text strong>
                  {pendingApplication.publisherName}
                </Text>
              </Paragraph>

              Bạn không thể chỉnh sửa hoặc gửi đơn mới khi đơn
              hiện tại chưa được xử lý.
            </div>
          }
          style={{ marginBottom: 20 }}
        />
      )}

      {/* FORM ĐĂNG KÝ */}

      {!pendingApplication && !approvedApplication && (
        <Card title="Thông tin đăng ký">
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
          >
            <Form.Item label="Họ và tên">
              <Input
                value={user.fullName || ""}
                readOnly
              />
            </Form.Item>

            <Form.Item label="Email">
              <Input
                value={user.email || ""}
                readOnly
              />
            </Form.Item>

            <Form.Item
              name="phone"
              label="Số điện thoại"
              rules={[
                {
                  required: true,
                  message: "Vui lòng nhập số điện thoại",
                },
                {
                  pattern: /^\d{10,11}$/,
                  message: "Số điện thoại phải có 10-11 chữ số",
                },
              ]}
            >
              <Input
                maxLength={11}
                placeholder="Nhập số điện thoại"
              />
            </Form.Item>

            <Form.Item
              name="publisherName"
              label="Tên nhà xuất bản"
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: "Vui lòng nhập tên nhà xuất bản",
                },
                {
                  max: 150,
                  message: "Tên không được vượt quá 150 ký tự",
                },
              ]}
            >
              <Input
                maxLength={150}
                placeholder="Nhập tên nhà xuất bản"
              />
            </Form.Item>

            <Form.Item
              name="address"
              label="Địa chỉ"
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: "Vui lòng nhập địa chỉ",
                },
                {
                  max: 500,
                  message: "Địa chỉ không được vượt quá 500 ký tự",
                },
              ]}
            >
              <TextArea
                rows={3}
                placeholder="Nhập địa chỉ nhà xuất bản"
                maxLength={500}
                showCount
              />
            </Form.Item>

            <Form.Item
              name="reason"
              label="Lý do đăng ký"
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: "Vui lòng nhập lý do đăng ký",
                },
                {
                  max: 2000,
                  message: "Lý do không được vượt quá 2000 ký tự",
                },
              ]}
            >
              <TextArea
                rows={5}
                placeholder="Trình bày lý do bạn muốn trở thành Nhà xuất bản..."
                maxLength={2000}
                showCount
              />
            </Form.Item>

            <Button
              type="primary"
              htmlType="submit"
              loading={submitting}
              disabled={submitting}
            >
              Gửi đơn đăng ký
            </Button>
          </Form>
        </Card>
      )}

      {/* LỊCH SỬ ĐĂNG KÝ */}

      <Card
        title="Lịch sử đăng ký Publisher"
        style={{ marginTop: 24 }}
      >
        <Table
          rowKey="_id"
          columns={columns}
          dataSource={applications}
          locale={{
            emptyText: "Bạn chưa có đơn đăng ký nào",
          }}
          pagination={{
            pageSize: 5,
            showSizeChanger: false,
            showTotal: (total) => `Tổng cộng ${total} đơn`,
          }}
          scroll={{ x: 700 }}
        />
      </Card>

      {/* CHI TIẾT ĐƠN */}

      <Modal
        title="Chi tiết đơn đăng ký"
        open={Boolean(detailApplication)}
        onCancel={() => setDetailApplication(null)}
        footer={[
          <Button
            key="close"
            onClick={() => setDetailApplication(null)}
          >
            Đóng
          </Button>,
        ]}
        width={700}
      >
        {detailApplication && (
          <Descriptions bordered column={1}>
            <Descriptions.Item label="Họ và tên">
              {detailApplication.fullName || "—"}
            </Descriptions.Item>

            <Descriptions.Item label="Email">
              {detailApplication.email || "—"}
            </Descriptions.Item>

            <Descriptions.Item label="Tên nhà xuất bản">
              {detailApplication.publisherName || "—"}
            </Descriptions.Item>

            <Descriptions.Item label="Số điện thoại">
              {detailApplication.phone || "—"}
            </Descriptions.Item>

            <Descriptions.Item label="Địa chỉ">
              {detailApplication.address || "—"}
            </Descriptions.Item>

            <Descriptions.Item label="Lý do đăng ký">
              {detailApplication.reason || "—"}
            </Descriptions.Item>

            <Descriptions.Item label="Trạng thái">
              {getStatusTag(detailApplication.status)}
            </Descriptions.Item>

            <Descriptions.Item label="Ngày gửi">
              {formatDate(detailApplication.createdAt)}
            </Descriptions.Item>

            <Descriptions.Item label="Ngày xử lý">
              {formatDate(detailApplication.reviewedAt)}
            </Descriptions.Item>

            {detailApplication.reviewedBy && (
              <Descriptions.Item label="Người xử lý">
                {detailApplication.reviewedBy.fullName || "—"}
              </Descriptions.Item>
            )}

            {detailApplication.rejectionReason && (
              <Descriptions.Item label="Lý do từ chối">
                <Text type="danger">
                  {detailApplication.rejectionReason}
                </Text>
              </Descriptions.Item>
            )}

            {detailApplication.publisherId && (
              <Descriptions.Item label="Nhà xuất bản được tạo">
                {detailApplication.publisherId.name || "—"}
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>
    </div>
  );
};

export default PublisherApplication;
