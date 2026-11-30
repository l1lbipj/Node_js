
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Rate,
  Row,
  Skeleton,
  Space,
  Statistic,
  Tag,
  Typography,
  message,
} from "antd";

import {
  BookOutlined,
  DeleteOutlined,
  EditOutlined,
  ReloadOutlined,
  StarFilled,
} from "@ant-design/icons";

import dayjs from "dayjs";

import useAuth from "../../hooks/useAuth";
import bookService from "../../services/bookService";
import reviewService from "../../services/reviewService";

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

// Đọc dữ liệu theo cấu trúc Axios + successResponse của Backend
const getPayload = (response) => {
  return response?.data?.data ?? response?.data ?? response;
};

// Lấy mảng dữ liệu an toàn
const getArray = (response, key) => {
  const payload = getPayload(response);

  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.[key])) {
    return payload[key];
  }

  // Hỗ trợ trường hợp dữ liệu được lồng thêm một cấp
  if (Array.isArray(payload?.data?.[key])) {
    return payload.data[key];
  }

  return [];
};

const ReaderReviews = () => {
  const { user, token } = useAuth();

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingReview, setEditingReview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadWarning, setLoadWarning] = useState("");

  const [form] = Form.useForm();

  // ========================================
  // LẤY DANH SÁCH ĐÁNH GIÁ CỦA READER
  // ========================================

  const fetchMyReviews = useCallback(async () => {
    const currentUserId = user?._id || user?.id;

    if (!token || !currentUserId) {
      setReviews([]);
      return;
    }

    setLoading(true);
    setLoadWarning("");

    try {
      // 1. Lấy danh sách sách
      const booksResponse = await bookService.getAllBooks();
      const books = getArray(booksResponse, "books");

      if (!Array.isArray(books)) {
        throw new Error("Dữ liệu danh sách sách không hợp lệ.");
      }

      if (books.length === 0) {
        setReviews([]);
        return;
      }

      // 2. Lấy đánh giá của từng sách
      const failedBooks = [];

      const reviewResults = await Promise.all(
        books.map(async (book) => {
          const bookId = book._id || book.id;

          if (!bookId) return [];

          try {
            const response = await reviewService.getReviewsByBook(
              token,
              bookId
            );

            // Backend trả successResponse:
            // response.data.data.reviews
            const bookReviews = getArray(response, "reviews");

            return bookReviews
              .filter((review) => {
                const reviewUserId =
                  review.userId?._id ||
                  review.userId?.id ||
                  review.userId;

                return (
                  reviewUserId &&
                  String(reviewUserId) === String(currentUserId)
                );
              })
              .map((review) => {
                const reviewBook =
                  typeof review.bookId === "object"
                    ? review.bookId
                    : book;

                return {
                  ...review,
                  book: reviewBook,
                  bookTitle:
                    reviewBook?.title ||
                    book.title ||
                    "Sách không tên",
                  bookCover:
                    reviewBook?.coverImage ||
                    book.coverImage ||
                    null,
                };
              });
          } catch (error) {
            console.error(
              `Không thể tải đánh giá sách ${book.title || bookId}:`,
              error
            );

            failedBooks.push(book.title || bookId);

            return [];
          }
        })
      );

      // 3. Tổng hợp đánh giá
      const myReviews = reviewResults
        .flat()
        .sort((a, b) => {
          return (
            new Date(b.updatedAt || b.createdAt || 0) -
            new Date(a.updatedAt || a.createdAt || 0)
          );
        });

      setReviews(myReviews);

      // 4. Thông báo nếu có sách tải lỗi
      if (failedBooks.length > 0) {
        setLoadWarning(
          `Không thể tải đánh giá của ${failedBooks.length} sách. Một số đánh giá có thể chưa được hiển thị.`
        );
      }
    } catch (error) {
      console.error("Lỗi tải danh sách đánh giá:", error);

      message.error(
        error.response?.data?.message ||
          error.message ||
          "Không thể tải danh sách đánh giá."
      );
    } finally {
      setLoading(false);
    }
  }, [token, user?._id, user?.id]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchMyReviews();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchMyReviews]);

  // ========================================
  // MỞ MODAL CHỈNH SỬA
  // ========================================

  const openEditModal = (review) => {
    setEditingReview(review);

    form.setFieldsValue({
      rating: Number(review.rating),
      comment: review.comment || "",
    });
  };

  // ========================================
  // ĐÓNG MODAL
  // ========================================

  const closeEditModal = () => {
    if (submitting) return;

    setEditingReview(null);
    form.resetFields();
  };

  // ========================================
  // CẬP NHẬT ĐÁNH GIÁ
  // ========================================

  const handleUpdateReview = async (values) => {
    if (!editingReview?._id || !token) {
      message.error("Không tìm thấy đánh giá cần cập nhật.");
      return;
    }

    try {
      setSubmitting(true);

      await reviewService.updateReview(
        token,
        editingReview._id,
        {
          rating: values.rating,
          comment: values.comment.trim(),
        }
      );

      message.success("Cập nhật đánh giá thành công.");

      setEditingReview(null);
      form.resetFields();

      await fetchMyReviews();
    } catch (error) {
      console.error("Lỗi cập nhật đánh giá:", error);

      message.error(
        error.response?.data?.message ||
          "Không thể cập nhật đánh giá."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ========================================
  // XÓA ĐÁNH GIÁ
  // ========================================

  const handleDeleteReview = async (reviewId) => {
    if (!token || !reviewId) {
      message.error("Không tìm thấy đánh giá cần xóa.");
      return;
    }

    try {
      await reviewService.deleteReview(token, reviewId);

      setReviews((previous) =>
        previous.filter(
          (review) => String(review._id) !== String(reviewId)
        )
      );

      message.success("Xóa đánh giá thành công.");
    } catch (error) {
      console.error("Lỗi xóa đánh giá:", error);

      message.error(
        error.response?.data?.message ||
          "Không thể xóa đánh giá."
      );
    }
  };

  // ========================================
  // HIỂN THỊ MỘT ĐÁNH GIÁ
  // ========================================

  const renderReview = (review) => (
    <Card
      key={review._id}
      style={{
        borderRadius: 12,
        marginBottom: 16,
      }}
    >
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={6} md={4}>
          {review.bookCover ? (
            <img
              src={review.bookCover}
              alt={review.bookTitle}
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
              style={{
                width: "100%",
                maxWidth: 120,
                height: 150,
                objectFit: "cover",
                borderRadius: 8,
              }}
            />
          ) : (
            <div
              style={{
                width: 120,
                maxWidth: "100%",
                height: 150,
                background: "#f5f5f5",
                borderRadius: 8,
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <BookOutlined
                style={{
                  fontSize: 36,
                  color: "#999",
                }}
              />
            </div>
          )}
        </Col>

        <Col xs={24} sm={18} md={20}>
          <Space
            direction="vertical"
            size={8}
            style={{ width: "100%" }}
          >
            <Title level={5} style={{ margin: 0 }}>
              {review.bookTitle}
            </Title>

            <Space wrap>
              <Rate
                disabled
                value={Number(review.rating)}
              />

              <Text strong>
                {review.rating}/5
              </Text>
            </Space>

            <Paragraph
              style={{
                marginBottom: 0,
                whiteSpace: "pre-wrap",
              }}
            >
              {review.comment}
            </Paragraph>

            <Space wrap>
              <Tag color="blue">
                <StarFilled /> Đánh giá của tôi
              </Tag>

              <Text
                type="secondary"
                style={{ fontSize: 12 }}
              >
                {review.updatedAt || review.createdAt
                  ? dayjs(
                      review.updatedAt || review.createdAt
                    ).format("DD/MM/YYYY HH:mm")
                  : "Chưa có ngày cập nhật"}
              </Text>
            </Space>

            <Space wrap>
              <Button
                type="primary"
                ghost
                icon={<EditOutlined />}
                onClick={() => openEditModal(review)}
              >
                Chỉnh sửa
              </Button>

              <Popconfirm
                title="Xóa đánh giá"
                description="Bạn có chắc chắn muốn xóa đánh giá này?"
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
                onConfirm={() => handleDeleteReview(review._id)}
              >
                <Button
                  danger
                  icon={<DeleteOutlined />}
                >
                  Xóa
                </Button>
              </Popconfirm>
            </Space>
          </Space>
        </Col>
      </Row>
    </Card>
  );

  // ========================================
  // THỐNG KÊ
  // ========================================

  const averageRating =
    reviews.length > 0
      ? (
          reviews.reduce(
            (total, review) =>
              total + Number(review.rating || 0),
            0
          ) / reviews.length
        ).toFixed(1)
      : 0;

  // ========================================
  // GIAO DIỆN
  // ========================================

  return (
    <div
      style={{
        maxWidth: 1200,
        margin: "0 auto",
      }}
    >
      {/* HEADER */}

      <Row
        align="middle"
        justify="space-between"
        gutter={[16, 16]}
        style={{ marginBottom: 24 }}
      >
        <Col>
          <Title level={3} style={{ marginBottom: 4 }}>
            Đánh giá của tôi
          </Title>

          <Text type="secondary">
            Quản lý những đánh giá sách mà bạn đã đăng.
          </Text>
        </Col>

        <Col>
          <Button
            icon={<ReloadOutlined />}
            onClick={fetchMyReviews}
            loading={loading}
          >
            Làm mới
          </Button>
        </Col>
      </Row>

      {/* THÔNG BÁO LỖI TẢI MỘT PHẦN */}

      {loadWarning && (
        <Alert
          type="warning"
          showIcon
          message="Một số đánh giá chưa được tải"
          description={loadWarning}
          style={{ marginBottom: 20 }}
        />
      )}

      {/* THỐNG KÊ */}

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic
              title="Tổng số đánh giá"
              value={reviews.length}
            />
          </Card>
        </Col>

        <Col xs={24} sm={12}>
          <Card style={{ borderRadius: 12 }}>
            <Statistic
              title="Điểm trung bình"
              value={averageRating}
              suffix="/ 5"
              prefix={<StarFilled />}
              valueStyle={{ color: "#faad14" }}
            />
          </Card>
        </Col>
      </Row>

      {/* DANH SÁCH ĐÁNH GIÁ */}

      <Title level={4}>Danh sách đánh giá</Title>

      {loading ? (
        <Card style={{ borderRadius: 12 }}>
          <Skeleton active />
          <Skeleton active />
        </Card>
      ) : reviews.length > 0 ? (
        reviews.map(renderReview)
      ) : (
        <Card style={{ borderRadius: 12 }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Bạn chưa có đánh giá sách nào."
          />
        </Card>
      )}

      {/* MODAL CHỈNH SỬA */}

      <Modal
        title="Chỉnh sửa đánh giá"
        open={!!editingReview}
        onCancel={closeEditModal}
        onOk={() => form.submit()}
        confirmLoading={submitting}
        okText="Lưu thay đổi"
        cancelText="Hủy"
        destroyOnClose
        maskClosable={!submitting}
        closable={!submitting}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleUpdateReview}
        >
          <Form.Item
            name="rating"
            label="Số sao"
            rules={[
              {
                required: true,
                message: "Vui lòng chọn số sao.",
              },
            ]}
          >
            <Rate />
          </Form.Item>

          <Form.Item
            name="comment"
            label="Nội dung đánh giá"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập nội dung đánh giá.",
              },
              {
                max: 2000,
                message: "Nội dung không được vượt quá 2000 ký tự.",
              },
            ]}
          >
            <TextArea
              rows={5}
              maxLength={2000}
              showCount
              placeholder="Chia sẻ cảm nhận của bạn về cuốn sách..."
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ReaderReviews;
