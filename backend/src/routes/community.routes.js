import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import Course from "../models/Course.js";
import Post from "../models/Post.js";
import User from "../models/User.js";

const router = Router();
const presenceWindow = 5 * 60 * 1000;
const vietnamOffset = 7 * 60 * 60 * 1000;
const postTypes = ["Tài liệu", "Hỏi đáp", "Thảo luận"];
const publishedPosts = { status: "published", type: { $in: postTypes } };

function periodStart(period, now) {
  if (period === "all") return null;

  const local = new Date(now.getTime() + vietnamOffset);
  local.setUTCHours(0, 0, 0, 0);
  const month = local.getUTCMonth();
  switch (period) {
    case "week":
      local.setUTCDate(local.getUTCDate() - ((local.getUTCDay() + 6) % 7));
      break;
    case "month":
      local.setUTCDate(1);
      break;
    case "quarter":
      local.setUTCMonth(month - (month % 3), 1);
      break;
    case "year":
      local.setUTCMonth(0, 1);
      break;
  }
  return new Date(local.getTime() - vietnamOffset);
}

router.post("/presence", requireAuth, async (req, res, next) => {
  try {
    await User.updateOne(
      { _id: req.auth.sub, status: "active" },
      { $max: { lastActiveAt: new Date() } },
      { timestamps: false },
    );
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

router.get("/summary", async (_req, res, next) => {
  try {
    const [users, activeUsers, rows] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({
        status: "active",
        lastActiveAt: { $gte: new Date(Date.now() - presenceWindow) },
      }),
      Post.aggregate([
        { $match: publishedPosts },
        { $group: { _id: "$type", total: { $sum: 1 } } },
      ]),
    ]);
    const totals = Object.fromEntries(
      rows.map(({ _id, total }) => [_id, total]),
    );
    res.json({ users, activeUsers, totals });
  } catch (error) {
    next(error);
  }
});

router.get("/trending-courses", async (_req, res, next) => {
  try {
    const now = new Date();
    const courses = await Post.aggregate([
      {
        $match: {
          ...publishedPosts,
          createdAt: { $gte: periodStart("week", now), $lte: now },
        },
      },
      {
        $project: {
          courses: 1,
          codes: {
            $map: {
              input: { $ifNull: ["$tags", []] },
              as: "tag",
              in: { $toUpper: "$$tag" },
            },
          },
        },
      },
      {
        $lookup: {
          from: Course.collection.name,
          localField: "courses",
          foreignField: "_id",
          as: "byId",
        },
      },
      {
        $lookup: {
          from: Course.collection.name,
          localField: "codes",
          foreignField: "code",
          as: "byCode",
        },
      },
      {
        $project: {
          matchedCourses: { $setUnion: ["$byId._id", "$byCode._id"] },
        },
      },
      { $unwind: "$matchedCourses" },
      { $group: { _id: "$matchedCourses", count: { $sum: 1 } } },
      {
        $lookup: {
          from: Course.collection.name,
          localField: "_id",
          foreignField: "_id",
          as: "course",
        },
      },
      { $unwind: "$course" },
      {
        $project: {
          _id: 0,
          code: "$course.code",
          name: "$course.name",
          count: 1,
        },
      },
      { $sort: { count: -1, code: 1 } },
    ]);
    res.json(courses);
  } catch (error) {
    next(error);
  }
});

router.get("/contributions", async (req, res, next) => {
  const period = req.query.period ?? "week";
  if (!["week", "month", "quarter", "year", "all"].includes(period)) {
    return res.status(400).json({ message: "Khoảng thời gian không hợp lệ." });
  }

  try {
    const now = new Date();
    const start = periodStart(period, now);
    const rows = await Post.aggregate([
      {
        $match: {
          ...publishedPosts,
          ...(start && { createdAt: { $gte: start, $lte: now } }),
        },
      },
      {
        $group: {
          _id: { category: { $ifNull: ["$category", ""] }, type: "$type" },
          total: { $sum: 1 },
        },
      },
    ]);

    const categories = new Map();
    for (const { _id, total } of rows) {
      const name = _id.category || "Chưa phân khoa/trường";
      const category = categories.get(name) ?? { name, total: 0, counts: {} };
      category.total += total;
      category.counts[_id.type] = (category.counts[_id.type] ?? 0) + total;
      categories.set(name, category);
    }
    res.json(
      [...categories.values()].sort(
        (a, b) => b.total - a.total || a.name.localeCompare(b.name, "vi"),
      ),
    );
  } catch (error) {
    next(error);
  }
});

export default router;
