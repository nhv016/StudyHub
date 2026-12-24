import { Router } from "express";
import * as adminController from "../controllers/admin.controller.js";
import {
  requireAdmin,
  requireAuth,
  requireModerator,
} from "../middleware/auth.js";
import { upload } from "../config/cloudinary.js";

const router = Router();

// Thống kê Dashboard
router.get("/stats", requireAuth, requireModerator, adminController.getStats);

// Quản lý Báo cáo
router.get(
  "/reports",
  requireAuth,
  requireModerator,
  adminController.getReports,
);
router.patch(
  "/reports/:id",
  requireAuth,
  requireModerator,
  adminController.updateReport,
);

// Ẩn / Hiện nội dung (Post / Document / Comment)
router.patch(
  "/content/:targetType/:id",
  requireAuth,
  requireModerator,
  adminController.updateContentStatus,
);

// Quản lý Người dùng
router.get("/users", requireAuth, requireAdmin, adminController.getUsers);
router.patch(
  "/users/:id",
  requireAuth,
  requireAdmin,
  adminController.updateUser,
);

// Nhật ký kiểm toán (Audit Logs)
router.get(
  "/audit-logs",
  requireAuth,
  requireAdmin,
  adminController.getAuditLogs,
);

// Quản lý Danh mục
router.get(
  "/categories",
  requireAuth,
  requireModerator,
  adminController.getCategories,
);
router.post(
  "/categories/sync-ctu",
  requireAuth,
  requireAdmin,
  adminController.syncCtuCategories,
);
router.post(
  "/categories/upload-banner",
  requireAuth,
  requireAdmin,
  upload.single("file"),
  adminController.uploadCategoryBanner,
);
router.post(
  "/categories",
  requireAuth,
  requireAdmin,
  adminController.createCategory,
);
router.patch(
  "/categories/:id",
  requireAuth,
  requireAdmin,
  adminController.updateCategory,
);
router.delete(
  "/categories/:id",
  requireAuth,
  requireAdmin,
  adminController.deleteCategory,
);

// Cài đặt hệ thống
router.get("/settings", requireAuth, requireAdmin, adminController.getSettings);
router.patch(
  "/settings/:key",
  requireAuth,
  requireAdmin,
  adminController.updateSetting,
);

// Quản lý Bài viết (Admin / Duyệt bài)
router.get("/posts", requireAuth, requireModerator, adminController.getPosts);
router.patch("/posts/:id", requireAuth, adminController.updatePost);
router.delete("/posts/:id", adminController.deletePost);

router.get(
  "/comments",
  requireAuth,
  requireModerator,
  adminController.getComments,
);

router.get(
  "/courses",
  requireAuth,
  requireModerator,
  adminController.getCourses,
);
router.post(
  "/courses/sync-ctu",
  requireAuth,
  requireAdmin,
  adminController.syncCtuCourses,
);
router.post(
  "/courses/import",
  requireAuth,
  requireAdmin,
  adminController.importCourses,
);
router.post(
  "/courses",
  requireAuth,
  requireAdmin,
  adminController.createCourse,
);
router.patch(
  "/courses/:id",
  requireAuth,
  requireAdmin,
  adminController.updateCourse,
);
router.delete(
  "/courses/:id",
  requireAuth,
  requireAdmin,
  adminController.deleteCourse,
);

export default router;
