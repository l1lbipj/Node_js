import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import {
  Avatar,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  Modal,
  Pagination,
  Popconfirm,
  Row,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from "antd";

import {
  BookOutlined,
  CalendarOutlined,
  CommentOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  UserOutlined,
} from "@ant-design/icons";

import useAuth from "../../hooks/useAuth";
import forumTopicService from "../../services/forumTopicService";

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const CATEGORY_OPTIONS = [
  { label: "Thảo luận", value: "Discussion" },
  { label: "Đề xuất sách", value: "Recommendation" },
  { label: "Câu hỏi", value: "Question" },
  { label: "Khác", value: "Other" },
];

const CATEGORY_CONFIG = {
  Discussion: {
    label: "Thảo luận",
    color: "blue",
  },
  Recommendation: {
    label: "Đề xuất sách",
    color: "green",
  },
  Question: {
    label: "Câu hỏi",
    color: "orange",
  },
  Other: {
    label: "Khác",
    color: "default",
  },
};

const ForumTopics = () => {
  const navigate = useNavigate();
  const { user, token, loading: authLoading, isAuthenticated } = useAuth();

  const currentUserId = user?.id || user?._id;
  const isAdmin = user?.role === "admin";

  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(undefined);

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  // ========================================
  // LẤY DANH SÁCH CHỦ ĐỀ
  // ========================================

  const fetchTopics = useCallback(
    async (page = 1, pageSize = pagination.pageSize, filters = {}) => {
      if (!token) return;

      try {
        setLoading(true);

        const selectedSearch = Object.prototype.hasOwnProperty.call(
          filters,
          "search",
        )
          ? filters.search
          : search;

        const selectedCategory = Object.prototype.hasOwnProperty.call(
          filters,
          "category",
        )
          ? filters.category
          : category;

        const params = {
          page,
          limit: pageSize,
        };

        if (selectedSearch?.trim()) {
          params.search = selectedSearch.trim();
        }

        if (selectedCategory) {
          params.category = selectedCategory;
        }

        const response = await forumTopicService.getAllForumTopics(
          token,
          params,
        );

        const data = response.data;

        setTopics(data?.forumTopics || []);

        setPagination({
          current: data?.pagination?.currentPage || page,
          pageSize: data?.pagination?.limit || pageSize,
          total: data?.pagination?.totalForumTopics || 0,
        });
      } catch (error) {
        const status = error.response?.status;

        setTopics([]);

        if (status === 401) {
          message.error(
            "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
          );
        } else {
          message.error(
            error.response?.data?.message ||
              "Không thể tải danh sách chủ đề diễn đàn.",
          );
        }

        setPagination((prev) => ({
          ...prev,
          current: page,
          total: 0,
        }));
      } finally {
        setLoading(false);
      }
    },
    [token, search, category, pagination.pageSize],
  );

  useEffect(() => {
    if (authLoading || !isAuthenticated) return undefined;

    const timer = window.setTimeout(() => {
      fetchTopics(1, 10);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [authLoading, isAuthenticated, fetchTopics]);

  // ========================================
  // TÌM KIẾM & LỌC
  // ========================================

  const handleSearch = () => {
    fetchTopics(1, pagination.pageSize);
  };

  const handleCategoryChange = (value) => {
    setCategory(value);

    fetchTopics(1, pagination.pageSize, {
      category: value,
    });
  };

  const handlePaginationChange = (page, pageSize) => {
    fetchTopics(page, pageSize);
  };

  // ========================================
  // TẠO / SỬA / XÓA CHỦ ĐỀ
  // ========================================

  const openCreateModal = () => {
    setEditingTopic(null);
    form.resetFields();
    form.setFieldsValue({ category: "Discussion" });
    setModalOpen(true);
  };

  const openEditModal = (topic) => {
    setEditingTopic(topic);
    form.setFieldsValue({
      title: topic.title,
      category: topic.category,
      content: topic.content,
    });
    setModalOpen(true);
  };

  const handleSaveTopic = async (values) => {
    try {
      setSaving(true);

      const payload = {
        title: values.title.trim(),
        category: values.category,
        content: values.content.trim(),
      };

      if (editingTopic) {
        await forumTopicService.updateForumTopic(
          token,
          editingTopic._id,
          payload,
        );
        message.success("Cập nhật chủ đề thành công.");
      } else {
        await forumTopicService.createForumTopic(token, payload);
        message.success("Đăng chủ đề mới thành công.");
      }

      setModalOpen(false);
      setEditingTopic(null);
      form.resetFields();

      await fetchTopics(1, pagination.pageSize);
    } catch (error) {
      message.error(
        error.response?.data?.message || "Không thể lưu chủ đề.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTopic = async (topicId) => {
    try {
      await forumTopicService.deleteForumTopic(token, topicId);
      message.success("Đã xóa chủ đề và các bình luận liên quan.");

      const nextPage =
        topics.length === 1 && pagination.current > 1
          ? pagination.current - 1
          : pagination.current;

      await fetchTopics(nextPage, pagination.pageSize);
    } catch (error) {
      message.error(
        error.response?.data?.message || "Không thể xóa chủ đề.",
      );
    }
  };

  // ========================================
  // HIỂN THỊ DANH MỤC
  // ========================================

  const renderCategory = (value) => {
    const config = CATEGORY_CONFIG[value];

    if (!config) {
      return <Tag>{value || "Chưa phân loại"}</Tag>;
    }

    return <Tag color={config.color}>{config.label}</Tag>;
  };

  // ========================================
  // HIỂN THỊ CHỦ ĐỀ
  // ========================================

  const renderTopicCard = (topic) => {
    const author = topic.userId;
    const authorId =
      typeof author === "object" ? author?._id || author?.id : author;
    const isOwner =
      Boolean(currentUserId) && String(authorId) === String(currentUserId);
    const canDelete = isOwner || isAdmin;

    return (
      <Card
        key={topic._id}
        hoverable
        onClick={() => navigate(`/forum/${topic._id}`)}
        style={{
          height: "100%",
          borderRadius: 12,
        }}
        styles={{
          body: {
            padding: 20,
          },
        }}
      >
        <Space direction="vertical" size={14} style={{ width: "100%" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 12,
            }}
          >
            <Title
              level={4}
              style={{
                margin: 0,
                flex: 1,
                overflowWrap: "anywhere",
              }}
            >
              {topic.title}
            </Title>

            {renderCategory(topic.category)}
          </div>

          <Paragraph
            type="secondary"
            ellipsis={{
              rows: 3,
              expandable: false,
            }}
            style={{
              marginBottom: 0,
              minHeight: 66,
              whiteSpace: "pre-wrap",
            }}
          >
            {topic.content}
          </Paragraph>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              paddingTop: 12,
              borderTop: "1px solid #f0f0f0",
            }}
          >
            <Space size={8}>
              <Avatar
                src={author?.avatar}
                icon={<UserOutlined />}
                size="small"
              >
                {author?.fullName?.charAt(0)?.toUpperCase()}
              </Avatar>

              <div>
                <Text strong style={{ fontSize: 13 }}>
                  {author?.fullName || "Người dùng"}
                </Text>
                <br />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {author?.role || "Thành viên"}
                </Text>
              </div>
            </Space>

            <Space size={8} wrap onClick={(e) => e.stopPropagation()}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                <CalendarOutlined />{" "}
                {topic.createdAt
                  ? dayjs(topic.createdAt).format("DD/MM/YYYY")
                  : "—"}
              </Text>

              {isOwner && (
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => openEditModal(topic)}
                >
                  Sửa
                </Button>
              )}

              {canDelete && (
                <Popconfirm
                  title="Xóa chủ đề này?"
                  description="Toàn bộ bình luận trong chủ đề sẽ bị xóa."
                  okText="Xóa"
                  cancelText="Hủy"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => handleDeleteTopic(topic._id)}
                >
                  <Button size="small" danger icon={<DeleteOutlined />}>
                    Xóa
                  </Button>
                </Popconfirm>
              )}
            </Space>
          </div>
        </Space>
      </Card>
    );
  };

  // ========================================
  // ĐANG KIỂM TRA ĐĂNG NHẬP
  // ========================================

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: 300,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Spin size="large" tip="Đang kiểm tra đăng nhập..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Card style={{ margin: 24, textAlign: "center" }}>
        <Empty description="Vui lòng đăng nhập để truy cập diễn đàn." />
      </Card>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      {/* HEADER */}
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
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            <BookOutlined /> Diễn đàn Book Nest
          </Title>

          <Text type="secondary">
            Nơi chia sẻ kiến thức, thảo luận và kết nối những người yêu sách.
          </Text>
        </div>

        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => fetchTopics(1, pagination.pageSize)}
            loading={loading}
          >
            Làm mới
          </Button>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreateModal}
          >
            Tạo chủ đề mới
          </Button>
        </Space>
      </div>

      {/* GIỚI THIỆU */}
      <Card
        style={{
          marginBottom: 24,
          borderRadius: 12,
          background: "linear-gradient(120deg, #e6f4ff 0%, #f0f5ff 100%)",
        }}
      >
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} md={16}>
            <Title level={3} style={{ marginTop: 0 }}>
              Chào mừng đến với cộng đồng Book Nest!
            </Title>

            <Text>
              Hãy cùng nhau chia sẻ những cuốn sách yêu thích, đặt câu hỏi
              và trao đổi những góc nhìn thú vị về thế giới sách.
            </Text>
          </Col>

          <Col xs={24} md={8} style={{ textAlign: "center" }}>
            <BookOutlined
              style={{
                fontSize: 64,
                color: "#1677ff",
              }}
            />
          </Col>
        </Row>
      </Card>

      {/* TÌM KIẾM VÀ LỌC */}
      <Card style={{ marginBottom: 24, borderRadius: 12 }}>
        <Space
          wrap
          style={{
            width: "100%",
          }}
        >
          <Input
            placeholder="Tìm kiếm tiêu đề hoặc nội dung..."
            prefix={<SearchOutlined />}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onPressEnter={handleSearch}
            allowClear
            style={{
              width: 320,
              maxWidth: "100%",
            }}
          />

          <Select
            placeholder="Tất cả danh mục"
            allowClear
            value={category}
            onChange={handleCategoryChange}
            options={CATEGORY_OPTIONS}
            style={{ width: 200 }}
          />

          <Button
            type="primary"
            icon={<SearchOutlined />}
            onClick={handleSearch}
          >
            Tìm kiếm
          </Button>
        </Space>
      </Card>

      {/* DANH SÁCH CHỦ ĐỀ */}
      <div style={{ marginBottom: 20 }}>
        <Title level={3}>
          <CommentOutlined /> Chủ đề diễn đàn
        </Title>

        <Text type="secondary">
          {pagination.total} chủ đề được tìm thấy
        </Text>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: 60 }}>
          <Spin size="large" tip="Đang tải chủ đề..." />
        </div>
      ) : topics.length > 0 ? (
        <>
          <Row gutter={[16, 16]}>
            {topics.map((topic) => (
              <Col xs={24} md={12} xl={12} key={topic._id}>
                {renderTopicCard(topic)}
              </Col>
            ))}
          </Row>

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              marginTop: 32,
            }}
          >
            <Pagination
              current={pagination.current}
              pageSize={pagination.pageSize}
              total={pagination.total}
              showSizeChanger
              pageSizeOptions={["10", "20", "50", "100"]}
              showTotal={(total) => `Tổng ${total} chủ đề`}
              onChange={handlePaginationChange}
            />
          </div>
        </>
      ) : (
        <Card style={{ borderRadius: 12 }}>
          <Empty description="Chưa có chủ đề diễn đàn nào" />
        </Card>
      )}

      {/* MODAL TẠO / CHỈNH SỬA CHỦ ĐỀ */}
      <Modal
        title={editingTopic ? "Chỉnh sửa chủ đề" : "Tạo chủ đề mới"}
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false);
          setEditingTopic(null);
          form.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={handleSaveTopic}>
          <Form.Item
            name="title"
            label="Tiêu đề"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập tiêu đề",
              },
              {
                max: 200,
                message: "Tiêu đề tối đa 200 ký tự",
              },
            ]}
          >
            <Input placeholder="Nhập tiêu đề chủ đề" maxLength={200} />
          </Form.Item>

          <Form.Item
            name="category"
            label="Danh mục"
            rules={[
              {
                required: true,
                message: "Vui lòng chọn danh mục",
              },
            ]}
          >
            <Select options={CATEGORY_OPTIONS} />
          </Form.Item>

          <Form.Item
            name="content"
            label="Nội dung"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập nội dung",
              },
              {
                max: 5000,
                message: "Nội dung tối đa 5000 ký tự",
              },
            ]}
          >
            <TextArea
              rows={5}
              maxLength={5000}
              showCount
              placeholder="Chia sẻ suy nghĩ của bạn..."
            />
          </Form.Item>

          <Space style={{ width: "100%", justifyContent: "flex-end" }}>
            <Button
              onClick={() => {
                setModalOpen(false);
                setEditingTopic(null);
                form.resetFields();
              }}
            >
              Hủy
            </Button>
            <Button type="primary" htmlType="submit" loading={saving}>
              {editingTopic ? "Lưu thay đổi" : "Đăng chủ đề"}
            </Button>
          </Space>
        </Form>
      </Modal>
    </div>
  );
};

export default ForumTopics;
