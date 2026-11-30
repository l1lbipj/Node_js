const express = require("express");
const router = express.Router();

const forumTopicController = require("../controllers/forumTopic.controller");
const authMiddleware = require("../middlewares/authMiddleware");

// Tất cả ForumTopic API đều yêu cầu đăng nhập
router.use(authMiddleware);

// ========================================
// FORUM TOPIC ROUTES
// ========================================

// 1. Lấy danh sách ForumTopic
router.get("/", forumTopicController.getAllForumTopics);

// 2. Tạo ForumTopic
router.post("/", forumTopicController.createForumTopic);

// 3. Lấy chi tiết ForumTopic
router.get("/:id", forumTopicController.getForumTopicById);

// 4. Cập nhật ForumTopic
router.put("/:id", forumTopicController.updateForumTopic);

// 5. Xóa ForumTopic
router.delete("/:id", forumTopicController.deleteForumTopic);

module.exports = router;