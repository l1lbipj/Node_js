import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import {
  Button,
  Card,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from "antd";
import {
  CalendarOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  MessageOutlined,
  PlusOutlined,
  ReloadOutlined,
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
  Discussion: { label: "Thảo luận", color: "blue" },
  Recommendation: { label: "Đề xuất sách", color: "green" },
  Question: { label: "Câu hỏi", color: "orange" },
  Other: { label: "Khác", color: "default" },
};

const ReaderTopics = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const currentUserId = user?.id || user?._id;

  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form] = Form.useForm();

  const fetchMyTopics = useCallback(async () => {
    if (!token || !currentUserId) return;

    try {
      setLoading(true);
      const response = await forumTopicService.getAllForumTopics(token, {
        userId: currentUserId,
        page: 1,
        limit: 100,
      });

      setTopics(response?.data?.forumTopics || []);
    } catch (error) {
      message.error(
        error.response?.data?.message || "Không thể tải chủ đề diễn đàn của bạn",
      );
    } finally {
      setLoading(false);
    }
  }, [token, currentUserId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchMyTopics();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchMyTopics]);

  const openCreate = () => {
    setEditingTopic(null);
    form.resetFields();
    form.setFieldsValue({ category: "Discussion" });
    setModalOpen(true);
  };

  const openEdit = (topic) => {
    setEditingTopic(topic);
    form.setFieldsValue({
      title: topic.title,
      category: topic.category,
      content: topic.content,
    });
    setModalOpen(true);
  };

  const handleSave = async (values) => {
    try {
      setSaving(true);
      const payload = {
        title: values.title.trim(),
        category: values.category,
        content: values.content.trim(),
      };

      if (editingTopic) {
        await forumTopicService.updateForumTopic(token, editingTopic._id, payload);
        message.success("Cập nhật chủ đề thành công");
      } else {
        await forumTopicService.createForumTopic(token, payload);
        message.success("Tạo chủ đề mới thành công");
      }

      setModalOpen(false);
      setEditingTopic(null);
      form.resetFields();
      await fetchMyTopics();
    } catch (error) {
      message.error(error.response?.data?.message || "Không thể lưu chủ đề");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (topicId) => {
    try {
      await forumTopicService.deleteForumTopic(token, topicId);
      message.success("Đã xóa chủ đề");
      await fetchMyTopics();
    } catch (error) {
      message.error(error.response?.data?.message || "Không thể xóa chủ đề");
    }
  };

  return (
    <div style={{ padding: 24 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 24,
        }}
      >
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            <MessageOutlined /> Diễn đàn của tôi
          </Title>
          <Text type="secondary">
            Quản lý các chủ đề thảo luận bạn đã đăng trên diễn đàn Book Nest.
          </Text>
        </div>

        <Space>
          <Button icon={<ReloadOutlined />} onClick={fetchMyTopics} loading={loading}>
            Làm mới
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Tạo chủ đề mới
          </Button>
        </Space>
      </div>

      <Card style={{ borderRadius: 12 }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: 48 }}>
            <Spin size="large" />
          </div>
        ) : topics.length === 0 ? (
          <Empty description="Bạn chưa đăng chủ đề diễn đàn nào">
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              Tạo chủ đề đầu tiên
            </Button>
          </Empty>
        ) : (
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            {topics.map((topic) => {
              const cat = CATEGORY_CONFIG[topic.category] || {
                label: topic.category,
                color: "default",
              };

              return (
                <Card key={topic._id} type="inner" style={{ borderRadius: 10 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: 12,
                      flexWrap: "wrap",
                    }}
                  >
                    <Title level={4} style={{ margin: 0, flex: 1 }}>
                      {topic.title}
                    </Title>
                    <Tag color={cat.color}>{cat.label}</Tag>
                  </div>

                  <Paragraph
                    type="secondary"
                    ellipsis={{ rows: 3 }}
                    style={{ marginTop: 10, marginBottom: 12, whiteSpace: "pre-wrap" }}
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
                    }}
                  >
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      <CalendarOutlined />{" "}
                      {topic.createdAt ? dayjs(topic.createdAt).format("DD/MM/YYYY HH:mm") : "—"}
                    </Text>

                    <Space>
                      <Button
                        icon={<EyeOutlined />}
                        onClick={() => navigate(`/forum/${topic._id}`)}
                      >
                        Xem chi tiết
                      </Button>
                      <Button icon={<EditOutlined />} onClick={() => openEdit(topic)}>
                        Chỉnh sửa
                      </Button>
                      <Popconfirm
                        title="Xóa chủ đề?"
                        description="Toàn bộ bình luận trong chủ đề này cũng sẽ bị xóa."
                        okText="Xóa"
                        cancelText="Hủy"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => handleDelete(topic._id)}
                      >
                        <Button danger icon={<DeleteOutlined />}>
                          Xóa
                        </Button>
                      </Popconfirm>
                    </Space>
                  </div>
                </Card>
              );
            })}
          </Space>
        )}
      </Card>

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
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Form.Item
            name="title"
            label="Tiêu đề"
            rules={[
              { required: true, whitespace: true, message: "Vui lòng nhập tiêu đề" },
              { max: 200, message: "Tiêu đề tối đa 200 ký tự" },
            ]}
          >
            <Input placeholder="Nhập tiêu đề chủ đề" maxLength={200} />
          </Form.Item>

          <Form.Item
            name="category"
            label="Danh mục"
            rules={[{ required: true, message: "Vui lòng chọn danh mục" }]}
          >
            <Select options={CATEGORY_OPTIONS} />
          </Form.Item>

          <Form.Item
            name="content"
            label="Nội dung"
            rules={[
              { required: true, whitespace: true, message: "Vui lòng nhập nội dung" },
              { max: 5000, message: "Nội dung tối đa 5000 ký tự" },
            ]}
          >
            <TextArea rows={5} maxLength={5000} showCount placeholder="Chia sẻ nội dung thảo luận..." />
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

export default ReaderTopics;
