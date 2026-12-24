import { Router } from "express";
import * as authController from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter } from "../config/rateLimit.js";

const router = Router();

router.post("/register", authLimiter, authController.register);
router.post("/login", authLimiter, authController.login);
router.post("/google", authLimiter, authController.googleLogin);
router.post("/onboarding", requireAuth, authController.onboarding);
router.get("/me", requireAuth, authController.getMe);
router.patch("/me", requireAuth, authController.updateMe);
router.get(
  "/me/favorite-topics",
  requireAuth,
  authController.getFavoriteTopics,
);
router.put(
  "/me/favorite-topics",
  requireAuth,
  authController.updateFavoriteTopics,
);
router.post(
  "/me/password",
  authLimiter,
  requireAuth,
  authController.setupPassword,
);
router.put(
  "/me/password",
  authLimiter,
  requireAuth,
  authController.updatePassword,
);

export default router;
