const mongoose = require("mongoose");
const ActivityLog = require("../models/activityLog.model");
const User = require("../models/user.model");
const Book = require("../models/book.model");
const Review = require("../models/review.model");
const Comment = require("../models/comment.model");
const ForumTopic = require("../models/forumTopic.model");
const Report = require("../models/report.model");
const Publisher = require("../models/publisher.model");
const PublisherApplication = require("../models/publisherApplication.model");

const actionByMethod = {
  POST: "CREATE",
  PUT: "UPDATE",
  PATCH: "UPDATE",
  DELETE: "DELETE",
};

const entityTypeByRoute = {
  users: "user",
  books: "book",
  reviews: "review",
  comments: "comment",
  "forum-topics": "forumTopic",
  reports: "report",
  publishers: "publisher",
  "publisher-applications": "publisher",
};

const entityDetailsByRoute = {
  users: {
    model: User,
    fields: ["fullName"],
    label: "người dùng",
  },
  books: {
    model: Book,
    fields: ["title"],
    label: "sách",
  },
  reviews: {
    model: Review,
    fields: ["comment"],
    label: "đánh giá",
  },
  comments: {
    model: Comment,
    fields: ["content"],
    label: "bình luận",
  },
  "forum-topics": {
    model: ForumTopic,
    fields: ["title"],
    label: "chủ đề diễn đàn",
  },
  reports: {
    model: Report,
    fields: ["reason"],
    label: "báo cáo",
  },
  publishers: {
    model: Publisher,
    fields: ["name"],
    label: "nhà xuất bản",
  },
  "publisher-applications": {
    model: PublisherApplication,
    fields: ["publisherName", "fullName"],
    label: "hồ sơ đăng ký nhà xuất bản",
  },
};

const actionLabels = {
  CREATE: "tạo",
  UPDATE: "cập nhật",
  DELETE: "xóa",
};

const getTargetName = (source, fields) => {
  for (const field of fields) {
    const value = source?.[field];

    if (typeof value === "string" && value.trim()) {
      return value.trim().replace(/\s+/g, " ").slice(0, 120);
    }
  }

  return "";
};

const activityLogMiddleware = (req, res, next) => {
  const action = actionByMethod[req.method];
  const pathSegments = req.path.split("/").filter(Boolean);
  const routeName = pathSegments[1];
  const isCommentReport =
    routeName === "comments" && pathSegments[3] === "report";
  const entityDetails = entityDetailsByRoute[routeName];

  if (!action || pathSegments[0] !== "api" || routeName === "activity-logs") {
    return next();
  }

  const targetId = pathSegments[2];
  const shouldLoadTarget =
    entityDetails &&
    (action !== "CREATE" || isCommentReport) &&
    mongoose.Types.ObjectId.isValid(targetId);
  const targetPromise = shouldLoadTarget
    ? entityDetails.model
        .findById(targetId)
        .select(entityDetails.fields.join(" "))
        .lean()
        .exec()
        .catch((error) => {
          console.error("Resolve Activity Log Target Error:", error);
          return null;
        })
    : Promise.resolve(null);

  res.once("finish", () => {
    if (res.statusCode < 200 || res.statusCode >= 300 || !req.user) {
      return;
    }

    const entityType =
      isCommentReport
        ? "report"
        : entityTypeByRoute[routeName] || "system";

    const targetLabel = entityDetails?.label;
    const bodyTargetName =
      !isCommentReport && entityDetails
        ? getTargetName(req.body, entityDetails.fields)
        : "";

    const saveActivityLog = async () => {
      try {
        const target = await targetPromise;
        const targetName = isCommentReport
          ? getTargetName(target, entityDetails.fields)
          : bodyTargetName || getTargetName(target, entityDetails?.fields || []);
        const actorName = getTargetName(req.user, ["fullName"]) || "Người dùng";
        const actionLabel = actionLabels[action] || "thực hiện";
        const subject = isCommentReport
          ? "báo cáo cho bình luận"
          : targetLabel || "hoạt động hệ thống";
        const description = `${actorName} đã ${actionLabel} ${subject}${
          targetName ? ` "${targetName}"` : ""
        }`;

        await ActivityLog.create({
          userId: req.user._id,
          action,
          entityType,
          description,
          ipAddress: req.ip,
        });
      } catch (error) {
        console.error("Create Activity Log Error:", error);
      }
    };

    saveActivityLog();
  });

  return next();
};

module.exports = activityLogMiddleware;
