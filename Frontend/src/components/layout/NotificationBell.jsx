
import { useCallback, useEffect, useState } from "react";

import {
  Badge,
  Button,
  Popover,
  List,
  Typography,
  Spin,
  Tooltip,
  Space,
  message,
} from "antd";

import {
  BellOutlined,
  CheckOutlined,
  DeleteOutlined,
  MessageOutlined,
  StarOutlined,
  CommentOutlined,
  TeamOutlined,
  SettingOutlined,
  BookOutlined,
  ReloadOutlined,
} from "@ant-design/icons";

import { useNavigate } from "react-router-dom";
import notificationService from "../../services/notificationService";

const { Text } = Typography;

const NotificationBell = () => {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const [error, setError] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // ========================================
  // XỬ LÝ DỮ LIỆU API
  // ========================================

  const getNotificationList = (response) => {
    const candidates = [
      response?.data?.notifications,
      response?.notifications,
      response?.data?.data?.notifications,
    ];

    return candidates.find(Array.isArray) || [];
  };

  const getUnreadValue = (response) => {
    const count =
      response?.data?.count ??
      response?.count ??
      response?.data?.data?.count;

    const value = Number(count);

    return Number.isFinite(value)
      ? Math.max(0, value)
      : 0;
  };

  // ========================================
  // LẤY DANH SÁCH VÀ SỐ THÔNG BÁO
  // ========================================

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);

      const [listResponse, countResponse] = await Promise.all([
        notificationService.getMyNotifications({
          page: 1,
          limit: 20,
        }),
        notificationService.getUnreadCount(),
      ]);

      setNotifications(getNotificationList(listResponse));
      setUnreadCount(getUnreadValue(countResponse));
      setNow(Date.now());
    } catch (err) {
      console.error("Lỗi tải thông báo:", err);

      setError(true);

      // Không xóa dữ liệu cũ nếu API tạm thời lỗi.
    } finally {
      setLoading(false);
    }
  }, []);

  // ========================================
  // TỰ ĐỘNG CẬP NHẬT
  // ========================================

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      fetchNotifications();
    }, 0);

    const interval = setInterval(() => {
      fetchNotifications();
    }, 30000);

    return () => {
      window.clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [fetchNotifications]);

  // ========================================
  // MỞ / ĐÓNG POPUP
  // ========================================

  const handleOpenChange = (visible) => {
    if (visible) {
      setNow(Date.now());
    }
    setOpen(visible);
  };

  // ========================================
  // ĐÁNH DẤU MỘT THÔNG BÁO ĐÃ ĐỌC
  // ========================================

  const handleMarkAsRead = async (notificationId) => {
    const target = notifications.find(
      (item) => item._id === notificationId
    );

    if (!target || target.isRead) {
      return true;
    }

    try {
      await notificationService.markAsRead(notificationId);

      setNotifications((previous) =>
        previous.map((item) =>
          item._id === notificationId
            ? { ...item, isRead: true }
            : item
        )
      );

      setUnreadCount((previous) =>
        Math.max(0, previous - 1)
      );

      return true;
    } catch (err) {
      console.error("Lỗi cập nhật thông báo:", err);
      message.error("Không thể cập nhật thông báo.");

      return false;
    }
  };

  // ========================================
  // ĐÁNH DẤU TẤT CẢ ĐÃ ĐỌC
  // ========================================

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0 || markingAll) return;

    try {
      setMarkingAll(true);

      await notificationService.markAllAsRead();

      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          isRead: true,
        }))
      );

      setUnreadCount(0);

      message.success("Đã đánh dấu tất cả là đã đọc.");
    } catch (err) {
      console.error("Lỗi cập nhật thông báo:", err);
      message.error("Không thể cập nhật thông báo.");
    } finally {
      setMarkingAll(false);
    }
  };

  // ========================================
  // XÓA THÔNG BÁO
  // ========================================

  const handleDelete = async (notificationId) => {
    if (processingId) return;

    const target = notifications.find(
      (item) => item._id === notificationId
    );

    if (!target) return;

    try {
      setProcessingId(notificationId);

      await notificationService.deleteNotification(
        notificationId
      );

      setNotifications((previous) =>
        previous.filter(
          (item) => item._id !== notificationId
        )
      );

      if (!target.isRead) {
        setUnreadCount((previous) =>
          Math.max(0, previous - 1)
        );
      }

      message.success("Đã xóa thông báo.");
    } catch (err) {
      console.error("Lỗi xóa thông báo:", err);
      message.error("Không thể xóa thông báo.");
    } finally {
      setProcessingId(null);
    }
  };

  // ========================================
  // NHẤN VÀO THÔNG BÁO
  // ========================================

  const handleNotificationClick = async (item) => {
    if (processingId) return;

    if (!item.isRead) {
      setProcessingId(item._id);

      const success = await handleMarkAsRead(item._id);

      setProcessingId(null);

      if (!success) return;
    }

    setOpen(false);

    if (item.link) {
      navigate(item.link);
    }
  };

  // ========================================
  // ICON THEO LOẠI THÔNG BÁO
  // ========================================

  const getNotificationIcon = (type) => {
    const icons = {
      system: <SettingOutlined />,
      review: <StarOutlined />,
      comment: <CommentOutlined />,
      reply: <MessageOutlined />,
      forum: <TeamOutlined />,
      publisher: <BookOutlined />,
    };

    return icons[type] || <BellOutlined />;
  };

  // ========================================
  // ĐỊNH DẠNG THỜI GIAN
  // ========================================

  const formatTime = (date) => {
    if (!date) return "";

    const createdAt = new Date(date);

    if (Number.isNaN(createdAt.getTime())) {
      return "";
    }

    const diff = now - createdAt.getTime();

    if (diff < 0) {
      return createdAt.toLocaleString("vi-VN");
    }

    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "Vừa xong";
    if (minutes < 60) return `${minutes} phút trước`;
    if (hours < 24) return `${hours} giờ trước`;
    if (days < 7) return `${days} ngày trước`;

    return createdAt.toLocaleDateString("vi-VN");
  };

  // ========================================
  // GIAO DIỆN POPUP
  // ========================================

  const popupContent = (
    <div
      style={{
        width: 350,
        maxWidth: "calc(100vw - 40px)",
      }}
    >
      {/* TIÊU ĐỀ */}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingBottom: 12,
          borderBottom: "1px solid #f0f0f0",
          gap: 8,
        }}
      >
        <Space>
          <Text strong style={{ fontSize: 16 }}>
            Thông báo
          </Text>

          {unreadCount > 0 && (
            <Badge count={unreadCount} />
          )}
        </Space>

        <Space size={4}>
          <Tooltip title="Làm mới">
            <Button
              type="text"
              size="small"
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={fetchNotifications}
            />
          </Tooltip>

          {unreadCount > 0 && (
            <Button
              type="link"
              size="small"
              icon={<CheckOutlined />}
              loading={markingAll}
              onClick={handleMarkAllAsRead}
            >
              Đọc tất cả
            </Button>
          )}
        </Space>
      </div>

      {/* DANH SÁCH */}

      <div
        style={{
          maxHeight: 400,
          overflowY: "auto",
        }}
      >
        {loading && notifications.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: 30,
            }}
          >
            <Spin />

            <div style={{ marginTop: 10 }}>
              <Text type="secondary">
                Đang tải thông báo...
              </Text>
            </div>
          </div>
        ) : error && notifications.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "30px 15px",
            }}
          >
            <BellOutlined
              style={{
                fontSize: 32,
                color: "#bfbfbf",
              }}
            />

            <div style={{ marginTop: 10 }}>
              <Text type="secondary">
                Không thể tải thông báo.
              </Text>
            </div>

            <Button
              type="link"
              onClick={fetchNotifications}
            >
              Thử lại
            </Button>
          </div>
        ) : notifications.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "35px 15px",
            }}
          >
            <BellOutlined
              style={{
                fontSize: 32,
                color: "#bfbfbf",
              }}
            />

            <div style={{ marginTop: 10 }}>
              <Text type="secondary">
                Bạn chưa có thông báo nào.
              </Text>
            </div>
          </div>
        ) : (
          <List
            dataSource={notifications}
            split
            renderItem={(item) => (
              <List.Item
                style={{
                  padding: "12px 5px",
                  background: item.isRead
                    ? "#fff"
                    : "#f0f7ff",
                  cursor: "pointer",
                  opacity:
                    processingId === item._id ? 0.6 : 1,
                }}
                onClick={() =>
                  handleNotificationClick(item)
                }
                actions={[
                  <Tooltip
                    title="Xóa thông báo"
                    key="delete"
                  >
                    <Button
                      type="text"
                      size="small"
                      danger
                      loading={processingId === item._id}
                      icon={<DeleteOutlined />}
                      onClick={(event) => {
                        event.stopPropagation();
                        handleDelete(item._id);
                      }}
                    />
                  </Tooltip>,
                ]}
              >
                <List.Item.Meta
                  avatar={
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: "50%",
                        background: item.isRead
                          ? "#f5f5f5"
                          : "#e6f4ff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 17,
                        color: "#1677ff",
                      }}
                    >
                      {getNotificationIcon(item.type)}
                    </div>
                  }
                  title={
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <Text
                        strong={!item.isRead}
                        style={{ fontSize: 13 }}
                      >
                        {item.title || "Thông báo"}
                      </Text>

                      {!item.isRead && (
                        <Badge status="processing" />
                      )}
                    </div>
                  }
                  description={
                    <div>
                      <Text
                        type="secondary"
                        style={{
                          fontSize: 12,
                          display: "block",
                          whiteSpace: "normal",
                        }}
                      >
                        {item.message || ""}
                      </Text>

                      <Text
                        type="secondary"
                        style={{
                          fontSize: 11,
                          display: "block",
                          marginTop: 5,
                        }}
                      >
                        {formatTime(item.createdAt)}
                      </Text>
                    </div>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </div>
    </div>
  );

  // ========================================
  // CHUÔNG THÔNG BÁO
  // ========================================

  return (
    <Popover
      content={popupContent}
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={handleOpenChange}
      arrow={false}
    >
      <Tooltip title="Thông báo">
        <Button
          type="text"
          shape="circle"
          size="large"
          icon={
            <Badge
              count={unreadCount}
              overflowCount={99}
              size="small"
            >
              <BellOutlined
                style={{
                  fontSize: 21,
                  color: "#333",
                }}
              />
            </Badge>
          }
          aria-label={`Thông báo chưa đọc: ${unreadCount}`}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        />
      </Tooltip>
    </Popover>
  );
};

export default NotificationBell;
