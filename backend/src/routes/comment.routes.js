import { upload } from "../config/cloudinary.js";
import { Router } from "express";
import * as commentController from "../controllers/comment.controller.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.post("/:id/like", requireAuth, commentController.likeComment);
router.patch(
  "/:id",
  requireAuth,
  upload.array("images", 1),
  commentController.updateComment,
);
router.delete("/:id", requireAuth, commentController.deleteComment);

export default router;
