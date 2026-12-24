import { Router } from "express";
import * as documentController from "../controllers/document.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { upload } from "../config/cloudinary.js";

const router = Router();

router.get("/", documentController.getDocuments);
router.post(
  "/",
  requireAuth,
  upload.array("file", 3),
  documentController.createDocument,
);
router.post("/:id/download", documentController.downloadDocument);

export default router;
