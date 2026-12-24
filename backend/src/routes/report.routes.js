import { Router } from "express";
import * as reportController from "../controllers/report.controller.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get(
  "/status/:targetType/:targetId",
  requireAuth,
  reportController.getReportStatus,
);
router.post("/", requireAuth, reportController.createReport);

export default router;
