// backend/src/routes/category.routes.js
import { Router } from "express";
import { Category } from "../models/index.js";

const router = Router();

// API công khai: Lấy danh sách các chuyên khoa/danh mục đang hoạt động
router.get("/", async (req, res, next) => {
  try {
    const categories = await Category.find({
      active: { $ne: false },
      ctuKey: { $ne: "general" },
      name: { $ne: "Đại cương & Môn chung" },
    })
      .sort({ createdAt: -1 })
      .lean();
    res.json(categories);
  } catch (error) {
    next(error);
  }
});

export default router;
