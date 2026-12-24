// backend/src/services/course.service.js
import { Course } from "../models/index.js";
import { removeVietnameseTones } from "../models/Course.js";

export const postCoursesPopulation = {
  path: "courses",
  model: Course,
  select: "code name",
  strictPopulate: false,
};

export function findCourseIdsByCode(code) {
  return Course.distinct("_id", { code });
}

// Kiểm tra và chuẩn hóa danh sách mã học phần khi đăng Bài viết hoặc Tài liệu (CHỈ CHO CHỌN)
export async function resolveValidCourses(rawCodes) {
  let codes = [];
  if (Array.isArray(rawCodes)) {
    codes = rawCodes;
  } else if (typeof rawCodes === "string" && rawCodes.trim()) {
    try {
      const parsed = JSON.parse(rawCodes);
      codes = Array.isArray(parsed) ? parsed : rawCodes.split(",");
    } catch {
      codes = rawCodes.split(",");
    }
  }

  const normalized = [
    ...new Set(
      codes
        .map((c) =>
          String(c || "")
            .trim()
            .toUpperCase(),
        )
        .filter(Boolean),
    ),
  ];

  if (normalized.length > 1) throw new Error("INVALID_COURSE_TAG");

  if (!normalized.length) return [];

  const found = await Course.find({
    code: { $in: normalized },
    active: { $ne: false },
  })
    .select("_id code")
    .lean();

  if (found.length !== normalized.length) {
    const err = new Error("INVALID_COURSE_TAG");
    throw err;
  }

  return found.map((course) => course._id);
}

export async function searchPublicCourses({ search = "", category = "" }) {
  const filter = { active: { $ne: false } };
  const hasSearch = Boolean(search.trim());
  const conditions = [];

  if (category && category !== "Tất cả") {
    conditions.push({
      $or: [{ category }, { faculties: category }],
    });
  }

  if (hasSearch) {
    const q = removeVietnameseTones(search.trim()).replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&",
    );
    const rawEscaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    conditions.push({
      $or: [
        { searchText: { $regex: q, $options: "i" } },
        { code: { $regex: rawEscaped, $options: "i" } },
        { name: { $regex: rawEscaped, $options: "i" } },
      ],
    });
  }

  if (conditions.length) filter.$and = conditions;

  const [regularCourses, generalCourses] = await Promise.all([
    Course.find({ ...filter, isGeneral: { $ne: true } })
      .sort({ code: 1 })
      .lean(),
    Course.find({ ...filter, isGeneral: true })
      .sort({ code: 1 })
      .lean(),
  ]);

  return [...regularCourses, ...generalCourses];
}
