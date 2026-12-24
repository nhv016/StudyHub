import { Router } from "express";
import * as interactionController from "../controllers/interaction.controller.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/saved", requireAuth, interactionController.getSaved);
router.post(
  "/:targetType/:id/:action",
  requireAuth,
  interactionController.handleInteraction,
);

export default router;
