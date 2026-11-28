
import { Layout } from "antd";
import { Outlet, useLocation } from "react-router-dom";

import Header from "./Header";
import HeaderAdmin from "./HeaderAdmin";
import Sidebar from "./Sidebar";

import useAuth from "../../hooks/useAuth";

const { Content } = Layout;

const MainLayout = () => {
  const { user } = useAuth();
  const location = useLocation();

  const isAdmin = user?.role === "admin";

  // Ẩn Sidebar tại trang Forum và trang chi tiết Forum
  const isForumPage =
    location.pathname === "/forum" ||
    location.pathname.startsWith("/forum/");

  return (
    <Layout
      style={{
        minHeight: "100vh",
        width: "100%",
        minWidth: 0,
        overflowX: "hidden",
      }}
    >
      {/* Header riêng cho Admin, Header chung cho Reader và Publisher */}
      {isAdmin ? <HeaderAdmin /> : <Header />}

      <Layout
        style={{
          minWidth: 0,
          flex: 1,
        }}
      >
        {/* Chỉ hiển thị Sidebar ngoài trang Forum */}
        {!isForumPage && <Sidebar />}

        <Content
          style={{
            padding: 24,
            background: "#f5f7fa",
            minHeight: "calc(100vh - 64px)",
            minWidth: 0,
            flex: 1,
            boxSizing: "border-box",
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default MainLayout;
