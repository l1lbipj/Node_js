
import { useEffect, useState } from "react";
import {
  Avatar,
  Button,
  Dropdown,
  Input,
  Space,
  Typography,
  AutoComplete,
  Spin,
} from "antd";

import {
  BookOutlined,
  SearchOutlined,
  MenuOutlined,
  CloseOutlined,
  UserOutlined,
  LogoutOutlined,
  DownOutlined,
} from "@ant-design/icons";

import {
  Link,
  useNavigate,
  useLocation,
} from "react-router-dom";

import useAuth from "../../hooks/useAuth";
import bookService from "../../services/bookService";
import NotificationBell from "./NotificationBell";
import "../../styles/header.css";

const { Text } = Typography;

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const {
    user,
    logout,
    isAuthenticated,
  } = useAuth();

  const [searchValue, setSearchValue] = useState("");
  const [allBooks, setAllBooks] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loadingBooks, setLoadingBooks] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // ==============================
  // VAI TRÒ NGƯỜI DÙNG
  // ==============================

  const roleLabels = {
    admin: "Quản trị viên",
    publisher: "Nhà xuất bản",
    reader: "Độc giả",
  };

  const currentRole = roleLabels[user?.role] || "Người dùng";

  // ==============================
  // MENU ĐIỀU HƯỚNG
  // ==============================

  const navigationItems = [
    { label: "Trang chủ", href: "/" },
    { label: "Khám phá sách", href: "/books" },
    ...(isAuthenticated
      ? [{ label: "Diễn đàn", href: "/forum" }]
      : []),
  ];

  const isActiveLink = (href) => {
    if (href === "/") {
      return location.pathname === "/" && !location.hash;
    }

    if (href.startsWith("/#")) {
      return (
        location.pathname === "/" &&
        location.hash === href.substring(1)
      );
    }

    if (href === "/forum") {
      return (
        location.pathname === "/forum" ||
        location.pathname.startsWith("/forum/")
      );
    }

    return location.pathname === href;
  };

  const closeMenu = () => {
    setMenuOpen(false);
  };

  // Đóng menu mobile khi chuyển trang
  useEffect(() => {
    const timer = window.setTimeout(closeMenu, 0);
    return () => window.clearTimeout(timer);
  }, [location.pathname]);

  // ==============================
  // LẤY TOÀN BỘ DANH SÁCH SÁCH
  // ==============================

  useEffect(() => {
    let isActive = true;

    const fetchBooks = async () => {
      try {
        setLoadingBooks(true);

        const result = await bookService.getAllBooks();

        if (!isActive) return;

        const books = Array.isArray(result?.data)
          ? result.data
          : [];

        setAllBooks(books);
      } catch (error) {
        if (isActive) {
          console.error("Lỗi tải danh sách sách:", error);
          setAllBooks([]);
        }
      } finally {
        if (isActive) {
          setLoadingBooks(false);
        }
      }
    };

    fetchBooks();

    return () => {
      isActive = false;
    };
  }, []);

  // ==============================
  // ĐIỀU HƯỚNG DASHBOARD
  // ==============================

  const dashboardByRole = {
    admin: "/admin",
    publisher: "/publisher",
    reader: "/reader",
  };

  const handleGoToDashboard = () => {
    const destination = dashboardByRole[user?.role];

    if (destination) {
      closeMenu();
      navigate(destination);
    }
  };

  // ==============================
  // TÌM KIẾM TOÀN BỘ
  // ==============================

  const handleSearch = (value = searchValue) => {
    const keyword = value.trim();

    if (!keyword) return;

    closeMenu();
    setSuggestions([]);

    navigate(
      `/books?keyword=${encodeURIComponent(keyword)}`
    );
  };

  // ==============================
  // LẤY THÔNG TIN SÁCH
  // ==============================

  const getBookId = (book) => {
    return book?._id || book?.id;
  };

  const getBookTitle = (book) => {
    return book?.title || "Chưa có tên sách";
  };

  const getBookAuthor = (author) => {
    if (Array.isArray(author)) {
      return author
        .map((item) =>
          typeof item === "string"
            ? item
            : item?.name || ""
        )
        .filter(Boolean)
        .join(", ") || "Đang cập nhật";
    }

    if (typeof author === "object" && author !== null) {
      return author.name || "Đang cập nhật";
    }

    return author || "Đang cập nhật";
  };

  const getBookCover = (book) => {
    return book?.coverImage || "";
  };

  // ==============================
  // TÌM KIẾM GỢI Ý
  // ==============================

  useEffect(() => {
    const keyword = searchValue.trim().toLowerCase();

    if (keyword.length < 2) {
      return undefined;
    }

    const timer = setTimeout(() => {
      const matchedBooks = allBooks.filter((book) => {
        const title = (book.title || "").toLowerCase();

        const author = getBookAuthor(book.author)
          .toLowerCase();

        return (
          title.includes(keyword) ||
          author.includes(keyword)
        );
      });

      setSuggestions(matchedBooks.slice(0, 8));
    }, 300);

    return () => clearTimeout(timer);
  }, [searchValue, allBooks]);

  // ==============================
  // CHỌN SÁCH
  // ==============================

  const handleSelectBook = (bookId) => {
    if (!bookId) return;

    setSearchValue("");
    setSuggestions([]);
    closeMenu();

    navigate(`/books/${bookId}`);
  };

  // ==============================
  // TẠO DANH SÁCH GỢI Ý
  // ==============================

  const suggestionOptions = suggestions
    .filter((book) => getBookId(book))
    .map((book) => ({
      value: String(getBookId(book)),
      label: (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "6px 0",
            minWidth: 0,
          }}
        >
          {getBookCover(book) ? (
            <img
              src={getBookCover(book)}
              alt={getBookTitle(book)}
              style={{
                width: 46,
                height: 62,
                objectFit: "cover",
                borderRadius: 5,
                flexShrink: 0,
              }}
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <div
              style={{
                width: 46,
                height: 62,
                borderRadius: 5,
                background: "#f0f0f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <BookOutlined
                style={{
                  fontSize: 22,
                  color: "#999",
                }}
              />
            </div>
          )}

          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontWeight: 600,
                fontSize: 13,
                color: "#262626",
                whiteSpace: "normal",
                lineHeight: 1.5,
              }}
            >
              {getBookTitle(book)}
            </div>

            <div
              style={{
                fontSize: 12,
                color: "#888",
                marginTop: 4,
                whiteSpace: "normal",
              }}
            >
              Tác giả: {getBookAuthor(book.author)}
            </div>
          </div>
        </div>
      ),
    }));

  // ==============================
  // Ô TÌM KIẾM DÙNG CHUNG
  // ==============================

  const renderSearch = (className = "") => (
    <div className={className}>
      <AutoComplete
        value={searchValue}
        options={suggestionOptions}
        onChange={(value) => {
          setSearchValue(value);
          if (!value || value.trim().length < 2) {
            setSuggestions([]);
          }
        }}
        onSelect={handleSelectBook}
        filterOption={false}
        notFoundContent={
          loadingBooks ? (
            <div
              style={{
                textAlign: "center",
                padding: 12,
              }}
            >
              <Spin size="small" />
              <span style={{ marginLeft: 8 }}>
                Đang tải danh sách sách...
              </span>
            </div>
          ) : searchValue.trim().length >= 2 ? (
            "Không tìm thấy sách phù hợp"
          ) : null
        }
        style={{ width: "100%" }}
        popupMatchSelectWidth={true}
        listHeight={350}
      >
        <Input
          placeholder="Tìm kiếm sách, tác giả..."
          prefix={<SearchOutlined />}
          allowClear
          onPressEnter={() => handleSearch()}
        />
      </AutoComplete>
    </div>
  );

  // ==============================
  // ĐĂNG XUẤT
  // ==============================

  const handleLogout = async () => {
    try {
      await logout();

      closeMenu();
      navigate("/");
    } catch (error) {
      console.error("Lỗi đăng xuất:", error);
    }
  };

  // ==============================
  // MENU TÀI KHOẢN
  // ==============================

  const accountMenuItems = [
    {
      key: "dashboard",
      label: "Trang quản lý",
      icon: <UserOutlined />,
      onClick: handleGoToDashboard,
    },
    {
      type: "divider",
    },
    {
      key: "logout",
      label: "Đăng xuất",
      icon: <LogoutOutlined />,
      danger: true,
      onClick: handleLogout,
    },
  ];

  // ==============================
  // GIAO DIỆN
  // ==============================

  return (
    <header className="site-header">
      <div className="header-container">

        {/* LOGO */}

        <Link
          to="/"
          className="header-logo"
          onClick={closeMenu}
        >
          <span className="logo-icon">
            <BookOutlined />
          </span>

          <span className="logo-text">
            Book <strong>Nest</strong>
          </span>
        </Link>

        {/* DESKTOP NAVIGATION */}

        <nav className="desktop-navigation">
          {navigationItems.map((item) => (
            <Link
              key={item.label}
              to={item.href}
              className={`navigation-link ${
                isActiveLink(item.href) ? "active" : ""
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* DESKTOP SEARCH */}

        {renderSearch("header-search")}

        {/* AUTHENTICATION */}

        <div className="header-actions">
          {isAuthenticated && user ? (
            <>
              <NotificationBell />

              <Dropdown
                menu={{
                  items: accountMenuItems,
                }}
                trigger={["click"]}
                placement="bottomRight"
              >
                <Button
                  type="text"
                  className="user-profile-button"
                >
                  <Space size={10} align="center">
                    <Avatar
                      src={user?.avatar || undefined}
                      icon={<UserOutlined />}
                      size={40}
                    />

                    <div className="user-info">
                      <Text strong className="user-fullname">
                        {user?.fullName || "Người dùng"}
                      </Text>

                      <Text
                        type="secondary"
                        style={{
                          fontSize: 12,
                          lineHeight: 1.4,
                        }}
                      >
                        {currentRole}
                      </Text>
                    </div>

                    <DownOutlined style={{ fontSize: 12 }} />
                  </Space>
                </Button>
              </Dropdown>
            </>
          ) : (
            <Space className="auth-buttons">
              <Button onClick={() => navigate("/login")}>
                Đăng nhập
              </Button>

              <Button
                type="primary"
                onClick={() => navigate("/register")}
              >
                Đăng ký
              </Button>
            </Space>
          )}
        </div>

        {/* MOBILE MENU BUTTON */}

        <Button
          type="text"
          className="mobile-menu-button"
          icon={
            menuOpen ? <CloseOutlined /> : <MenuOutlined />
          }
          onClick={() =>
            setMenuOpen((previous) => !previous)
          }
          aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
        />
      </div>

      {/* MOBILE NAVIGATION */}

      {menuOpen && (
        <div className="mobile-navigation">
          <nav className="mobile-navigation-links">
            {navigationItems.map((item) => (
              <Link
                key={item.label}
                to={item.href}
                className={`navigation-link ${
                  isActiveLink(item.href) ? "active" : ""
                }`}
                onClick={closeMenu}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* MOBILE SEARCH */}

          {renderSearch("mobile-search")}

          {/* MOBILE ACCOUNT */}

          {isAuthenticated && user ? (
            <div className="mobile-user-actions">
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-start",
                  padding: "8px 0",
                }}
              >
                <NotificationBell />
              </div>

              <div
                style={{
                  textAlign: "center",
                  padding: "8px 0",
                }}
              >
                <Text strong>
                  {user?.fullName || "Người dùng"}
                </Text>

                <br />

                <Text type="secondary">
                  {currentRole}
                </Text>
              </div>

              <Button
                block
                icon={<UserOutlined />}
                onClick={handleGoToDashboard}
              >
                Trang quản lý
              </Button>

              <Button
                block
                danger
                icon={<LogoutOutlined />}
                onClick={handleLogout}
              >
                Đăng xuất
              </Button>
            </div>
          ) : (
            <div className="mobile-auth-actions">
              <Button
                block
                onClick={() => {
                  closeMenu();
                  navigate("/login");
                }}
              >
                Đăng nhập
              </Button>

              <Button
                block
                type="primary"
                onClick={() => {
                  closeMenu();
                  navigate("/register");
                }}
              >
                Đăng ký
              </Button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};

export default Header;
