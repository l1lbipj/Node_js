const express = require("express");
const router = express.Router();

const controller = require("../controllers/publisherApplication.controller");
const authMiddleware = require("../middlewares/authMiddleware");
const roleMiddleware = require("../middlewares/roleMiddleware");

router.use(authMiddleware);

// Reader / Publisher routes
router.post(
  "/",
  roleMiddleware("reader"),
  controller.createPublisherApplication,
);
router.get(
  "/my",
  roleMiddleware("reader", "publisher"),
  controller.getMyPublisherApplications,
);

// Admin routes
router.get(
  "/pending-count",
  roleMiddleware("admin"),
  controller.getPendingCount,
);
router.get(
  "/",
  roleMiddleware("admin"),
  controller.getAllPublisherApplications,
);
router.get(
  "/:id",
  roleMiddleware("admin"),
  controller.getPublisherApplicationById,
);
router.patch(
  "/:id/approve",
  roleMiddleware("admin"),
  controller.approvePublisherApplication,
);
router.patch(
  "/:id/reject",
  roleMiddleware("admin"),
  controller.rejectPublisherApplication,
);

module.exports = router;
