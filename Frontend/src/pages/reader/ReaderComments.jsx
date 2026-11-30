
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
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
  CommentOutlined,
  DeleteOutlined,
  EditOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

import useAuth from "../../hooks/useAuth";
import bookService from "../../services/bookService";
import reviewService from "../../services/reviewService";
import forumTopicService from "../../services/forumTopicService";
import commentService from "../../services/commentService";

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const getResponseData = (response) => {
  return response?.data?.data ?? response?.data ?? response;
};

const getUserId = (comment) => {
  const userId = comment?.userId;

  if (typeof userId === "object" && userId !== null) {
    return (userId._id || userId.id)?.toString();
  }

  return userId?.toString();
};

const flattenComments = (items, result = []) => {
  items.forEach((item) => {
    result.push(item);

    if (Array.isArray(item.replies)) {
      flattenComments(item.replies, result);
    }
  });

  return result;
};

const ReaderComments = () => {
  const { user, token } = useAuth();
  const currentUserId = user?._id || user?.id;

  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingComment, setEditingComment] = useState(null);

  const [form] = Form.useForm();

  // Lấy danh sách bình luận trên đánh giá sách và chủ đề diễn đàn
  const fetchMyComments = useCallback(async () => {
    if (!token || !currentUserId) {
      setComments([]);
      return;
    }

    setLoading(true);

    try {
      const [booksResponse, topicsResponse] = await Promise.all([
        bookService.getAllBooks(),
        forumTopicService
          .getAllForumTopics(token, { page: 1, limit: 100 })
          .catch(() => null),
      ]);

      const booksData = getResponseData(booksResponse);
      const books =
        booksData?.books ||
        (Array.isArray(booksData) ? booksData : []);

      const topicsData = getResponseData(topicsResponse);
      const topics = Array.isArray(topicsData?.forumTopics)
        ? topicsData.forumTopics
        : [];

      // Lấy đánh giá của từng sách
      const reviewResults = await Promise.all(
        books.map(async (book) => {
          const bookId = book?._id || book?.id;
          if (!bookId) return [];

          try {
            const response = await reviewService.getReviewsByBook(
              token,
              bookId
            );
            const data = getResponseData(response);
            return Array.isArray(data?.reviews) ? data.reviews : [];
          } catch {
            return [];
          }
        })
      );

      const allReviews = reviewResults.flat();

      // Lấy bình luận trên từng Review
      const reviewCommentPromises = allReviews.map(async (review) => {
        const reviewId = review?._id || review?.id;
        if (!reviewId) return [];

        try {
          const response = await commentService.getCommentsByTarget(
            token,
            "Review",
            reviewId
          );
          const data = getResponseData(response);
          const rootComments = Array.isArray(data?.comments)
            ? data.comments
            : [];

          return flattenComments(rootComments)
            .filter(
              (comment) =>
                getUserId(comment) === String(currentUserId)
            )
            .map((comment) => ({
              ...comment,
              targetLabel: "Đánh giá sách",
              targetTitle:
                review?.bookId?.title ||
                review?.bookTitle ||
                "Sách không xác định",
              reviewRating: review?.rating || 0,
              isReply: Boolean(comment.parentCommentId),
            }));
        } catch {
          return [];
        }
      });

      // Lấy bình luận trên từng ForumTopic
      const topicCommentPromises = topics.map(async (topic) => {
        const topicId = topic?._id || topic?.id;
        if (!topicId) return [];

        try {
          const response = await commentService.getCommentsByTarget(
            token,
            "ForumTopic",
            topicId
          );
          const data = getResponseData(response);
          const rootComments = Array.isArray(data?.comments)
            ? data.comments
            : [];

          return flattenComments(rootComments)
            .filter(
              (comment) =>
                getUserId(comment) === String(currentUserId)
            )
            .map((comment) => ({
              ...comment,
              targetLabel: "Diễn đàn",
              targetTitle: topic?.title || "Chủ đề diễn đàn",
              reviewRating: 0,
              isReply: Boolean(comment.parentCommentId),
            }));
        } catch {
          return [];
        }
      });

      const commentResults = await Promise.all([
        ...reviewCommentPromises,
        ...topicCommentPromises,
      ]);

      const myComments = commentResults
        .flat()
        .sort((a, b) => {
          return (
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime()
          );
        });

      setComments(myComments);
    } catch (error) {
      console.error("Lỗi lấy bình luận:", error);

      message.error(
        error?.response?.data?.message ||
          error.message ||
          "Không thể tải danh sách bình luận."
      );
    } finally {
      setLoading(false);
    }
  }, [token, currentUserId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchMyComments();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchMyComments]);

  // Mở chỉnh sửa bình luận
  const handleEdit = (comment) => {
    setEditingComment(comment);

    form.setFieldsValue({
      content: comment.content || "",
    });
  };

  // Đóng Modal
  const handleCloseModal = () => {
    setEditingComment(null);
    form.resetFields();
  };

  // Cập nhật bình luận
  const handleUpdateComment = async (values) => {
    if (!editingComment?._id) {
      message.error("Không tìm thấy bình luận cần chỉnh sửa.");
      return;
    }

    setSubmitting(true);

    try {
      await commentService.updateComment(
        token,
        editingComment._id,
        {
          content: values.content.trim(),
        }
      );

      message.success("Cập nhật bình luận thành công!");

      handleCloseModal();
      await fetchMyComments();
    } catch (error) {
      console.error("Lỗi cập nhật bình luận:", error);

      message.error(
        error?.response?.data?.message ||
          "Không thể cập nhật bình luận."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Xóa bình luận
  const handleDeleteComment = async (commentId) => {
    try {
      await commentService.deleteComment(token, commentId);

      message.success(
        "Đã xóa bình luận và toàn bộ phản hồi bên dưới."
      );

      setComments((previousComments) =>
        previousComments.filter(
          (comment) => comment._id !== commentId
        )
      );
    } catch (error) {
      console.error("Lỗi xóa bình luận:", error);

      message.error(
        error?.response?.data?.message ||
          "Không thể xóa bình luận."
      );
    }
  };

  // Thống kê
  const totalComments = comments.length;

  const replyCount = comments.filter(
    (comment) => comment.isReply
  ).length;

  const rootCommentCount = totalComments - replyCount;

  return (
    <div style={{ padding: 24 }}>
      {/* Tiêu đề */}
      <Space
        align="center"
        style={{
          width: "100%",
          justifyContent: "space-between",
          marginBottom: 24,
        }}
      >
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            Bình luận của tôi
          </Title>

          <Text type="secondary">
            Quản lý các bình luận bạn đã đăng trên đánh giá sách.
          </Text>
        </div>

        <Button
          icon={<ReloadOutlined />}
          onClick={fetchMyComments}
          loading={loading}
        >
          Làm mới
        </Button>
      </Space>

      {/* Thống kê */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Tổng bình luận"
              value={totalComments}
              prefix={<CommentOutlined />}
            />
          </Card>
        </Col>

        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Bình luận gốc"
              value={rootCommentCount}
              prefix={<BookOutlined />}
            />
          </Card>
        </Col>

        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Bình luận trả lời"
              value={replyCount}
              prefix={<CommentOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* Danh sách bình luận */}
      <Card title="Danh sách bình luận" bordered={false}>
        {loading ? (
          <Skeleton active paragraph={{ rows: 5 }} />
        ) : comments.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Bạn chưa có bình luận nào."
          />
        ) : (
          <Row gutter={[16, 16]}>
            {comments.map((comment) => (
              <Col xs={24} key={comment._id}>
                <Card
                  type="inner"
                  style={{ borderRadius: 8 }}
                >
                  <Space
                    direction="vertical"
                    size={10}
                    style={{ width: "100%" }}
                  >
                    <Space wrap>
                      <Tag color={comment.targetType === "ForumTopic" ? "purple" : "blue"}>
                        {comment.targetLabel || "Đánh giá sách"}
                      </Tag>

                      <Tag color={comment.isReply ? "purple" : "green"}>
                        {comment.isReply
                          ? "Bình luận trả lời"
                          : "Bình luận gốc"}
                      </Tag>

                      <Text type="secondary">
                        {dayjs(comment.createdAt).format(
                          "DD/MM/YYYY HH:mm"
                        )}
                      </Text>
                    </Space>

                    <Title level={5} style={{ margin: 0 }}>
                      {comment.targetTitle || comment.bookTitle}
                    </Title>

                    {comment.targetType === "Review" && (
                      <Text type="secondary">
                        Bình luận trên bài đánh giá{" "}
                        {comment.reviewRating
                          ? `(${comment.reviewRating}/5 sao)`
                          : ""}
                      </Text>
                    )}

                    <Paragraph
                      style={{
                        marginBottom: 4,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {comment.content}
                    </Paragraph>

                    <Space wrap>
                      <Button
                        type="primary"
                        ghost
                        icon={<EditOutlined />}
                        onClick={() => handleEdit(comment)}
                      >
                        Chỉnh sửa
                      </Button>

                      <Popconfirm
                        title="Xóa bình luận"
                        description="Bạn có chắc chắn muốn xóa bình luận này và toàn bộ phản hồi bên dưới?"
                        okText="Xóa"
                        cancelText="Hủy"
                        okButtonProps={{ danger: true }}
                        onConfirm={() =>
                          handleDeleteComment(comment._id)
                        }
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
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </Card>

      {/* Modal chỉnh sửa */}
      <Modal
        title="Chỉnh sửa bình luận"
        open={!!editingComment}
        onCancel={handleCloseModal}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleUpdateComment}
        >
          <Form.Item
            label="Nội dung bình luận"
            name="content"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập nội dung bình luận.",
              },
              {
                max: 2000,
                message: "Bình luận không được vượt quá 2000 ký tự.",
              },
            ]}
          >
            <TextArea
              rows={5}
              maxLength={2000}
              showCount
              placeholder="Nhập nội dung bình luận..."
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0 }}>
            <Space
              style={{
                width: "100%",
                justifyContent: "flex-end",
              }}
            >
              <Button onClick={handleCloseModal}>
                Hủy
              </Button>

              <Button
                type="primary"
                htmlType="submit"
                loading={submitting}
              >
                Lưu thay đổi
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ReaderComments;
