const mongoose = require("mongoose");
const Comment = require("../models/comment.model");
const Review = require("../models/review.model");
const ForumTopic = require("../models/forumTopic.model");
const Report = require("../models/report.model");
const Publisher = require("../models/publisher.model");
const Book = require("../models/book.model");
const { successResponse, errorResponse } = require("../utils/apiResponse");
const countCharacters = require("../utils/countCharacters");

// ========================================
// HELPER FUNCTIONS
// ========================================

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Tạo lỗi HTTP để xử lý tập trung trong try/catch hoặc transaction
const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// Kiểm tra và chuẩn hóa dữ liệu chuỗi đầu vào
const validateTextField = (value, fieldName, maxLength = 2000) => {
  if (typeof value !== "string") {
    return { error: `${fieldName} phải là chuỗi` };
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return { error: `${fieldName} không được để trống` };
  }

  if (countCharacters(trimmed) > maxLength) {
    return { error: `${fieldName} không được vượt quá ${maxLength} ký tự` };
  }

  return { value: trimmed };
};

// Chuẩn hóa tham số phân trang
const getPaginationParams = (page = 1, limit = 10) => {
  const pageNumber = Math.max(parseInt(page, 10) || 1, 1);
  const limitNumber = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
  const skip = (pageNumber - 1) * limitNumber;

  return { pageNumber, limitNumber, skip };
};

// Xác định Model mục tiêu dựa trên targetType
const getTargetModel = (targetType) => {
  if (targetType === "Review") return Review;
  if (targetType === "ForumTopic") return ForumTopic;
  return null;
};

// Xóa Comment và toàn bộ Reply ở mọi cấp (Duyệt cây bằng Stack)
const deleteCommentTree = async (comment, session) => {
  const comments = await Comment.find({
    targetType: comment.targetType,
    targetId: comment.targetId,
  })
    .select("_id parentCommentId")
    .lean()
    .session(session);

  const childrenMap = new Map();

  comments.forEach((item) => {
    if (item.parentCommentId) {
      const parentId = item.parentCommentId.toString();
      if (!childrenMap.has(parentId)) {
        childrenMap.set(parentId, []);
      }
      childrenMap.get(parentId).push(item._id.toString());
    }
  });

  const idsToDelete = [];
  const stack = [comment._id.toString()];

  while (stack.length > 0) {
    const currentId = stack.pop();
    idsToDelete.push(currentId);

    const children = childrenMap.get(currentId) || [];
    children.forEach((childId) => {
      stack.push(childId);
    });
  }

  const result = await Comment.deleteMany(
    { _id: { $in: idsToDelete } },
    { session }
  );

  return result.deletedCount;
};

// Lấy thông tin Publisher và danh sách ID review thuộc sách của Publisher
const getPublisherContext = async (userId) => {
  const publisher = await Publisher.findOne({ userId }).select("_id").lean();
  if (!publisher) return null;

  const bookIds = await Book.find({ publisherId: publisher._id }).distinct("_id");
  const reviewIds = await Review.find({ bookId: { $in: bookIds } }).distinct("_id");

  return { publisher, bookIds, reviewIds };
};

// ========================================
// PUBLISHER CONTROLLERS
// ========================================

// Publisher xem mọi bình luận trên các review thuộc sách của mình (có phân trang)
const getPublisherComments = async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const context = await getPublisherContext(req.user._id);

    if (!context) {
      return errorResponse(res, "Tài khoản chưa có hồ sơ Publisher", 404);
    }

    const { pageNumber, limitNumber, skip } = getPaginationParams(page, limit);
    const filter = {
      targetType: "Review",
      targetId: { $in: context.reviewIds },
    };

    const [comments, totalComments] = await Promise.all([
      Comment.find(filter)
        .populate("userId", "fullName avatar role")
        .populate("parentCommentId", "content userId createdAt")
        .populate({
          path: "targetId",
          select: "bookId rating comment",
          populate: { path: "bookId", select: "title coverImage" },
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber)
        .lean(),
      Comment.countDocuments(filter),
    ]);

    return successResponse(res, "Lấy bình luận của Publisher thành công", {
      comments,
      pagination: {
        totalComments,
        currentPage: pageNumber,
        totalPages: Math.ceil(totalComments / limitNumber),
        limit: limitNumber,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Publisher trả lời một bình luận thuộc review của sách mình sở hữu
const createPublisherReply = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { content } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "Comment ID không hợp lệ", 400);
    }

    const { error: contentError, value: trimmedContent } = validateTextField(
      content,
      "Nội dung trả lời"
    );
    if (contentError) {
      return errorResponse(res, contentError, 400);
    }

    const [parent, context] = await Promise.all([
      Comment.findById(id).lean(),
      getPublisherContext(req.user._id),
    ]);

    if (!parent) {
      return errorResponse(res, "Không tìm thấy bình luận", 404);
    }

    if (!context) {
      return errorResponse(res, "Tài khoản chưa có hồ sơ Publisher", 404);
    }

    const isOwnedReview =
      parent.targetType === "Review" &&
      context.reviewIds.some(
        (reviewId) => reviewId.toString() === parent.targetId.toString()
      );

    if (!isOwnedReview) {
      return errorResponse(
        res,
        "Bạn chỉ được trả lời bình luận trên sách của mình",
        403
      );
    }

    const reply = await Comment.create({
      userId: req.user._id,
      targetType: parent.targetType,
      targetId: parent.targetId,
      parentCommentId: parent._id,
      content: trimmedContent,
    });

    await reply.populate("userId", "fullName avatar role");

    return successResponse(res, "Trả lời bình luận thành công", reply, 201);
  } catch (error) {
    next(error);
  }
};

// ========================================
// USER & PUBLIC CONTROLLERS
// ========================================

const createComment = async (req, res, next) => {
  try {
    const { targetType, targetId, content, parentCommentId } = req.body;
    const userId = req.user._id;

    const TargetModel = getTargetModel(targetType);
    if (!TargetModel) {
      return errorResponse(res, "Loại nội dung không hợp lệ", 400);
    }

    if (!targetId || !mongoose.Types.ObjectId.isValid(targetId)) {
      return errorResponse(res, "targetId không hợp lệ", 400);
    }

    const { error: contentError, value: trimmedContent } = validateTextField(
      content,
      "Nội dung bình luận"
    );
    if (contentError) {
      return errorResponse(res, contentError, 400);
    }

    const targetExists = await TargetModel.exists({ _id: targetId });
    if (!targetExists) {
      return errorResponse(res, "Nội dung được bình luận không tồn tại", 404);
    }

    let parentId = null;

    if (
      parentCommentId !== null &&
      parentCommentId !== undefined &&
      parentCommentId !== ""
    ) {
      if (!mongoose.Types.ObjectId.isValid(parentCommentId)) {
        return errorResponse(res, "parentCommentId không hợp lệ", 400);
      }

      const parentComment = await Comment.findById(parentCommentId)
        .select("targetType targetId")
        .lean();

      if (!parentComment) {
        return errorResponse(res, "Comment cha không tồn tại", 404);
      }

      if (
        parentComment.targetType !== targetType ||
        parentComment.targetId.toString() !== targetId.toString()
      ) {
        return errorResponse(res, "Comment cha không thuộc cùng nội dung", 400);
      }

      parentId = parentComment._id;
    }

    const newComment = await Comment.create({
      userId,
      targetType,
      targetId,
      parentCommentId: parentId,
      content: trimmedContent,
    });

    return successResponse(res, "Tạo bình luận thành công", newComment, 201);
  } catch (error) {
    next(error);
  }
};

const getCommentsByTarget = async (req, res, next) => {
  try {
    const { targetType, targetId } = req.params;

    const TargetModel = getTargetModel(targetType);
    if (!TargetModel) {
      return errorResponse(res, "Loại nội dung không hợp lệ", 400);
    }

    if (!mongoose.Types.ObjectId.isValid(targetId)) {
      return errorResponse(res, "targetId không hợp lệ", 400);
    }

    const targetExists = await TargetModel.exists({ _id: targetId });
    if (!targetExists) {
      return errorResponse(res, "Nội dung không tồn tại", 404);
    }

    // Sử dụng .lean() để trả về plain JS object, tối ưu tốc độ dựng cây
    const comments = await Comment.find({ targetType, targetId })
      .populate("userId", "fullName avatar")
      .sort({ createdAt: 1 })
      .lean();

    const commentMap = new Map();
    comments.forEach((comment) => {
      comment.replies = [];
      commentMap.set(comment._id.toString(), comment);
    });

    const rootComments = [];
    comments.forEach((comment) => {
      if (comment.parentCommentId) {
        const parentComment = commentMap.get(
          comment.parentCommentId.toString()
        );
        if (parentComment) {
          parentComment.replies.push(comment);
        } else {
          rootComments.push(comment);
        }
      } else {
        rootComments.push(comment);
      }
    });

    return successResponse(res, "Lấy danh sách bình luận thành công", {
      targetType,
      targetId,
      totalComments: comments.length,
      comments: rootComments,
    });
  } catch (error) {
    next(error);
  }
};

const getCommentById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "Comment ID không hợp lệ", 400);
    }

    const comment = await Comment.findById(id)
      .populate("userId", "fullName avatar")
      .populate("targetId")
      .populate("parentCommentId", "userId content createdAt")
      .lean();

    if (!comment) {
      return errorResponse(res, "Không tìm thấy bình luận", 404);
    }

    return successResponse(res, "Lấy thông tin bình luận thành công", comment);
  } catch (error) {
    next(error);
  }
};

const updateComment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { content } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "Comment ID không hợp lệ", 400);
    }

    const { error: contentError, value: trimmedContent } = validateTextField(
      content,
      "Nội dung bình luận"
    );
    if (contentError) {
      return errorResponse(res, contentError, 400);
    }

    const comment = await Comment.findById(id);
    if (!comment) {
      return errorResponse(res, "Không tìm thấy bình luận", 404);
    }

    if (comment.userId.toString() !== req.user._id.toString()) {
      return errorResponse(
        res,
        "Bạn chỉ được chỉnh sửa bình luận do mình tạo",
        403
      );
    }

    comment.content = trimmedContent;
    await comment.save();

    return successResponse(res, "Cập nhật bình luận thành công", comment);
  } catch (error) {
    next(error);
  }
};

const deleteComment = async (req, res, next) => {
  let session;

  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "Comment ID không hợp lệ", 400);
    }

    const comment = await Comment.findById(id)
      .select("_id userId targetType targetId")
      .lean();

    if (!comment) {
      return errorResponse(res, "Không tìm thấy bình luận", 404);
    }

    const isAdmin = req.user.role === "admin";
    const isOwner = comment.userId.toString() === req.user._id.toString();

    if (!isAdmin && !isOwner) {
      return errorResponse(res, "Bạn không có quyền xóa bình luận này", 403);
    }

    session = await mongoose.startSession();
    let deletedCount = 0;

    await session.withTransaction(async () => {
      deletedCount = await deleteCommentTree(comment, session);
    });

    return successResponse(
      res,
      "Xóa bình luận và toàn bộ phản hồi thành công",
      {
        id,
        deletedCount,
        message: "Đã xóa toàn bộ Comment cấp con",
      }
    );
  } catch (error) {
    next(error);
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

const createCommentReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "Comment ID không hợp lệ", 400);
    }

    const { error: reasonError, value: trimmedReason } = validateTextField(
      reason,
      "Lý do báo cáo"
    );
    if (reasonError) {
      return errorResponse(res, reasonError, 400);
    }

    const commentExists = await Comment.exists({ _id: id });
    if (!commentExists) {
      return errorResponse(res, "Không tìm thấy bình luận cần báo cáo", 404);
    }

    // Chặn gửi trùng báo cáo khi đã có báo cáo đang chờ xử lý
    const existingReport = await Report.exists({
      userId: req.user._id,
      targetType: "Comment",
      targetId: id,
      status: "pending",
    });

    if (existingReport) {
      return errorResponse(
        res,
        "Bạn đã báo cáo bình luận này và đang chờ xử lý",
        400
      );
    }

    const report = await Report.create({
      userId: req.user._id,
      targetType: "Comment",
      targetId: id,
      reason: trimmedReason,
    });

    return successResponse(
      res,
      "Gửi báo cáo bình luận thành công",
      report,
      201
    );
  } catch (error) {
    next(error);
  }
};

// ========================================
// ADMIN CONTROLLERS
// ========================================

const resolveCommentReport = async (req, res, next) => {
  let session;

  try {
    const { reportId } = req.params;
    const { decision } = req.body;

    if (req.user.role !== "admin") {
      return errorResponse(res, "Chỉ Admin mới được xử lý báo cáo", 403);
    }

    if (!mongoose.Types.ObjectId.isValid(reportId)) {
      return errorResponse(res, "Report ID không hợp lệ", 400);
    }

    if (!["resolved", "rejected"].includes(decision)) {
      return errorResponse(res, "Quyết định xử lý không hợp lệ", 400);
    }

    session = await mongoose.startSession();
    let updatedReport;

    await session.withTransaction(async () => {
      const report = await Report.findOne({
        _id: reportId,
        targetType: "Comment",
      }).session(session);

      if (!report) {
        throw createHttpError(404, "Không tìm thấy báo cáo bình luận");
      }

      if (report.status !== "pending") {
        throw createHttpError(400, "Báo cáo này đã được xử lý");
      }

      const comment = await Comment.findById(report.targetId)
        .select("_id targetType targetId")
        .lean()
        .session(session);

      // Nếu xác nhận vi phạm và bình luận vẫn còn tồn tại thì tiến hành xóa cây bình luận
      if (decision === "resolved" && comment) {
        await deleteCommentTree(comment, session);
      }

      report.adminId = req.user._id;
      report.status = decision;
      await report.save({ session });

      updatedReport = report;
    });

    return successResponse(
      res,
      decision === "resolved"
        ? "Đã xác nhận vi phạm và xử lý bình luận"
        : "Đã từ chối báo cáo bình luận",
      updatedReport
    );
  } catch (error) {
    if (error.statusCode) {
      return errorResponse(res, error.message, error.statusCode);
    }
    next(error);
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

// Admin lấy danh sách toàn bộ Comment
const getAllComments = async (req, res, next) => {
  try {
    if (req.user.role !== "admin") {
      return errorResponse(res, "Chỉ Admin mới có quyền truy cập", 403);
    }

    const {
      search,
      targetType,
      targetId,
      userId,
      page = 1,
      limit = 10,
    } = req.query;

    const filter = {};

    if (typeof search === "string" && search.trim()) {
      filter.content = {
        $regex: escapeRegex(search.trim()),
        $options: "i",
      };
    }

    if (targetType) {
      if (!["Review", "ForumTopic"].includes(targetType)) {
        return errorResponse(res, "Loại nội dung không hợp lệ", 400);
      }
      filter.targetType = targetType;
    }

    if (targetId) {
      if (!mongoose.Types.ObjectId.isValid(targetId)) {
        return errorResponse(res, "targetId không hợp lệ", 400);
      }
      filter.targetId = targetId;
    }

    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return errorResponse(res, "userId không hợp lệ", 400);
      }
      filter.userId = userId;
    }

    const { pageNumber, limitNumber, skip } = getPaginationParams(page, limit);

    const [comments, totalComments] = await Promise.all([
      Comment.find(filter)
        .populate("userId", "fullName email avatar role")
        .populate("parentCommentId", "content userId")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber)
        .lean(),
      Comment.countDocuments(filter),
    ]);

    return successResponse(res, "Lấy danh sách Comment thành công", {
      comments,
      pagination: {
        totalComments,
        currentPage: pageNumber,
        totalPages: Math.ceil(totalComments / limitNumber),
        limit: limitNumber,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Admin xem chi tiết Comment
const getAdminCommentById = async (req, res, next) => {
  try {
    if (req.user.role !== "admin") {
      return errorResponse(res, "Chỉ Admin mới có quyền truy cập", 403);
    }

    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "Comment ID không hợp lệ", 400);
    }

    const comment = await Comment.findById(id)
      .populate("userId", "fullName email avatar role")
      .populate("parentCommentId", "content userId createdAt")
      .populate("targetId")
      .lean();

    if (!comment) {
      return errorResponse(res, "Không tìm thấy Comment", 404);
    }

    return successResponse(res, "Lấy thông tin Comment thành công", comment);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPublisherComments,
  createPublisherReply,
  createComment,
  getCommentsByTarget,
  getCommentById,
  updateComment,
  deleteComment,
  createCommentReport,
  resolveCommentReport,
  getAllComments,
  getAdminCommentById,
};