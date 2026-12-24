import { Router } from "express";
import * as postController from "../controllers/post.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { upload } from "../config/cloudinary.js";

const router = Router();

router.get("/", postController.getPosts);
router.post(
  "/",
  requireAuth,
  upload.fields([{ name: "images", maxCount: 10 }]),
  postController.createPost,
);
router.get("/tags", postController.getDiscussionTags);
router.get("/mine", requireAuth, postController.getMyPosts);
router.get("/:id/edit-history", postController.getPostEditHistory);
router.get("/:id", postController.getPostDetail);
router.patch("/:id", requireAuth, postController.updatePost);
router.delete("/:id", requireAuth, postController.deletePost);
router.post("/:id/like", requireAuth, postController.likePost);

export default router;
