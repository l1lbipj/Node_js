
import {
  Typography,
  Card,
  Descriptions,
  Tag,
  Space,
  Avatar,
} from "antd";

import {
  UserOutlined,
  MailOutlined,
} from "@ant-design/icons";

import useAuth from "../../hooks/useAuth";

const { Title, Text } = Typography;

const ReaderProfile = () => {
  const { user } = useAuth();

  const getRole = (role) => {
    switch (role) {
      case "reader":
        return {
          text: "Reader",
          color: "blue",
        };

      case "publisher":
        return {
          text: "Publisher",
          color: "purple",
        };

      case "admin":
        return {
          text: "Admin",
          color: "red",
        };

      default:
        return {
          text: "Chưa xác định",
          color: "default",
        };
    }
  };

  const role = getRole(user?.role);

  return (
    <Card>
      <Space
        align="center"
        size="middle"
        style={{ marginBottom: 24 }}
      >
        <UserOutlined style={{ fontSize: 24 }} />

        <Title level={3} style={{ margin: 0 }}>
          Hồ sơ cá nhân
        </Title>
      </Space>

      {/* AVATAR VÀ TÊN NGƯỜI DÙNG */}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 20,
          marginBottom: 24,
          flexWrap: "wrap",
        }}
      >
        <Avatar
          size={80}
          src={user?.avatar || undefined}
          icon={<UserOutlined />}
        />

        <div>
          <Title level={4} style={{ margin: 0 }}>
            {user?.fullName || "Chưa cập nhật họ tên"}
          </Title>

          <Text type="secondary">
            Thông tin tài khoản Book Nest
          </Text>

          <div style={{ marginTop: 8 }}>
            <Tag color={role.color}>
              {role.text}
            </Tag>
          </div>
        </div>
      </div>

      {/* THÔNG TIN TÀI KHOẢN */}

      <Descriptions bordered column={1}>
        <Descriptions.Item label="Họ và tên">
          {user?.fullName || "Chưa cập nhật"}
        </Descriptions.Item>

        <Descriptions.Item
          label={
            <Space>
              <MailOutlined />
              Email
            </Space>
          }
        >
          {user?.email || "Chưa cập nhật"}
        </Descriptions.Item>

        <Descriptions.Item label="Vai trò">
          <Tag color={role.color}>
            {role.text}
          </Tag>
        </Descriptions.Item>
      </Descriptions>
    </Card>
  );
};

export default ReaderProfile;
