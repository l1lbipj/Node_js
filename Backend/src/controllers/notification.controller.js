const mongoose = require("mongoose");
const Notification = require("../models/notification.model");
const { successResponse, errorResponse } = require("../utils/apiResponse");

const getMyNotifications = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const currentPage = Math.max(parseInt(page, 10) || 1, 1);
    const pageLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const skip = (currentPage - 1) * pageLimit;

    const filter = { userId: req.user._id };

    const [notifications, totalNotifications] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageLimit),
      Notification.countDocuments(filter),
    ]);

    return successResponse(res, "Lấy danh sách thông báo thành công", {
      notifications,
      pagination: {
        totalNotifications,
        currentPage,
        totalPages: Math.ceil(totalNotifications / pageLimit),
        limit: pageLimit,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getUnreadCount = async (req, res, next) => {
  try {
    const count = await Notification.countDocuments({
      userId: req.user._id,
      isRead: false,
    });

    return successResponse(res, "Lấy số lượng thông báo chưa đọc thành công", {
      count,
    });
  } catch (error) {
    next(error);
  }
};

const markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "ID thông báo không hợp lệ", 400);
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      { $set: { isRead: true } },
      { new: true },
    );

    if (!notification) {
      return errorResponse(res, "Không tìm thấy thông báo", 404);
    }

    return successResponse(res, "Đã đánh dấu thông báo đã đọc", notification);
  } catch (error) {
    next(error);
  }
};

const markAllAsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { userId: req.user._id, isRead: false },
      { $set: { isRead: true } },
    );

    return successResponse(res, "Đã đánh dấu tất cả thông báo là đã đọc", null);
  } catch (error) {
    next(error);
  }
};

const deleteNotification = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "ID thông báo không hợp lệ", 400);
    }

    const deleted = await Notification.findOneAndDelete({
      _id: id,
      userId: req.user._id,
    });

    if (!deleted) {
      return errorResponse(res, "Không tìm thấy thông báo", 404);
    }

    return successResponse(res, "Xóa thông báo thành công", { id });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
