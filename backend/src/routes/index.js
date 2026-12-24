import { upload } from "../config/cloudinary.js";
import { Router } from "express";
import authRoutes from "./auth.routes.js";
import postRoutes from "./post.routes.js";
import commentRoutes from "./comment.routes.js";
import documentRoutes from "./document.routes.js";
import interactionRoutes from "./interaction.routes.js";
import reportRoutes from "./report.routes.js";
import aiRoutes from "./ai.routes.js";
import adminRoutes from "./admin.routes.js";
import { getSiteBranding } from "../controllers/admin.controller.js";
import categoryRoutes from "./category.routes.js";
import courseRoutes from "./course.routes.js";
import communityRoutes from "./community.routes.js";
import campusRoutes from "./campus.routes.js";
import notificationRoutes from "./notification.routes.js";
// Import comment controller để mount route lồng nhau /api/posts/:id/comments
import * as commentController from "../controllers/comment.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { getSystemSettings } from "../services/systemSettings.service.js";

const router = Router();

router.get("/site-branding", getSiteBranding);
router.use("/auth", authRoutes);
router.use(async (req, res, next) => {
  try {
    const { maintenanceMode } = await getSystemSettings("maintenanceMode");
    if (!maintenanceMode) return next();
    return requireAuth(req, res, () => {
      if (req.auth.role === "admin") return next();
      return res
        .status(503)
        .json({ message: "StudyHub đang bảo trì. Vui lòng quay lại sau." });
    });
  } catch (error) {
    next(error);
  }
});
router.use("/admin", adminRoutes);
router.use("/categories", categoryRoutes);
router.use("/courses", courseRoutes);
router.use("/community", communityRoutes);
router.use("/campus", campusRoutes);
router.use("/notifications", notificationRoutes);
router.use("/posts", postRoutes);
router.use("/comments", commentRoutes);
router.use("/documents", documentRoutes);
router.use("/interactions", interactionRoutes);
router.use("/reports", reportRoutes);
router.use("/ai", aiRoutes);

// Đảm bảo route lồng nhau tương thích 100% với frontend cũ
router.get("/posts/:id/comments", commentController.getComments);
router.post(
  "/posts/:id/comments",
  requireAuth,
  upload.array("images", 1),
  commentController.createComment,
);

export default router;
