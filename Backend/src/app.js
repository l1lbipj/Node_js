const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const requestLogger = require("./middlewares/requestLogger");
const activityLogMiddleware = require("./middlewares/activityLog.middleware");
const notFound = require("./middlewares/notFound");
const errorHandler = require("./middlewares/errorHandler");
const apiResponse = require("./utils/apiResponse");
const app = express();

// Routes
const commentRoutes = require("./routes/comment.routes");
const bookRoutes = require("./routes/book.routes");
const authRoutes = require("./routes/auth.routes");
const reviewRoutes = require("./routes/review.routes");
const userRoutes = require("./routes/user.routes");
const publisherRoutes = require("./routes/publisher.routes");
const reportRoutes = require("./routes/report.routes");
const forumTopicRoutes = require("./routes/forumTopic.routes");
const activityLogRoutes = require("./routes/activityLog.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const notificationRoutes = require("./routes/notification.routes");
const publisherApplicationRoutes = require("./routes/publisherApplication.routes");

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
const allowedOrigins = [
  `http://localhost:${process.env.PORT_FRONTEND || 5173}`,
  "http://localhost:5173",
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Cho phép request không có Origin (server-to-server, health checks...)
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        (process.env.NODE_ENV !== "production" &&
          /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))
      ) {
        return callback(null, true);
      }

      return callback(new Error("Origin không được phép truy cập"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);
app.use(activityLogMiddleware);

// Health check
app.get("/api/health", (req, res) => {
  return apiResponse.successResponse(
    res,
    "Book Review & Publisher Portal API is running",
    null,
  );
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/books", bookRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/users", userRoutes);
app.use("/api/publishers", publisherRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/forum-topics", forumTopicRoutes);
app.use("/api/activity-logs", activityLogRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/publisher-applications", publisherApplicationRoutes);

// Error handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;
