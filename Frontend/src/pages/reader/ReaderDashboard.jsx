
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Avatar,
  Button,
  Card,
  Col,
  Row,
  Space,
  Statistic,
  Typography,
  message,
} from "antd";
import {
  BookOutlined,
  ReadOutlined,
  StarFilled,
  UserOutlined,
  CommentOutlined,
  TeamOutlined,
  FireOutlined,
} from "@ant-design/icons";

import useAuth from "../../hooks/useAuth";
import bookService from "../../services/bookService";

const { Title, Text, Paragraph } = Typography;

const ReaderDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const fetchBooks = async () => {
      try {
        setLoading(true);

        const response = await bookService.getAllBooks();

        const bookList =
          response?.data?.books ||
          response?.books ||
          response?.data ||
          [];

        if (!Array.isArray(bookList)) {
          throw new Error("Dữ liệu sách không hợp lệ");
        }

        if (mounted) {
          setBooks(bookList);
        }
      } catch (error) {
        console.error("Lỗi lấy danh sách sách:", error);

        if (mounted) {
          message.error("Không thể tải danh sách sách.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchBooks();

    return () => {
      mounted = false;
    };
  }, []);

  const quickLinks = [
    {
      title: "Khám phá sách",
      description: "Tìm kiếm và khám phá sách yêu thích",
      icon: <BookOutlined />,
      color: "#1677ff",
      path: "/books",
    },
    {
      title: "Đánh giá của tôi",
      description: "Theo dõi những đánh giá đã viết",
      icon: <StarFilled />,
      color: "#faad14",
      path: "/reader/reviews",
    },
    {
      title: "Bình luận của tôi",
      description: "Quản lý bình luận cá nhân",
      icon: <CommentOutlined />,
      color: "#13c2c2",
      path: "/reader/comments",
    },
    {
      title: "Diễn đàn",
      description: "Tham gia trao đổi cùng cộng đồng",
      icon: <TeamOutlined />,
      color: "#722ed1",
      path: "/forum",
    },
    {
      title: "Hồ sơ cá nhân",
      description: "Xem và cập nhật thông tin tài khoản",
      icon: <UserOutlined />,
      color: "#eb2f96",
      path: "/reader/profile",
    },
  ];

  return (
    <div style={{ maxWidth: 1400, margin: "0 auto" }}>
      {/* WELCOME */}
      <Card
        style={{
          marginBottom: 24,
          borderRadius: 16,
          background:
            "linear-gradient(120deg, #e6f4ff 0%, #f0f5ff 100%)",
          border: "none",
        }}
      >
        <Row align="middle" gutter={[24, 16]}>
          <Col flex="auto">
            <Text type="secondary">BOOK NEST - READER</Text>

            <Title level={2} style={{ marginTop: 8, marginBottom: 8 }}>
              Xin chào, {user?.fullName || "Độc giả"}!
            </Title>

            <Paragraph style={{ marginBottom: 16 }}>
              Chào mừng bạn đến với Book Nest. Hãy khám phá
              những cuốn sách thú vị và chia sẻ cảm nhận của mình.
            </Paragraph>

            <Button
              type="primary"
              icon={<ReadOutlined />}
              onClick={() => navigate("/books")}
            >
              Khám phá sách ngay
            </Button>
          </Col>

          <Col>
            <Avatar
              size={88}
              src={user?.avatar}
              icon={<UserOutlined />}
              style={{
                backgroundColor: "#1677ff",
                border: "4px solid white",
              }}
            />
          </Col>
        </Row>
      </Card>

      {/* QUICK LINKS */}
      <Card
        title={
          <Space>
            <FireOutlined />
            <span>Truy cập nhanh</span>
          </Space>
        }
        style={{ borderRadius: 12, marginBottom: 24 }}
      >
        <Row gutter={[16, 16]}>
          {quickLinks.map((item) => (
            <Col xs={24} sm={12} lg={8} key={item.title}>
              <Card
                hoverable
                size="small"
                style={{ height: "100%", borderRadius: 10 }}
                onClick={() => navigate(item.path)}
              >
                <Space align="start">
                  <Avatar
                    size={42}
                    icon={item.icon}
                    style={{
                      backgroundColor: item.color,
                    }}
                  />

                  <div style={{ minWidth: 0 }}>
                    <Text strong>{item.title}</Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {item.description}
                    </Text>
                  </div>
                </Space>
              </Card>
            </Col>
          ))}
        </Row>
      </Card>

      
    </div>
  );
};

export default ReaderDashboard;
