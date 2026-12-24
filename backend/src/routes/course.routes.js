// backend/src/routes/course.routes.js
import { Router } from "express";
import { searchPublicCourses } from "../services/course.service.js";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const courses = await searchPublicCourses({
      search: String(req.query.search || ""),
      category: String(req.query.category || ""),
    });
    res.json(courses);
  } catch (error) {
    next(error);
  }
});

export default router;
