
import { useCallback, useEffect, useState } from "react";
import dayjs from "dayjs";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Col,
  Empty,
  Input,
  Pagination,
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
  ReloadOutlined,
  SearchOutlined,
  UserOutlined,
} from "@ant-design/icons";

import useAuth from "../../hooks/useAuth";
import forumTopicService from "../../services/forumTopicService";

const { Title, Text, Paragraph } = Typography;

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
  const { user, token, loading: authLoading, isAuthenticated } = useAuth();

  const isAdmin = user?.role === "admin";

  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(undefined);

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  // ========================================
  // LẤY DANH SÁCH CHỦ ĐỀ
  // CHỈ ADMIN ĐƯỢC BACKEND HỖ TRỢ
  // ========================================

  const fetchTopics = useCallback(
    async (page = 1, pageSize = pagination.pageSize, filters = {}) => {
      if (!token || !isAdmin) return;

      try {
        setLoading(true);
        setAccessDenied(false);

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

        if (status === 403) {
          setAccessDenied(true);
        } else if (status === 401) {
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
    [token, isAdmin, search, category, pagination.pageSize],
  );

  useEffect(() => {
    if (!authLoading && isAuthenticated && isAdmin) {
      fetchTopics(1, 10);
    }
  }, [authLoading, isAuthenticated, isAdmin, fetchTopics]);

  // ========================================
  // TÌM KIẾM
  // ========================================

  const handleSearch = () => {
    fetchTopics(1, pagination.pageSize);
  };

  // ========================================
  // LỌC DANH MỤC
  // ========================================

  const handleCategoryChange = (value) => {
    setCategory(value);

    fetchTopics(1, pagination.pageSize, {
      category: value,
    });
  };

  // ========================================
  // PHÂN TRANG
  // ========================================

  const handlePaginationChange = (page, pageSize) => {
    fetchTopics(page, pageSize);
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

    return (
      <Card
        key={topic._id}
        hoverable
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

            <Space size={12} wrap>
              <Text type="secondary" style={{ fontSize: 12 }}>
                <CalendarOutlined />{" "}
                {topic.createdAt
                  ? dayjs(topic.createdAt).format("DD/MM/YYYY")
                  : "—"}
              </Text>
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

  // ========================================
  // CHƯA ĐĂNG NHẬP
  // ========================================

  if (!isAuthenticated) {
    return (
      <Card style={{ margin: 24, textAlign: "center" }}>
        <Empty description="Vui lòng đăng nhập để truy cập diễn đàn." />
      </Card>
    );
  }

  // ========================================
  // GIAO DIỆN CHÍNH
  // ========================================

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

        {isAdmin && (
          <Button
            icon={<ReloadOutlined />}
            onClick={() => fetchTopics(1, pagination.pageSize)}
            loading={loading}
          >
            Làm mới
          </Button>
        )}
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

      {/* THÔNG BÁO QUYỀN TRUY CẬP */}
      {!isAdmin ? (
        <Card style={{ borderRadius: 12 }}>
          <Alert
            type="warning"
            showIcon
            message="Chưa được cấp quyền truy cập diễn đàn"
            description={
              <>
                Tài khoản của bạn hiện tại là{" "}
                <Text strong>
                  {user?.role === "reader"
                    ? "Reader"
                    : user?.role === "publisher"
                      ? "Publisher"
                      : user?.role || "thành viên"}
                </Text>
                . Backend hiện chỉ cho phép Admin xem danh sách và chi tiết
                chủ đề diễn đàn.
                <br />
                <br />
                Bạn vẫn có thể truy cập giao diện diễn đàn, nhưng cần Backend
                hỗ trợ thêm quyền truy cập để sử dụng chức năng này.
              </>
            }
          />
        </Card>
      ) : (
        <>
          {/* LỖI QUYỀN TRUY CẬP TỪ BACKEND */}
          {accessDenied && (
            <Card style={{ marginBottom: 24, borderRadius: 12 }}>
              <Alert
                type="error"
                showIcon
                message="Không có quyền truy cập"
                description="Backend từ chối quyền xem danh sách chủ đề. Vui lòng kiểm tra lại quyền tài khoản."
              />
            </Card>
          )}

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
        </>
      )}
    </div>
  );
};

export default ForumTopics;
