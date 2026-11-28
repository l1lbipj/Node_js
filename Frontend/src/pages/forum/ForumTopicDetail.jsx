
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import dayjs from "dayjs";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Col,
  Divider,
  Input,
  Modal,
  Popconfirm,
  Row,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from "antd";

import {
  ArrowLeftOutlined,
  CalendarOutlined,
  DeleteOutlined,
  EditOutlined,
  ReloadOutlined,
  SendOutlined,
  UserOutlined,
} from "@ant-design/icons";

import useAuth from "../../hooks/useAuth";
import forumTopicService from "../../services/forumTopicService";
import commentService from "../../services/commentService";

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const categoryOptions = {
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

const ForumTopicDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const {
    token,
    user,
    loading: authLoading,
    isAuthenticated,
  } = useAuth();

  const isAdmin = user?.role === "admin";

  const [topic, setTopic] = useState(null);
  const [comments, setComments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  const [commentContent, setCommentContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [replyingTo, setReplyingTo] = useState(null);
  const [replyContent, setReplyContent] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);

  const [editingComment, setEditingComment] = useState(null);
  const [editContent, setEditContent] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  // ========================================
  // LẤY CHI TIẾT CHỦ ĐỀ
  // CHỈ ADMIN ĐƯỢC BACKEND HỖ TRỢ
  // ========================================

  const fetchTopicDetail = useCallback(async () => {
    if (!token || !id || !isAdmin) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setAccessDenied(false);

      const response = await forumTopicService.getForumTopicById(
        token,
        id
      );

      const topicData =
        response?.data?.forumTopic ||
        response?.data?.topic ||
        response?.data;

      if (!topicData || !topicData._id) {
        setTopic(null);
        message.error("Không tìm thấy chủ đề Forum.");
        return;
      }

      setTopic(topicData);
    } catch (error) {
      console.error("Lỗi lấy chi tiết chủ đề:", error);

      const status = error.response?.status;

      if (status === 403) {
        setAccessDenied(true);
      } else if (status === 401) {
        message.error("Phiên đăng nhập đã hết hạn.");
      } else {
        message.error(
          error.response?.data?.message ||
            "Không thể tải chi tiết chủ đề."
        );
      }

      setTopic(null);
    } finally {
      setLoading(false);
    }
  }, [token, id, isAdmin]);

  // ========================================
  // LẤY BÌNH LUẬN
  // ========================================

  const fetchComments = useCallback(async () => {
    if (!token || !id || !topic) return;

    try {
      setCommentsLoading(true);

      const response = await commentService.getCommentsByTarget(
        token,
        "ForumTopic",
        id
      );

      const commentData = response?.data?.comments || [];

      setComments(commentData);
    } catch (error) {
      console.error("Lỗi lấy bình luận:", error);

      message.error(
        error.response?.data?.message ||
          "Không thể tải danh sách bình luận."
      );
    } finally {
      setCommentsLoading(false);
    }
  }, [token, id, topic]);

  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    if (!isAdmin) {
      setLoading(false);
      setTopic(null);
      setComments([]);
      return;
    }

    fetchTopicDetail();
  }, [
    authLoading,
    isAuthenticated,
    isAdmin,
    fetchTopicDetail,
  ]);

  useEffect(() => {
    if (topic) {
      fetchComments();
    }
  }, [topic, fetchComments]);

  // ========================================
  // KIỂM TRA CHỦ SỞ HỮU BÌNH LUẬN
  // ========================================

  const getUserId = (comment) => {
    if (!comment?.userId) return "";

    if (typeof comment.userId === "object") {
      return String(comment.userId._id || "");
    }

    return String(comment.userId);
  };

  const isCommentOwner = (comment) => {
    return (
      user &&
      getUserId(comment) === String(user._id)
    );
  };

  // ========================================
  // TẠO BÌNH LUẬN
  // ========================================

  const handleCreateComment = async () => {
    const content = commentContent.trim();

    if (!content) {
      message.warning("Vui lòng nhập nội dung bình luận.");
      return;
    }

    if (content.length > 2000) {
      message.warning(
        "Bình luận không được vượt quá 2000 ký tự."
      );
      return;
    }

    try {
      setSubmitting(true);

      await commentService.createComment(token, {
        targetType: "ForumTopic",
        targetId: id,
        content,
        parentCommentId: null,
      });

      message.success("Đăng bình luận thành công.");

      setCommentContent("");

      await fetchComments();
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Không thể đăng bình luận."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ========================================
  // TRẢ LỜI BÌNH LUẬN
  // ========================================

  const handleReply = async (parentCommentId) => {
    const content = replyContent.trim();

    if (!content) {
      message.warning("Vui lòng nhập nội dung trả lời.");
      return;
    }

    if (content.length > 2000) {
      message.warning(
        "Nội dung không được vượt quá 2000 ký tự."
      );
      return;
    }

    try {
      setReplySubmitting(true);

      await commentService.createComment(token, {
        targetType: "ForumTopic",
        targetId: id,
        content,
        parentCommentId,
      });

      message.success("Trả lời bình luận thành công.");

      setReplyingTo(null);
      setReplyContent("");

      await fetchComments();
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Không thể gửi câu trả lời."
      );
    } finally {
      setReplySubmitting(false);
    }
  };

  // ========================================
  // MỞ MODAL CHỈNH SỬA
  // ========================================

  const handleOpenEdit = (comment) => {
    setEditingComment(comment);
    setEditContent(comment.content || "");
    setReplyingTo(null);
  };

  // ========================================
  // CẬP NHẬT BÌNH LUẬN
  // ========================================

  const handleUpdateComment = async () => {
    if (!editingComment) return;

    const content = editContent.trim();

    if (!content) {
      message.warning(
        "Nội dung bình luận không được để trống."
      );
      return;
    }

    if (content.length > 2000) {
      message.warning(
        "Nội dung không được vượt quá 2000 ký tự."
      );
      return;
    }

    try {
      setEditSubmitting(true);

      await commentService.updateComment(
        token,
        editingComment._id,
        { content }
      );

      message.success("Cập nhật bình luận thành công.");

      setEditingComment(null);
      setEditContent("");

      await fetchComments();
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Không thể cập nhật bình luận."
      );
    } finally {
      setEditSubmitting(false);
    }
  };

  // ========================================
  // XÓA BÌNH LUẬN
  // ========================================

  const handleDeleteComment = async (commentId) => {
    try {
      await commentService.deleteComment(token, commentId);

      message.success(
        "Đã xóa bình luận và toàn bộ phản hồi bên dưới."
      );

      await fetchComments();
    } catch (error) {
      message.error(
        error.response?.data?.message ||
          "Không thể xóa bình luận."
      );
    }
  };

  // ========================================
  // HIỂN THỊ BÌNH LUẬN
  // ========================================

  const renderComment = (comment, level = 0) => {
    const author =
      typeof comment.userId === "object"
        ? comment.userId
        : {};

    const isOwner = isCommentOwner(comment);
    const canEdit = isOwner || isAdmin;
    const canDelete = isOwner;

    return (
      <div
        key={comment._id}
        style={{
          marginLeft: level > 0 ? Math.min(level * 24, 72) : 0,
          marginTop: 16,
          padding: 16,
          background: level > 0 ? "#fafafa" : "#fff",
          border: "1px solid #f0f0f0",
          borderRadius: 8,
        }}
      >
        <Space align="start" size={12}>
          <Avatar
            src={author.avatar}
            icon={<UserOutlined />}
          />

          <div style={{ flex: 1, minWidth: 0 }}>
            <Space wrap>
              <Text strong>
                {author.fullName || "Người dùng"}
              </Text>

              {isOwner && (
                <Tag color="green">Bạn</Tag>
              )}

              {author.role === "admin" && (
                <Tag color="red">Admin</Tag>
              )}
            </Space>

            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {comment.createdAt
                  ? dayjs(comment.createdAt).format(
                      "DD/MM/YYYY HH:mm"
                    )
                  : ""}
              </Text>

              {comment.updatedAt &&
                comment.createdAt !== comment.updatedAt && (
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {" "}· Đã chỉnh sửa
                  </Text>
                )}
            </div>
          </div>
        </Space>

        <Paragraph
          style={{
            marginTop: 12,
            marginBottom: 12,
            whiteSpace: "pre-wrap",
          }}
        >
          {comment.content}
        </Paragraph>

        <Space wrap size="small">
          <Button
            type="link"
            size="small"
            icon={<SendOutlined />}
            onClick={() => {
              setReplyingTo(
                replyingTo === comment._id
                  ? null
                  : comment._id
              );

              setReplyContent("");
              setEditingComment(null);
              setEditContent("");
            }}
          >
            Trả lời
          </Button>

          {canEdit && (
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleOpenEdit(comment)}
            >
              Chỉnh sửa
            </Button>
          )}

          {canDelete && (
            <Popconfirm
              title="Xóa bình luận?"
              description="Toàn bộ phản hồi bên dưới cũng sẽ bị xóa."
              okText="Xóa"
              cancelText="Hủy"
              onConfirm={() =>
                handleDeleteComment(comment._id)
              }
            >
              <Button
                type="link"
                danger
                size="small"
                icon={<DeleteOutlined />}
              >
                Xóa
              </Button>
            </Popconfirm>
          )}
        </Space>

        {/* FORM TRẢ LỜI */}
        {replyingTo === comment._id && (
          <div style={{ marginTop: 12 }}>
            <TextArea
              value={replyContent}
              onChange={(e) =>
                setReplyContent(e.target.value)
              }
              placeholder="Nhập nội dung trả lời..."
              rows={3}
              maxLength={2000}
              showCount
            />

            <Space style={{ marginTop: 8 }}>
              <Button
                type="primary"
                size="small"
                loading={replySubmitting}
                onClick={() => handleReply(comment._id)}
              >
                Gửi trả lời
              </Button>

              <Button
                size="small"
                onClick={() => {
                  setReplyingTo(null);
                  setReplyContent("");
                }}
              >
                Hủy
              </Button>
            </Space>
          </div>
        )}

        {/* CÁC PHẢN HỒI CON */}
        {comment.replies?.length > 0 && (
          <div style={{ marginTop: 8 }}>
            {comment.replies.map((reply) =>
              renderComment(reply, level + 1)
            )}
          </div>
        )}
      </div>
    );
  };

  // ========================================
  // KIỂM TRA ĐĂNG NHẬP
  // ========================================

  if (authLoading || loading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: 300,
        }}
      >
        <Spin
          size="large"
          tip="Đang tải chủ đề..."
        />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Card style={{ margin: 24 }}>
        <Alert
          type="warning"
          showIcon
          message="Vui lòng đăng nhập"
          description="Bạn cần đăng nhập để truy cập diễn đàn."
        />

        <Button
          style={{ marginTop: 16 }}
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate("/forum")}
        >
          Quay lại Forum
        </Button>
      </Card>
    );
  }

  // ========================================
  // GIỚI HẠN QUYỀN TRUY CẬP
  // ========================================

  if (!isAdmin || accessDenied) {
    return (
      <Card style={{ margin: 24 }}>
        <Alert
          type="warning"
          showIcon
          message={
            accessDenied
              ? "Backend từ chối quyền truy cập"
              : "Chưa được cấp quyền xem chủ đề"
          }
          description={
            accessDenied
              ? "Backend hiện không cho phép tài khoản này xem chi tiết chủ đề."
              : `Tài khoản ${user?.role || "hiện tại"} chưa được Backend cấp quyền xem chi tiết chủ đề diễn đàn. Hiện tại chỉ Admin được sử dụng API này.`
          }
        />

        <Button
          style={{ marginTop: 16 }}
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate("/forum")}
        >
          Quay lại Forum
        </Button>

        {isAdmin && (
          <Button
            style={{ marginTop: 16, marginLeft: 8 }}
            type="primary"
            icon={<ReloadOutlined />}
            onClick={fetchTopicDetail}
          >
            Thử lại
          </Button>
        )}
      </Card>
    );
  }

  // ========================================
  // KHÔNG TÌM THẤY CHỦ ĐỀ
  // ========================================

  if (!topic) {
    return (
      <Card>
        <Space
          direction="vertical"
          align="center"
          style={{ width: "100%" }}
        >
          <Title level={4}>
            Không tìm thấy chủ đề
          </Title>

          <Text type="secondary">
            Chủ đề không tồn tại hoặc đã bị xóa.
          </Text>

          <Space>
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate("/forum")}
            >
              Quay lại Forum
            </Button>

            <Button
              type="primary"
              icon={<ReloadOutlined />}
              onClick={fetchTopicDetail}
            >
              Thử lại
            </Button>
          </Space>
        </Space>
      </Card>
    );
  }

  const author =
    typeof topic.userId === "object"
      ? topic.userId
      : {};

  const category = categoryOptions[topic.category] || {
    label: topic.category || "Khác",
    color: "default",
  };

  const totalComments = comments.reduce(
    (total, comment) =>
      total + 1 + countReplies(comment),
    0
  );

  return (
    <div style={{ paddingBottom: 24 }}>
      {/* NÚT QUAY LẠI */}
      <Space style={{ marginBottom: 20 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate("/forum")}
        >
          Quay lại Forum
        </Button>
      </Space>

      {/* CHI TIẾT CHỦ ĐỀ */}
      <Card>
        <Space
          direction="vertical"
          size="middle"
          style={{ width: "100%" }}
        >
          <Row justify="space-between" align="middle">
            <Col>
              <Tag color={category.color}>
                {category.label}
              </Tag>
            </Col>

            <Col>
              <Text type="secondary">
                <CalendarOutlined />{" "}
                {topic.createdAt
                  ? dayjs(topic.createdAt).format(
                      "DD/MM/YYYY HH:mm"
                    )
                  : "Không rõ thời gian"}
              </Text>
            </Col>
          </Row>

          <Title level={2} style={{ marginBottom: 0 }}>
            {topic.title}
          </Title>

          <Divider style={{ margin: "8px 0" }} />

          <Row align="middle" gutter={12}>
            <Col>
              <Avatar
                size={48}
                src={author.avatar}
                icon={<UserOutlined />}
              />
            </Col>

            <Col>
              <Space direction="vertical" size={0}>
                <Text strong>
                  {author.fullName || "Người dùng"}
                </Text>

                <Text type="secondary">
                  {author.role || "Thành viên"}
                </Text>
              </Space>
            </Col>
          </Row>

          <Divider style={{ margin: "8px 0" }} />

          <Paragraph
            style={{
              fontSize: 16,
              lineHeight: 1.9,
              whiteSpace: "pre-wrap",
              marginBottom: 0,
            }}
          >
            {topic.content}
          </Paragraph>
        </Space>
      </Card>

      {/* BÌNH LUẬN */}
      <Card
        title={
          <Space>
            Bình luận
            <Tag color="blue">{totalComments}</Tag>
          </Space>
        }
        extra={
          <Button
            icon={<ReloadOutlined />}
            onClick={fetchComments}
            loading={commentsLoading}
          >
            Tải lại
          </Button>
        }
        style={{ marginTop: 24 }}
      >
        <div>
          <Text strong>Viết bình luận của bạn</Text>

          <TextArea
            value={commentContent}
            onChange={(e) =>
              setCommentContent(e.target.value)
            }
            placeholder="Chia sẻ suy nghĩ của bạn về chủ đề này..."
            rows={4}
            maxLength={2000}
            showCount
            style={{ marginTop: 8 }}
          />

          <Button
            type="primary"
            icon={<SendOutlined />}
            loading={submitting}
            onClick={handleCreateComment}
            style={{ marginTop: 12 }}
          >
            Đăng bình luận
          </Button>
        </div>

        <Divider />

        {commentsLoading ? (
          <div style={{ textAlign: "center", padding: 24 }}>
            <Spin tip="Đang tải bình luận..." />
          </div>
        ) : comments.length === 0 ? (
          <div style={{ textAlign: "center", padding: 32 }}>
            <Text type="secondary">
              Chưa có bình luận nào. Hãy là người đầu tiên bình luận!
            </Text>
          </div>
        ) : (
          <div>
            {comments.map((comment) =>
              renderComment(comment)
            )}
          </div>
        )}
      </Card>

      {/* MODAL CHỈNH SỬA BÌNH LUẬN */}
      <Modal
        title="Chỉnh sửa bình luận"
        open={Boolean(editingComment)}
        onCancel={() => {
          setEditingComment(null);
          setEditContent("");
        }}
        onOk={handleUpdateComment}
        confirmLoading={editSubmitting}
        okText="Lưu thay đổi"
        cancelText="Hủy"
        destroyOnHidden
      >
        <TextArea
          value={editContent}
          onChange={(e) =>
            setEditContent(e.target.value)
          }
          rows={4}
          maxLength={2000}
          showCount
        />
      </Modal>
    </div>
  );
};

// ========================================
// ĐẾM TỔNG SỐ REPLY Ở MỌI CẤP
// ========================================

const countReplies = (comment) => {
  if (!comment?.replies?.length) return 0;

  return comment.replies.reduce(
    (total, reply) =>
      total + 1 + countReplies(reply),
    0
  );
};

export default ForumTopicDetail;
