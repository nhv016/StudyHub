import { Router } from "express";
import * as aiController from "../controllers/ai.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { aiLimiter } from "../config/rateLimit.js";

const router = Router();

// Các route tính toán AI
router.post("/chat", requireAuth, aiLimiter, aiController.chat);
router.post("/summarize", requireAuth, aiLimiter, aiController.summarize);
router.post("/quiz", requireAuth, aiLimiter, aiController.quiz);

// 👉 CÁC ROUTE LƯU TRỮ VÀO MONGODB:
router.get("/history", requireAuth, aiController.getHistory);
router.post("/history", requireAuth, aiController.saveHistory);
router.delete("/history/:id", requireAuth, aiController.deleteHistory);
router.delete("/history", requireAuth, aiController.clearAllHistory);

export default router;
