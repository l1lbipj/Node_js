const mongoose = require("mongoose");
const PublisherApplication = require("../models/publisherApplication.model");
const Publisher = require("../models/publisher.model");
const User = require("../models/user.model");
const Notification = require("../models/notification.model");
const { successResponse, errorResponse } = require("../utils/apiResponse");

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// Reader gửi đơn đăng ký Publisher
const createPublisherApplication = async (req, res, next) => {
  try {
    if (req.user.role !== "reader") {
      return errorResponse(
        res,
        "Chỉ tài khoản Reader mới có thể gửi đơn đăng ký Publisher",
        403,
      );
    }

    const { phone, publisherName, address, reason } = req.body;

    if (
      typeof phone !== "string" ||
      typeof publisherName !== "string" ||
      typeof address !== "string" ||
      typeof reason !== "string"
    ) {
      return errorResponse(res, "Thông tin đơn đăng ký không hợp lệ", 400);
    }

    const trimmedPhone = phone.trim();
    const trimmedName = publisherName.trim();
    const trimmedAddress = address.trim();
    const trimmedReason = reason.trim();

    if (!trimmedPhone || !trimmedName || !trimmedAddress || !trimmedReason) {
      return errorResponse(res, "Vui lòng nhập đầy đủ thông tin đăng ký", 400);
    }

    if (!/^\d{10,11}$/.test(trimmedPhone)) {
      return errorResponse(res, "Số điện thoại phải có 10-11 chữ số", 400);
    }

    if (trimmedName.length > 150) {
      return errorResponse(
        res,
        "Tên nhà xuất bản không được vượt quá 150 ký tự",
        400,
      );
    }

    if (trimmedAddress.length > 500) {
      return errorResponse(res, "Địa chỉ không được vượt quá 500 ký tự", 400);
    }

    if (trimmedReason.length > 2000) {
      return errorResponse(res, "Lý do không được vượt quá 2000 ký tự", 400);
    }

    const existingPublisher = await Publisher.findOne({
      $or: [
        { userId: req.user._id },
        { email: req.user.email },
        { phone: trimmedPhone },
      ],
    });

    if (existingPublisher) {
      return errorResponse(
        res,
        "Tài khoản, email hoặc số điện thoại đã được liên kết với một nhà xuất bản",
        409,
      );
    }

    const activeApplication = await PublisherApplication.findOne({
      userId: req.user._id,
      status: { $in: ["pending", "approved"] },
    });

    if (activeApplication) {
      return errorResponse(
        res,
        activeApplication.status === "pending"
          ? "Bạn đang có đơn đăng ký chờ phê duyệt"
          : "Đơn đăng ký của bạn đã được phê duyệt",
        409,
      );
    }

    const application = await PublisherApplication.create({
      userId: req.user._id,
      fullName: req.user.fullName,
      email: req.user.email,
      phone: trimmedPhone,
      publisherName: trimmedName,
      address: trimmedAddress,
      reason: trimmedReason,
    });

    return successResponse(
      res,
      "Gửi đơn đăng ký Publisher thành công",
      application,
      201,
    );
  } catch (error) {
    next(error);
  }
};

// Reader / Publisher xem lịch sử đơn của mình
const getMyPublisherApplications = async (req, res, next) => {
  try {
    const applications = await PublisherApplication.find({
      userId: req.user._id,
    })
      .populate("reviewedBy", "fullName email")
      .populate("publisherId", "name")
      .sort({ createdAt: -1 });

    return successResponse(
      res,
      "Lấy lịch sử đơn đăng ký Publisher thành công",
      { applications },
    );
  } catch (error) {
    next(error);
  }
};

// Admin lấy danh sách đơn đăng ký
const getAllPublisherApplications = async (req, res, next) => {
  try {
    const { search = "", status, page = 1, limit = 10 } = req.query;

    const currentPage = Number(page);
    const pageLimit = Number(limit);

    if (
      !Number.isInteger(currentPage) ||
      currentPage < 1 ||
      !Number.isInteger(pageLimit) ||
      pageLimit < 1 ||
      pageLimit > 100
    ) {
      return errorResponse(res, "Thông tin phân trang không hợp lệ", 400);
    }

    const filter = {};

    if (status) {
      if (!["pending", "approved", "rejected"].includes(status)) {
        return errorResponse(res, "Trạng thái đơn không hợp lệ", 400);
      }

      filter.status = status;
    }

    if (typeof search === "string" && search.trim()) {
      const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [
        { fullName: searchRegex },
        { email: searchRegex },
        { publisherName: searchRegex },
        { phone: searchRegex },
      ];
    }

    const [applications, totalApplications] = await Promise.all([
      PublisherApplication.find(filter)
        .populate("userId", "fullName email avatar role")
        .populate("reviewedBy", "fullName email")
        .populate("publisherId", "name")
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * pageLimit)
        .limit(pageLimit),
      PublisherApplication.countDocuments(filter),
    ]);

    return successResponse(res, "Lấy danh sách đơn đăng ký thành công", {
      applications,
      pagination: {
        totalApplications,
        currentPage,
        totalPages: Math.ceil(totalApplications / pageLimit),
        limit: pageLimit,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Admin lấy số lượng đơn đang chờ duyệt
const getPendingCount = async (req, res, next) => {
  try {
    const count = await PublisherApplication.countDocuments({
      status: "pending",
    });

    return successResponse(res, "Lấy số lượng đơn chờ duyệt thành công", {
      count,
    });
  } catch (error) {
    next(error);
  }
};

// Admin xem chi tiết một đơn đăng ký
const getPublisherApplicationById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "ID đơn đăng ký không hợp lệ", 400);
    }

    const application = await PublisherApplication.findById(id)
      .populate("userId", "fullName email avatar role")
      .populate("reviewedBy", "fullName email")
      .populate("publisherId", "name");

    if (!application) {
      return errorResponse(res, "Không tìm thấy đơn đăng ký", 404);
    }

    return successResponse(
      res,
      "Lấy chi tiết đơn đăng ký thành công",
      application,
    );
  } catch (error) {
    next(error);
  }
};

// Admin duyệt đơn đăng ký
const approvePublisherApplication = async (req, res, next) => {
  let session;

  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "ID đơn đăng ký không hợp lệ", 400);
    }

    session = await mongoose.startSession();
    let approvedApplication;

    await session.withTransaction(async () => {
      const application = await PublisherApplication.findById(id).session(
        session,
      );

      if (!application) {
        throw createHttpError(404, "Không tìm thấy đơn đăng ký");
      }

      if (application.status !== "pending") {
        throw createHttpError(400, "Đơn đăng ký này đã được xử lý");
      }

      const applicant = await User.findById(application.userId).session(
        session,
      );

      if (!applicant) {
        throw createHttpError(404, "Không tìm thấy tài khoản người đăng ký");
      }

      const conflictPublisher = await Publisher.findOne({
        $or: [
          { userId: applicant._id },
          { email: application.email },
          { phone: application.phone },
        ],
      }).session(session);

      if (conflictPublisher) {
        throw createHttpError(
          409,
          "Tài khoản, email hoặc số điện thoại đã thuộc về một nhà xuất bản khác",
        );
      }

      const [publisher] = await Publisher.create(
        [
          {
            userId: applicant._id,
            name: application.publisherName,
            description: application.reason,
            email: application.email,
            phone: application.phone,
            address: application.address,
          },
        ],
        { session },
      );

      applicant.role = "publisher";
      await applicant.save({ session });

      application.status = "approved";
      application.reviewedBy = req.user._id;
      application.reviewedAt = new Date();
      application.publisherId = publisher._id;
      await application.save({ session });

      approvedApplication = application;
    });

    await Notification.create({
      userId: approvedApplication.userId,
      type: "publisher",
      title: "Đơn đăng ký Publisher đã được phê duyệt",
      message: `Hồ sơ nhà xuất bản "${approvedApplication.publisherName}" của bạn đã được chấp thuận.`,
      link: "/publisher",
    }).catch((err) => console.error("Notification error:", err));

    return successResponse(
      res,
      "Phê duyệt đơn đăng ký Publisher thành công",
      approvedApplication,
    );
  } catch (error) {
    if (error.statusCode) {
      return errorResponse(res, error.message, error.statusCode);
    }

    if (error.code === 11000) {
      return errorResponse(
        res,
        "Thông tin nhà xuất bản bị trùng lặp trong hệ thống",
        409,
      );
    }

    next(error);
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

// Admin từ chối đơn đăng ký
const rejectPublisherApplication = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, "ID đơn đăng ký không hợp lệ", 400);
    }

    if (typeof rejectionReason !== "string" || !rejectionReason.trim()) {
      return errorResponse(res, "Vui lòng nhập lý do từ chối", 400);
    }

    const trimmedReason = rejectionReason.trim();
    if (trimmedReason.length > 1000) {
      return errorResponse(
        res,
        "Lý do từ chối không được vượt quá 1000 ký tự",
        400,
      );
    }

    const application = await PublisherApplication.findById(id);

    if (!application) {
      return errorResponse(res, "Không tìm thấy đơn đăng ký", 404);
    }

    if (application.status !== "pending") {
      return errorResponse(res, "Đơn đăng ký này đã được xử lý", 400);
    }

    application.status = "rejected";
    application.rejectionReason = trimmedReason;
    application.reviewedBy = req.user._id;
    application.reviewedAt = new Date();
    await application.save();

    await Notification.create({
      userId: application.userId,
      type: "publisher",
      title: "Đơn đăng ký Publisher bị từ chối",
      message: `Đơn "${application.publisherName}" bị từ chối: ${trimmedReason}`,
      link: "/reader/publisher-application",
    }).catch((err) => console.error("Notification error:", err));

    return successResponse(
      res,
      "Đã từ chối đơn đăng ký Publisher",
      application,
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createPublisherApplication,
  getMyPublisherApplications,
  getAllPublisherApplications,
  getPendingCount,
  getPublisherApplicationById,
  approvePublisherApplication,
  rejectPublisherApplication,
};
