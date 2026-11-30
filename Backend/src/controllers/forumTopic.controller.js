const mongoose = require("mongoose");
const ForumTopic = require("../models/forumTopic.model");
const Comment = require("../models/comment.model");
const { successResponse, errorResponse } = require("../utils/apiResponse");

const VALID_CATEGORIES = ["Discussion", "Recommendation", "Question", "Other"];

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// ========================================
// FORUM TOPIC MANAGEMENT
// ========================================

// Lấy danh sách ForumTopic
const getAllForumTopics = async (req, res, next) => {
  try {
    const {
      search,
      category,
      userId,
      page = 1,
      limit = 10,
    } = req.query;

    const filter = {};

    // Tìm kiếm theo tiêu đề hoặc nội dung
    if (typeof search === "string" && search.trim()) {
      const keyword = escapeRegex(search.trim());
      filter.$or = [
        {
          title: {
            $regex: keyword,
            $options: "i",
          },
        },
        {
          content: {
            $regex: keyword,
            $options: "i",
          },
        },
      ];
    }

    // Lọc theo danh mục
    if (category) {
      if (!VALID_CATEGORIES.includes(category)) {
        return errorResponse(
          res,
          "Danh mục ForumTopic không hợp lệ",
          400,
        );
      }

      filter.category = category;
    }

    // Lọc theo người tạo
    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return errorResponse(res, "userId không hợp lệ", 400);
      }

      filter.userId = userId;
    }

    const pageNumber = Math.max(parseInt(page, 10) || 1, 1);

    const limitNumber = Math.min(
      Math.max(parseInt(limit, 10) || 10, 1),
      100,
    );

    const skip = (pageNumber - 1) * limitNumber;

    const [forumTopics, totalForumTopics] = await Promise.all([
      ForumTopic.find(filter)
        .populate("userId", "fullName email avatar role")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber),

      ForumTopic.countDocuments(filter),
    ]);

    return successResponse(
      res,
      "Lấy danh sách ForumTopic thành công",
      {
        forumTopics,
        pagination: {
          totalForumTopics,
          currentPage: pageNumber,
          totalPages: Math.ceil(totalForumTopics / limitNumber),
          limit: limitNumber,
        },
      },
    );
  } catch (error) {
    next(error);
  }
};

// Tạo ForumTopic
const createForumTopic = async (req, res, next) => {
  try {
    const { title, content, category } = req.body;

    if (typeof title !== "string" || !title.trim()) {
      return errorResponse(res, "Tiêu đề chủ đề không được để trống", 400);
    }

    if (title.trim().length > 200) {
      return errorResponse(res, "Tiêu đề không được vượt quá 200 ký tự", 400);
    }

    if (typeof content !== "string" || !content.trim()) {
      return errorResponse(res, "Nội dung chủ đề không được để trống", 400);
    }

    if (content.trim().length > 5000) {
      return errorResponse(res, "Nội dung không được vượt quá 5000 ký tự", 400);
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return errorResponse(res, "Danh mục chủ đề không hợp lệ", 400);
    }

    const topic = await ForumTopic.create({
      userId: req.user._id,
      title: title.trim(),
      content: content.trim(),
      category,
    });

    await topic.populate("userId", "fullName email avatar role");

    return successResponse(res, "Tạo chủ đề diễn đàn thành công", topic, 201);
  } catch (error) {
    next(error);
  }
};

// Cập nhật ForumTopic (chỉ chủ sở hữu)
const updateForumTopic = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, content, category } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "ForumTopic ID không hợp lệ", 400);
    }

    const forumTopic = await ForumTopic.findById(id);

    if (!forumTopic) {
      return errorResponse(res, "Không tìm thấy ForumTopic", 404);
    }

    if (forumTopic.userId.toString() !== req.user._id.toString()) {
      return errorResponse(
        res,
        "Bạn chỉ được chỉnh sửa chủ đề do mình tạo",
        403,
      );
    }

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        return errorResponse(res, "Tiêu đề chủ đề không được để trống", 400);
      }
      if (title.trim().length > 200) {
        return errorResponse(res, "Tiêu đề không được vượt quá 200 ký tự", 400);
      }
      forumTopic.title = title.trim();
    }

    if (content !== undefined) {
      if (typeof content !== "string" || !content.trim()) {
        return errorResponse(res, "Nội dung chủ đề không được để trống", 400);
      }
      if (content.trim().length > 5000) {
        return errorResponse(
          res,
          "Nội dung không được vượt quá 5000 ký tự",
          400,
        );
      }
      forumTopic.content = content.trim();
    }

    if (category !== undefined) {
      if (!VALID_CATEGORIES.includes(category)) {
        return errorResponse(res, "Danh mục chủ đề không hợp lệ", 400);
      }
      forumTopic.category = category;
    }

    await forumTopic.save();
    await forumTopic.populate("userId", "fullName email avatar role");

    return successResponse(
      res,
      "Cập nhật chủ đề diễn đàn thành công",
      forumTopic,
    );
  } catch (error) {
    next(error);
  }
};

// Xem chi tiết ForumTopic
const getForumTopicById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "ForumTopic ID không hợp lệ", 400);
    }

    const forumTopic = await ForumTopic.findById(id).populate(
      "userId",
      "fullName email avatar role",
    );

    if (!forumTopic) {
      return errorResponse(res, "Không tìm thấy ForumTopic", 404);
    }

    return successResponse(
      res,
      "Lấy thông tin ForumTopic thành công",
      forumTopic,
    );
  } catch (error) {
    next(error);
  }
};

// Xóa ForumTopic (Admin hoặc chủ sở hữu)
const deleteForumTopic = async (req, res, next) => {
  let session;

  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "ForumTopic ID không hợp lệ", 400);
    }

    const forumTopic = await ForumTopic.findById(id);

    if (!forumTopic) {
      return errorResponse(res, "Không tìm thấy ForumTopic", 404);
    }

    const isAdmin = req.user.role === "admin";
    const isOwner = forumTopic.userId.toString() === req.user._id.toString();

    if (!isAdmin && !isOwner) {
      return errorResponse(
        res,
        "Bạn không có quyền xóa chủ đề này",
        403,
      );
    }

    session = await mongoose.startSession();

    await session.withTransaction(async () => {
      // Xóa toàn bộ Comment thuộc ForumTopic
      await Comment.deleteMany(
        {
          targetType: "ForumTopic",
          targetId: forumTopic._id,
        },
        { session },
      );

      // Xóa ForumTopic
      await ForumTopic.deleteOne(
        {
          _id: forumTopic._id,
        },
        { session },
      );
    });

    return successResponse(
      res,
      "Xóa ForumTopic và toàn bộ Comment thành công",
      {
        id,
      },
    );
  } catch (error) {
    next(error);
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

module.exports = {
  getAllForumTopics,
  createForumTopic,
  updateForumTopic,
  getForumTopicById,
  deleteForumTopic,
};