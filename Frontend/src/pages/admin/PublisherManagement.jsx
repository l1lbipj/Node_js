
import { useEffect, useState } from "react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
  Popconfirm,
  Tooltip,
  Tabs,
} from "antd";

import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  ShopOutlined,
  UserOutlined,
  ReloadOutlined,
  MailOutlined,
  PhoneOutlined,
  EnvironmentOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FileTextOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";

import publisherService from "../../services/publisherService";
import userService from "../../services/userService";
import useAuth from "../../hooks/useAuth";

import {
  getAllPublisherApplications,
  getPublisherApplicationById,
  approvePublisherApplication,
  rejectPublisherApplication,
  getPendingPublisherApplicationCount,
} from "../../services/publisherApplicationService";

const { Title, Text } = Typography;
const { TextArea } = Input;

const PublisherManagement = () => {
  const { token } = useAuth();

  // ========================================
  // PUBLISHER STATES
  // ========================================

  const [publishers, setPublishers] = useState([]);
  const [publisherUsers, setPublisherUsers] = useState([]);
  const [publisherUserTotal, setPublisherUserTotal] = useState(0);

  const [loading, setLoading] = useState(false);
  const [usersLoading, setUsersLoading] = useState(false);

  const [search, setSearch] = useState("");

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);

  const [editingPublisher, setEditingPublisher] = useState(null);
  const [selectedPublisher, setSelectedPublisher] = useState(null);

  const [form] = Form.useForm();

  // ========================================
  // PUBLISHER APPLICATION STATES
  // ========================================

  const [applications, setApplications] = useState([]);
  const [applicationLoading, setApplicationLoading] = useState(false);

  const [pendingApplicationCount, setPendingApplicationCount] =
    useState(0);

  const [applicationSearch, setApplicationSearch] = useState("");
  const [applicationStatus, setApplicationStatus] = useState("all");

  const [applicationPagination, setApplicationPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const [selectedApplication, setSelectedApplication] = useState(null);
  const [applicationDetailOpen, setApplicationDetailOpen] =
    useState(false);

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectingApplication, setRejectingApplication] = useState(null);

  const [rejectForm] = Form.useForm();

  // ========================================
  // HELPER FUNCTIONS
  // ========================================

  const formatDate = (date) => {
    if (!date) return "N/A";

    return new Date(date).toLocaleString("vi-VN");
  };

  const getStatusTag = (status) => {
    const statusMap = {
      pending: {
        color: "gold",
        text: "Chờ duyệt",
      },
      approved: {
        color: "success",
        text: "Đã duyệt",
      },
      rejected: {
        color: "error",
        text: "Từ chối",
      },
    };

    const item = statusMap[status] || {
      color: "default",
      text: status || "Không xác định",
    };

    return <Tag color={item.color}>{item.text}</Tag>;
  };

  const getApplicationPayload = (response) => {
    return response?.data || {};
  };

  // ========================================
  // PUBLISHER FUNCTIONS
  // ========================================

  // Lấy danh sách Publisher
  const fetchPublishers = async (
    page = pagination.current,
    pageSize = pagination.pageSize,
    searchValue = search,
  ) => {
    if (!token) return;

    try {
      setLoading(true);

      const response = await publisherService.getAllPublishers(token, {
        page,
        limit: pageSize,
        search: searchValue,
      });

      const result = response?.data;

      setPublishers(result?.publishers || []);

      setPagination({
        current: result?.pagination?.currentPage || page,
        pageSize: result?.pagination?.limit || pageSize,
        total: result?.pagination?.totalPublishers || 0,
      });
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Không thể tải danh sách nhà xuất bản",
      );
    } finally {
      setLoading(false);
    }
  };

  // Lấy danh sách tài khoản Publisher
  const fetchPublisherUsers = async () => {
    if (!token) return;

    try {
      setUsersLoading(true);

      const response = await userService.getAllUsers(token, {
        page: 1,
        limit: 100,
        role: "publisher",
      });

      const result = response?.data;

      let users = [];

      if (Array.isArray(result)) {
        users = result;
      } else if (Array.isArray(result?.users)) {
        users = result.users;
      } else if (Array.isArray(result?.data?.users)) {
        users = result.data.users;
      }

      const filteredUsers = users.filter(
        (user) => user.role === "publisher",
      );

      setPublisherUsers(filteredUsers);

      const totalUsers =
        result?.pagination?.totalUsers ??
        result?.data?.pagination?.totalUsers ??
        filteredUsers.length;

      setPublisherUserTotal(totalUsers);
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Không thể tải danh sách tài khoản Publisher",
      );

      setPublisherUsers([]);
      setPublisherUserTotal(0);
    } finally {
      setUsersLoading(false);
    }
  };

  // Tìm kiếm Publisher
  const handleSearch = (value) => {
    const searchValue = value.trim();

    setSearch(searchValue);
    fetchPublishers(1, pagination.pageSize, searchValue);
  };

  // Mở modal thêm Publisher
  const handleCreate = () => {
    setEditingPublisher(null);
    form.resetFields();
    setModalOpen(true);
  };

  // Mở modal chỉnh sửa
  const handleEdit = (publisher) => {
    setEditingPublisher(publisher);

    form.setFieldsValue({
      name: publisher.name,
      description: publisher.description,
      email: publisher.email,
      phone: publisher.phone,
      address: publisher.address,
    });

    setModalOpen(true);
  };

  // Xem chi tiết Publisher
  const handleView = (publisher) => {
    setSelectedPublisher(publisher);
    setDetailOpen(true);
  };

  // Lưu Publisher
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      if (editingPublisher) {
        await publisherService.updatePublisher(
          token,
          editingPublisher._id,
          values,
        );

        message.success("Cập nhật nhà xuất bản thành công");

        setModalOpen(false);
        form.resetFields();
        setEditingPublisher(null);

        await fetchPublishers(
          pagination.current,
          pagination.pageSize,
          search,
        );
      } else {
        await publisherService.createPublisher(token, values);

        message.success("Thêm nhà xuất bản thành công");

        setModalOpen(false);
        form.resetFields();

        await fetchPublishers(1, pagination.pageSize, search);
        await fetchPublisherUsers();
      }
    } catch (error) {
      if (error.errorFields) return;

      message.error(
        error.response?.data?.message ||
          "Không thể lưu thông tin nhà xuất bản",
      );
    }
  };

  // Xóa Publisher
  const handleDelete = async (publisherId) => {
    try {
      await publisherService.deletePublisher(token, publisherId);

      message.success("Xóa nhà xuất bản thành công");

      const currentPage =
        publishers.length === 1 && pagination.current > 1
          ? pagination.current - 1
          : pagination.current;

      await fetchPublishers(
        currentPage,
        pagination.pageSize,
        search,
      );

      await fetchPublisherUsers();
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Không thể xóa nhà xuất bản",
      );
    }
  };

  // Đóng modal Publisher
  const handleModalClose = () => {
    setModalOpen(false);
    setEditingPublisher(null);
    form.resetFields();
  };

  // Phân trang Publisher
  const handleTableChange = (tablePagination) => {
    fetchPublishers(
      tablePagination.current,
      tablePagination.pageSize,
      search,
    );
  };

  // ========================================
  // PUBLISHER APPLICATION FUNCTIONS
  // ========================================

  // Lấy danh sách đơn đăng ký
  const fetchApplications = async (
    page = applicationPagination.current,
    pageSize = applicationPagination.pageSize,
    searchValue = applicationSearch,
    statusValue = applicationStatus,
  ) => {
    if (!token) return;

    try {
      setApplicationLoading(true);

      const params = {
        page,
        limit: pageSize,
        search: searchValue,
      };

      if (statusValue !== "all") {
        params.status = statusValue;
      }

      const response = await getAllPublisherApplications(params);
      const result = getApplicationPayload(response);

      const applicationList =
        result?.applications ||
        result?.data?.applications ||
        [];

      const paginationData =
        result?.pagination ||
        result?.data?.pagination ||
        {};

      setApplications(applicationList);

      setApplicationPagination({
        current: paginationData.currentPage || page,
        pageSize: paginationData.limit || pageSize,
        total: paginationData.totalApplications || 0,
      });
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Không thể tải danh sách đơn đăng ký",
      );
    } finally {
      setApplicationLoading(false);
    }
  };

  // Lấy số đơn đang chờ duyệt
  const fetchPendingApplicationCount = async () => {
    if (!token) return;

    try {
      const response = await getPendingPublisherApplicationCount();
      const result = getApplicationPayload(response);

      setPendingApplicationCount(
        result?.count ?? result?.data?.count ?? 0,
      );
    } catch (error) {
      console.error(
        "Không thể lấy số lượng đơn đăng ký:",
        error,
      );
    }
  };

  // Tìm kiếm đơn đăng ký
  const handleApplicationSearch = (value) => {
    const searchValue = value.trim();

    setApplicationSearch(searchValue);

    fetchApplications(
      1,
      applicationPagination.pageSize,
      searchValue,
      applicationStatus,
    );
  };

  // Lọc trạng thái đơn đăng ký
  const handleApplicationStatusChange = (value) => {
    setApplicationStatus(value);

    fetchApplications(
      1,
      applicationPagination.pageSize,
      applicationSearch,
      value,
    );
  };

  // Xem chi tiết đơn đăng ký
  const handleViewApplication = async (application) => {
    try {
      setSelectedApplication(application);
      setApplicationDetailOpen(true);

      const response = await getPublisherApplicationById(
        application._id,
      );

      const result = getApplicationPayload(response);

      const detail =
        result?.application ||
        result?.data?.application ||
        result?.data ||
        result;

      setSelectedApplication(detail);
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Không thể tải chi tiết đơn đăng ký",
      );
    }
  };

  // Phê duyệt đơn đăng ký
  const handleApproveApplication = async (applicationId) => {
    try {
      await approvePublisherApplication(applicationId);

      message.success(
        "Đã phê duyệt đơn đăng ký Publisher thành công",
      );

      setApplicationDetailOpen(false);
      setSelectedApplication(null);

      await Promise.all([
        fetchApplications(
          applicationPagination.current,
          applicationPagination.pageSize,
          applicationSearch,
          applicationStatus,
        ),
        fetchPendingApplicationCount(),
        fetchPublishers(1, pagination.pageSize, search),
        fetchPublisherUsers(),
      ]);
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Không thể phê duyệt đơn đăng ký",
      );
    }
  };

  // Mở modal từ chối
  const handleOpenReject = (application) => {
    setRejectingApplication(application);
    rejectForm.resetFields();
    setRejectModalOpen(true);
  };

  // Từ chối đơn đăng ký
  const handleRejectApplication = async () => {
    try {
      const values = await rejectForm.validateFields();

      await rejectPublisherApplication(
        rejectingApplication._id,
        values.rejectionReason.trim(),
      );

      message.success("Đã từ chối đơn đăng ký");

      setRejectModalOpen(false);
      setRejectingApplication(null);
      setApplicationDetailOpen(false);
      setSelectedApplication(null);

      rejectForm.resetFields();

      await Promise.all([
        fetchApplications(
          applicationPagination.current,
          applicationPagination.pageSize,
          applicationSearch,
          applicationStatus,
        ),
        fetchPendingApplicationCount(),
      ]);
    } catch (error) {
      if (error.errorFields) return;

      message.error(
        error.response?.data?.message ||
          "Không thể từ chối đơn đăng ký",
      );
    }
  };

  // Phân trang đơn đăng ký
  const handleApplicationTableChange = (tablePagination) => {
    fetchApplications(
      tablePagination.current,
      tablePagination.pageSize,
      applicationSearch,
      applicationStatus,
    );
  };

  // ========================================
  // INITIALIZATION
  // ========================================

  useEffect(() => {
    if (!token) return undefined;

    const timer = window.setTimeout(() => {
      fetchPublishers(1, 10, "");
      fetchPublisherUsers();

      fetchApplications(1, 10, "", "all");
      fetchPendingApplicationCount();
    }, 0);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Làm mới toàn bộ dữ liệu
  const handleRefresh = () => {
    fetchPublishers(pagination.current, pagination.pageSize, search);
    fetchPublisherUsers();

    fetchApplications(
      applicationPagination.current,
      applicationPagination.pageSize,
      applicationSearch,
      applicationStatus,
    );

    fetchPendingApplicationCount();
  };

  // ========================================
  // PUBLISHER TABLE
  // ========================================

  const linkedUserIds = publishers.map((publisher) => {
    const userId = publisher.userId?._id || publisher.userId;
    return userId ? String(userId) : null;
  });

  const availableUsers = publisherUsers.filter(
    (user) => !linkedUserIds.includes(String(user._id)),
  );

  const publisherColumns = [
    {
      title: "Nhà xuất bản",
      key: "publisher",
      render: (_, record) => (
        <Space>
          <Avatar
            icon={<ShopOutlined />}
            style={{ backgroundColor: "#1677ff" }}
          />

          <div>
            <Text strong>{record.name}</Text>
            <br />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.description || "Không có mô tả"}
            </Text>
          </div>
        </Space>
      ),
    },
    {
      title: "Email",
      dataIndex: "email",
      key: "email",
      render: (email) => (
        <Space>
          <MailOutlined />
          {email}
        </Space>
      ),
    },
    {
      title: "Số điện thoại",
      dataIndex: "phone",
      key: "phone",
      render: (phone) => (
        <Space>
          <PhoneOutlined />
          {phone}
        </Space>
      ),
    },
    {
      title: "Tài khoản liên kết",
      key: "user",
      render: (_, record) => {
        const user = record.userId;

        return user && typeof user === "object" ? (
          <Space>
            <Avatar icon={<UserOutlined />} size="small" />

            <div>
              <Text>{user.fullName || "Chưa có tên"}</Text>
              <br />
              <Tag color="blue">{user.role || "N/A"}</Tag>
            </div>
          </Space>
        ) : (
          <Tag color="red">Không có tài khoản</Tag>
        );
      },
    },
    {
      title: "Địa chỉ",
      dataIndex: "address",
      key: "address",
      ellipsis: true,
      render: (address) => (
        <Tooltip title={address}>
          <Space>
            <EnvironmentOutlined />
            {address}
          </Space>
        </Tooltip>
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      align: "center",
      render: (_, record) => (
        <Space>
          <Tooltip title="Xem chi tiết">
            <Button
              icon={<EyeOutlined />}
              onClick={() => handleView(record)}
            />
          </Tooltip>

          <Tooltip title="Chỉnh sửa">
            <Button
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>

          <Popconfirm
            title="Xóa nhà xuất bản"
            description={`Bạn có chắc muốn xóa "${record.name}"?`}
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record._id)}
          >
            <Tooltip title="Xóa">
              <Button danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // ========================================
  // APPLICATION TABLE
  // ========================================

  const applicationColumns = [
    {
      title: "Người đăng ký",
      key: "applicant",
      render: (_, record) => (
        <Space>
          <Avatar icon={<UserOutlined />} />

          <div>
            <Text strong>
              {record.fullName || record.userId?.fullName || "N/A"}
            </Text>
            <br />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.email || record.userId?.email || "N/A"}
            </Text>
          </div>
        </Space>
      ),
    },
    {
      title: "Nhà xuất bản đăng ký",
      dataIndex: "publisherName",
      key: "publisherName",
      render: (name) => <Text strong>{name || "N/A"}</Text>,
    },
    {
      title: "Số điện thoại",
      dataIndex: "phone",
      key: "phone",
    },
    {
      title: "Ngày gửi",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (date) => formatDate(date),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      render: (status) => getStatusTag(status),
    },
    {
      title: "Thao tác",
      key: "actions",
      align: "center",
      render: (_, record) => (
        <Space>
          <Tooltip title="Xem chi tiết">
            <Button
              icon={<EyeOutlined />}
              onClick={() => handleViewApplication(record)}
            />
          </Tooltip>

          {record.status === "pending" && (
            <>
              <Popconfirm
                title="Phê duyệt đơn đăng ký"
                description={`Bạn có chắc muốn duyệt đơn của "${record.fullName}"?`}
                okText="Phê duyệt"
                cancelText="Hủy"
                onConfirm={() =>
                  handleApproveApplication(record._id)
                }
              >
                <Tooltip title="Phê duyệt">
                  <Button
                    type="primary"
                    icon={<CheckCircleOutlined />}
                  />
                </Tooltip>
              </Popconfirm>

              <Tooltip title="Từ chối">
                <Button
                  danger
                  icon={<CloseCircleOutlined />}
                  onClick={() => handleOpenReject(record)}
                />
              </Tooltip>
            </>
          )}
        </Space>
      ),
    },
  ];

  // ========================================
  // TAB CONTENT
  // ========================================

  const publisherTab = (
    <>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12}>
          <Card>
            <Statistic
              title="Tổng nhà xuất bản"
              value={pagination.total}
              prefix={<ShopOutlined />}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12}>
          <Card>
            <Statistic
              title="Tài khoản Publisher"
              value={publisherUserTotal}
              prefix={<UserOutlined />}
            />
          </Card>
        </Col>
      </Row>

      <Card style={{ marginBottom: 16 }}>
        <Input
          value={search}
          placeholder="Tìm tên, email, số điện thoại hoặc địa chỉ..."
          prefix={<SearchOutlined />}
          allowClear
          onChange={(event) => {
            const value = event.target.value;
            setSearch(value);

            if (!value) {
              fetchPublishers(1, pagination.pageSize, "");
            }
          }}
          onPressEnter={(event) => handleSearch(event.target.value)}
        />
      </Card>

      <Card>
        <Table
          rowKey="_id"
          columns={publisherColumns}
          dataSource={publishers}
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50"],
            showTotal: (total) => `Tổng ${total} nhà xuất bản`,
          }}
          onChange={handleTableChange}
          scroll={{ x: 1000 }}
        />
      </Card>
    </>
  );

  const applicationTab = (
    <>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Đơn chờ duyệt"
              value={pendingApplicationCount}
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: "#d48806" }}
            />
          </Card>
        </Col>

        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Tổng đơn đang hiển thị"
              value={applicationPagination.total}
              prefix={<FileTextOutlined />}
            />
          </Card>
        </Col>

        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Tổng nhà xuất bản hiện có"
              value={pagination.total}
              prefix={<ShopOutlined />}
            />
          </Card>
        </Col>
      </Row>

      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[12, 12]}>
          <Col xs={24} md={16}>
            <Input
              value={applicationSearch}
              placeholder="Tìm tên người đăng ký, email hoặc tên nhà xuất bản..."
              prefix={<SearchOutlined />}
              allowClear
              onChange={(event) => {
                const value = event.target.value;
                setApplicationSearch(value);

                if (!value) {
                  fetchApplications(
                    1,
                    applicationPagination.pageSize,
                    "",
                    applicationStatus,
                  );
                }
              }}
              onPressEnter={(event) =>
                handleApplicationSearch(event.target.value)
              }
            />
          </Col>

          <Col xs={24} md={8}>
            <Select
              value={applicationStatus}
              style={{ width: "100%" }}
              onChange={handleApplicationStatusChange}
              options={[
                { value: "all", label: "Tất cả trạng thái" },
                { value: "pending", label: "Chờ duyệt" },
                { value: "approved", label: "Đã duyệt" },
                { value: "rejected", label: "Từ chối" },
              ]}
            />
          </Col>
        </Row>
      </Card>

      <Card>
        <Table
          rowKey="_id"
          columns={applicationColumns}
          dataSource={applications}
          loading={applicationLoading}
          pagination={{
            current: applicationPagination.current,
            pageSize: applicationPagination.pageSize,
            total: applicationPagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50"],
            showTotal: (total) => `Tổng ${total} đơn đăng ký`,
          }}
          onChange={handleApplicationTableChange}
          scroll={{ x: 1000 }}
        />
      </Card>
    </>
  );

  // ========================================
  // MAIN RENDER
  // ========================================

  return (
    <div>
      {/* HEADER */}
      <Row
        justify="space-between"
        align="middle"
        style={{ marginBottom: 24 }}
        gutter={[16, 16]}
      >
        <Col>
          <Title level={3} style={{ margin: 0 }}>
            Quản lý nhà xuất bản
          </Title>

          <Text type="secondary">
            Quản lý thông tin nhà xuất bản và hồ sơ đăng ký Publisher
          </Text>
        </Col>

        <Col>
          <Space wrap>
            <Button
              icon={<ReloadOutlined />}
              loading={
                loading ||
                usersLoading ||
                applicationLoading
              }
              onClick={handleRefresh}
            >
              Làm mới
            </Button>

            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleCreate}
            >
              Thêm nhà xuất bản
            </Button>
          </Space>
        </Col>
      </Row>

      {/* MAIN TABS */}
      <Card>
        <Tabs
          defaultActiveKey="publishers"
          items={[
            {
              key: "publishers",
              label: (
                <Space>
                  <ShopOutlined />
                  Nhà xuất bản
                </Space>
              ),
              children: publisherTab,
            },
            {
              key: "applications",
              label: (
                <Space>
                  <FileTextOutlined />
                  Đơn đăng ký
                  <Badge
                    count={pendingApplicationCount}
                    overflowCount={99}
                    size="small"
                  />
                </Space>
              ),
              children: applicationTab,
            },
          ]}
        />
      </Card>

      {/* CREATE / EDIT PUBLISHER MODAL */}
      <Modal
        title={
          editingPublisher
            ? "Chỉnh sửa nhà xuất bản"
            : "Thêm nhà xuất bản"
        }
        open={modalOpen}
        onCancel={handleModalClose}
        onOk={handleSubmit}
        okText={editingPublisher ? "Cập nhật" : "Thêm"}
        cancelText="Hủy"
        confirmLoading={loading}
        destroyOnHidden
        width={700}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 24 }}>
          {!editingPublisher && (
            <Form.Item
              name="userId"
              label="Tài khoản Publisher"
              rules={[
                {
                  required: true,
                  message: "Vui lòng chọn tài khoản Publisher",
                },
              ]}
            >
              <Select
                placeholder="Chọn tài khoản Publisher"
                loading={usersLoading}
                showSearch
                optionFilterProp="label"
                notFoundContent={
                  usersLoading
                    ? "Đang tải tài khoản..."
                    : "Không có tài khoản Publisher khả dụng"
                }
                options={availableUsers.map((user) => ({
                  value: user._id,
                  label: `${user.fullName} - ${user.email}`,
                }))}
              />
            </Form.Item>
          )}

          <Form.Item
            name="name"
            label="Tên nhà xuất bản"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập tên nhà xuất bản",
              },
            ]}
          >
            <Input placeholder="Nhập tên nhà xuất bản" />
          </Form.Item>

          <Form.Item
            name="description"
            label="Mô tả"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập mô tả",
              },
            ]}
          >
            <TextArea rows={4} placeholder="Nhập mô tả nhà xuất bản" />
          </Form.Item>

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="email"
                label="Email"
                rules={[
                  {
                    required: true,
                    message: "Vui lòng nhập email",
                  },
                  {
                    type: "email",
                    message: "Email không hợp lệ",
                  },
                ]}
              >
                <Input placeholder="example@email.com" />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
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
                    message: "Số điện thoại phải có 10 hoặc 11 chữ số",
                  },
                ]}
              >
                <Input placeholder="Nhập số điện thoại" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="address"
            label="Địa chỉ"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập địa chỉ",
              },
            ]}
          >
            <Input placeholder="Nhập địa chỉ nhà xuất bản" />
          </Form.Item>
        </Form>
      </Modal>

      {/* PUBLISHER DETAIL MODAL */}
      <Modal
        title="Chi tiết nhà xuất bản"
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        footer={[
          <Button key="close" onClick={() => setDetailOpen(false)}>
            Đóng
          </Button>,
        ]}
        width={700}
      >
        {selectedPublisher && (
          <Descriptions bordered column={1} style={{ marginTop: 16 }}>
            <Descriptions.Item label="Tên nhà xuất bản">
              {selectedPublisher.name}
            </Descriptions.Item>

            <Descriptions.Item label="Mô tả">
              {selectedPublisher.description}
            </Descriptions.Item>

            <Descriptions.Item label="Email">
              {selectedPublisher.email}
            </Descriptions.Item>

            <Descriptions.Item label="Số điện thoại">
              {selectedPublisher.phone}
            </Descriptions.Item>

            <Descriptions.Item label="Địa chỉ">
              {selectedPublisher.address}
            </Descriptions.Item>

            <Descriptions.Item label="Tài khoản liên kết">
              {selectedPublisher.userId?.fullName || "N/A"}
            </Descriptions.Item>

            <Descriptions.Item label="Email tài khoản">
              {selectedPublisher.userId?.email || "N/A"}
            </Descriptions.Item>

            <Descriptions.Item label="Role">
              <Tag color="blue">
                {selectedPublisher.userId?.role || "N/A"}
              </Tag>
            </Descriptions.Item>

            <Descriptions.Item label="Ngày tạo">
              {formatDate(selectedPublisher.createdAt)}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Modal>

      {/* APPLICATION DETAIL MODAL */}
      <Modal
        title="Chi tiết đơn đăng ký Publisher"
        open={applicationDetailOpen}
        onCancel={() => {
          setApplicationDetailOpen(false);
          setSelectedApplication(null);
        }}
        footer={[
          <Button
            key="close"
            onClick={() => {
              setApplicationDetailOpen(false);
              setSelectedApplication(null);
            }}
          >
            Đóng
          </Button>,

          ...(selectedApplication?.status === "pending"
            ? [
                <Button
                  key="reject"
                  danger
                  icon={<CloseCircleOutlined />}
                  onClick={() =>
                    handleOpenReject(selectedApplication)
                  }
                >
                  Từ chối
                </Button>,

                <Popconfirm
                  key="approve"
                  title="Phê duyệt đơn đăng ký"
                  description="Bạn có chắc muốn phê duyệt hồ sơ này?"
                  okText="Phê duyệt"
                  cancelText="Hủy"
                  onConfirm={() =>
                    handleApproveApplication(selectedApplication._id)
                  }
                >
                  <Button
                    type="primary"
                    icon={<CheckCircleOutlined />}
                  >
                    Phê duyệt
                  </Button>
                </Popconfirm>,
              ]
            : []),
        ]}
        width={750}
      >
        {selectedApplication && (
          <>
            <Descriptions
              bordered
              column={1}
              style={{ marginTop: 16 }}
            >
              <Descriptions.Item label="Trạng thái">
                {getStatusTag(selectedApplication.status)}
              </Descriptions.Item>

              <Descriptions.Item label="Họ và tên">
                {selectedApplication.fullName ||
                  selectedApplication.userId?.fullName ||
                  "N/A"}
              </Descriptions.Item>

              <Descriptions.Item label="Email">
                {selectedApplication.email ||
                  selectedApplication.userId?.email ||
                  "N/A"}
              </Descriptions.Item>

              <Descriptions.Item label="Số điện thoại">
                {selectedApplication.phone || "N/A"}
              </Descriptions.Item>

              <Descriptions.Item label="Tên nhà xuất bản đăng ký">
                {selectedApplication.publisherName || "N/A"}
              </Descriptions.Item>

              <Descriptions.Item label="Địa chỉ">
                {selectedApplication.address || "N/A"}
              </Descriptions.Item>

              <Descriptions.Item label="Lý do đăng ký">
                {selectedApplication.reason || "N/A"}
              </Descriptions.Item>

              <Descriptions.Item label="Ngày gửi đơn">
                {formatDate(selectedApplication.createdAt)}
              </Descriptions.Item>

              {selectedApplication.status === "rejected" && (
                <Descriptions.Item label="Lý do từ chối">
                  {selectedApplication.rejectionReason || "N/A"}
                </Descriptions.Item>
              )}

              {selectedApplication.reviewedAt && (
                <Descriptions.Item label="Ngày xử lý">
                  {formatDate(selectedApplication.reviewedAt)}
                </Descriptions.Item>
              )}

              {selectedApplication.reviewedBy && (
                <Descriptions.Item label="Người xử lý">
                  {selectedApplication.reviewedBy.fullName ||
                    selectedApplication.reviewedBy.email ||
                    "N/A"}
                </Descriptions.Item>
              )}
            </Descriptions>
          </>
        )}
      </Modal>

      {/* REJECT APPLICATION MODAL */}
      <Modal
        title="Từ chối đơn đăng ký Publisher"
        open={rejectModalOpen}
        onCancel={() => {
          setRejectModalOpen(false);
          setRejectingApplication(null);
          rejectForm.resetFields();
        }}
        onOk={handleRejectApplication}
        okText="Xác nhận từ chối"
        cancelText="Hủy"
        okButtonProps={{ danger: true }}
        destroyOnHidden
      >
        <Text type="secondary">
          Vui lòng nhập lý do từ chối để người đăng ký biết và điều chỉnh hồ sơ.
        </Text>

        {rejectingApplication && (
          <div style={{ marginTop: 12, marginBottom: 12 }}>
            <Text strong>
              Người đăng ký: {rejectingApplication.fullName}
            </Text>
            <br />
            <Text>
              Nhà xuất bản: {rejectingApplication.publisherName}
            </Text>
          </div>
        )}

        <Form
          form={rejectForm}
          layout="vertical"
          style={{ marginTop: 16 }}
        >
          <Form.Item
            name="rejectionReason"
            label="Lý do từ chối"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập lý do từ chối",
              },
              {
                max: 1000,
                message: "Lý do không được vượt quá 1000 ký tự",
              },
            ]}
          >
            <TextArea
              rows={5}
              maxLength={1000}
              showCount
              placeholder="Nhập lý do từ chối đơn đăng ký..."
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default PublisherManagement;
