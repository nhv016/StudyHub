import mongoose from "mongoose";
import {
  getSystemSettings,
  normalizeSystemSetting,
} from "./systemSettings.service.js";
import {
  postModerationEntry,
  publicationFields,
} from "../utils/postPublication.js";
import { removeVietnameseTones } from "../models/Course.js";
import {
  findCourseIdsByCode,
  postCoursesPopulation,
} from "./course.service.js";
import {
  AuditLog,
  Category,
  Comment,
  Course,
  Document,
  Post,
  Report,
  SystemSetting,
  User,
} from "../models/index.js";

import {
  escapeRegex,
  buildPagination,
  writeAudit,
} from "../utils/adminHelper.js";

import {
  syncCtuCategoriesData,
  syncCtuCoursesData,
} from "./ctuSync.service.js";

// 1. Thống kê tổng quan hệ thống
export async function getSystemStats() {
  const today = new Date();
  const startDate = new Date(
    Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate() - 6,
    ),
  );
  const dateKey = (date) => date.toISOString().slice(0, 10);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(startDate);
    date.setUTCDate(startDate.getUTCDate() + index);
    return {
      date: dateKey(date),
      label: new Intl.DateTimeFormat("vi-VN", {
        weekday: "short",
        timeZone: "UTC",
      }).format(date),
    };
  });

  const groupByDay = (Model, filter = {}) =>
    Model.aggregate([
      { $match: { createdAt: { $gte: startDate }, ...filter } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$createdAt",
              timezone: "UTC",
            },
          },
          count: { $sum: 1 },
        },
      },
    ]);

  const [
    users,
    posts,
    documents,
    comments,
    pendingReports,
    userRoles,
    postDays,
    documentDays,
    commentDays,
    categoryCounts,
    contentStatuses,
  ] = await Promise.all([
    User.countDocuments(),
    Post.countDocuments({ type: { $ne: "Tài liệu" } }),
    Document.countDocuments(),
    Comment.countDocuments(),
    Report.countDocuments({ status: "pending" }),
    User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
    groupByDay(Post, { type: { $ne: "Tài liệu" } }),
    groupByDay(Document),
    groupByDay(Comment),
    Post.aggregate([
      { $match: { status: "published" } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 6 },
    ]),
    Post.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  const mapCounts = (rows) => new Map(rows.map((row) => [row._id, row.count]));
  const postCounts = mapCounts(postDays);
  const documentCounts = mapCounts(documentDays);
  const commentCounts = mapCounts(commentDays);
  const statuses = mapCounts(contentStatuses);

  return {
    users,
    posts,
    documents,
    comments,
    pendingReports,
    weeklyActivity: days.map((day) => ({
      ...day,
      posts: postCounts.get(day.date) || 0,
      documents: documentCounts.get(day.date) || 0,
      comments: commentCounts.get(day.date) || 0,
    })),
    userRoles: userRoles.map(({ _id, count }) => ({ role: _id, count })),
    categories: categoryCounts.map(({ _id, count }) => ({
      name: _id || "Khác",
      count,
    })),
    contentStatuses: [...statuses].map(([status, count]) => ({
      status,
      count,
    })),
  };
}

// 2. Quản lý Báo cáo
export async function getReports({ page, limit, status, targetType, keyword }) {
  const filter = {};
  if (status !== "all") filter.status = status;
  if (targetType !== "all") filter.targetType = targetType;
  if (keyword) {
    const regex = new RegExp(escapeRegex(keyword), "i");
    const matchingUsers = await User.find({
      $or: [{ name: regex }, { email: regex }],
    }).distinct("_id");
    filter.$or = [
      { reason: regex },
      { targetType: regex },
      ...(matchingUsers.length ? [{ reporter: { $in: matchingUsers } }] : []),
    ];
  }

  const [reports, total] = await Promise.all([
    Report.find(filter)
      .populate("reporter", "name email")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Report.countDocuments(filter),
  ]);

  return { reports, pagination: buildPagination(page, limit, total) };
}

export async function updateReport(req, reportId, status) {
  const report = await Report.findById(reportId);
  if (!report) throw new Error("REPORT_NOT_FOUND");

  const oldStatus = report.status;
  report.status = status;
  report.reviewedBy = req.auth.sub;
  report.reviewedAt = new Date();
  await report.save();

  await writeAudit(req, "update_report", "report", report._id, {
    oldStatus,
    newStatus: status,
  });
  return report;
}

// 3. Quản lý trạng thái nội dung (Post/Document/Comment)
export async function updateContentStatus(req, targetType, id, status) {
  const targets = { post: Post, document: Document, comment: Comment };
  const Target = targets[targetType];
  if (!Target) throw new Error("INVALID_TARGET");

  const content = await Target.findById(id);
  if (!content) throw new Error("CONTENT_NOT_FOUND");

  const oldStatus = content.status;
  if (
    oldStatus !== status &&
    targetType !== "comment" &&
    ["published", "hidden"].includes(status)
  ) {
    const entry = postModerationEntry(status, req.auth.sub);
    content.history.push(entry);
    if (status === "published")
      content.set(publicationFields(content, entry.time));
    content.$where = { status: oldStatus };
  }
  content.status = status;
  await content.save();

  await writeAudit(
    req,
    status === "hidden" ? "hide_content" : "publish_content",
    targetType,
    content._id,
    { title: content.title || "", oldStatus, newStatus: status },
  );

  return { id: content.id, status: content.status };
}

async function findTargetPage(
  Model,
  filter,
  { focus, page, limit, direction = -1 },
) {
  if (!mongoose.isObjectIdOrHexString(focus)) return page;

  const target = await Model.findOne({ $and: [filter, { _id: focus }] })
    .select("createdAt")
    .lean();
  if (!target) return page;

  const compare = direction === 1 ? "$lt" : "$gt";
  const earlierDates =
    target.createdAt == null
      ? direction === -1 && { createdAt: { $ne: null } }
      : { createdAt: { [compare]: target.createdAt } };
  const earlier = [
    { createdAt: target.createdAt ?? null, _id: { [compare]: target._id } },
  ];
  if (earlierDates) earlier.push(earlierDates);
  if (direction === 1 && target.createdAt != null)
    earlier.push({ createdAt: null });

  const index = await Model.countDocuments({
    $and: [filter, { $or: earlier }],
  });
  return Math.floor(index / limit) + 1;
}

export async function getAdminComments({ page, limit, search, status, focus }) {
  const filter = {};
  if (status === "hidden") filter.status = "hidden";
  if (status === "published") filter.status = { $in: ["published", null] };

  const pendingReports = { targetType: "comment", status: "pending" };
  if (status === "reported") {
    filter._id = { $in: await Report.distinct("targetId", pendingReports) };
  }

  const pattern = postFilterPattern(search);
  if (pattern) {
    const [authors, posts] = await Promise.all([
      User.distinct("_id", { $or: [{ name: pattern }, { email: pattern }] }),
      Post.distinct("_id", { title: pattern }),
    ]);
    filter.$or = [
      { body: pattern },
      { author: { $in: authors } },
      { post: { $in: posts } },
    ];
  }

  const currentPage = await findTargetPage(Comment, filter, {
    focus,
    page,
    limit,
  });
  const [comments, total] = await Promise.all([
    Comment.find(filter)
      .select("body author post parent images status createdAt")
      .populate([
        { path: "author", select: "name email" },
        { path: "post", select: "title type" },
      ])
      .sort({ createdAt: -1, _id: -1 })
      .skip((currentPage - 1) * limit)
      .limit(limit)
      .lean(),
    Comment.countDocuments(filter),
  ]);

  if (comments.length) {
    const reportCounts = await Report.aggregate([
      {
        $match: {
          ...pendingReports,
          targetId: { $in: comments.map(({ _id }) => _id) },
        },
      },
      { $group: { _id: "$targetId", count: { $sum: 1 } } },
    ]);
    const counts = new Map(
      reportCounts.map(({ _id, count }) => [String(_id), count]),
    );
    for (const comment of comments)
      comment.pendingReports = counts.get(String(comment._id)) ?? 0;
  }

  return { comments, pagination: buildPagination(currentPage, limit, total) };
}

// 4. Quản lý Người dùng
export async function getUsers({
  page,
  limit,
  role,
  status,
  keyword,
  userType = "all",
  scope = "all",
}) {
  const filter = {};
  if (scope === "management") {
    filter.role = ["admin", "moderator"].includes(role)
      ? role
      : { $in: ["admin", "moderator"] };
  } else if (role !== "all") {
    filter.role = role;
  }
  if (userType === "ctu_personnel" || userType === "staff") {
    filter.userType = { $in: ["ctu_personnel", "staff"] };
  }
  if (userType === "student") filter.userType = { $in: ["student", null] };
  if (status !== "all") filter.status = status;
  if (keyword) {
    const regex = new RegExp(escapeRegex(keyword), "i");
    filter.$or = [{ name: regex }, { email: regex }, { username: regex }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("name email username userType role status createdAt")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return { users, pagination: buildPagination(page, limit, total) };
}

export async function updateUser(req, id, updates) {
  if (
    id === req.auth.sub &&
    (updates.status === "suspended" || updates.role !== undefined)
  ) {
    throw new Error("CANNOT_MODIFY_SELF");
  }

  const user = await User.findById(id);
  if (!user) throw new Error("USER_NOT_FOUND");

  const changes = {};
  for (const [key, value] of Object.entries(updates)) {
    changes[key] = { old: user[key], new: value };
    user[key] = value;
  }

  await user.save();
  await writeAudit(req, "update_user", "user", user._id, { changes });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
  };
}

// 5. Nhật ký hoạt động (Audit Logs)
export async function getAuditLogs({
  page,
  limit,
  action,
  targetType,
  actorRole,
  dateFrom,
  dateTo,
  keyword,
}) {
  const filter = {};
  if (action !== "all") filter.action = action;
  if (targetType !== "all") filter.targetType = targetType;
  if (actorRole !== "all") filter.actorRole = actorRole;

  if (dateFrom || dateTo) {
    filter.createdAt = {};
    if (dateFrom) filter.createdAt.$gte = dateFrom;
    if (dateTo) {
      const endOfDay = new Date(dateTo);
      endOfDay.setUTCHours(23, 59, 59, 999);
      filter.createdAt.$lte = endOfDay;
    }
  }

  if (keyword) {
    const regex = new RegExp(escapeRegex(keyword), "i");
    filter.$or = [
      { actorName: regex },
      { action: regex },
      { targetType: regex },
      { targetId: regex },
      { "details.title": regex },
      { "details.name": regex },
      { "details.changes.role.old": regex },
      { "details.changes.role.new": regex },
      { "details.changes.status.old": regex },
      { "details.changes.status.new": regex },
    ];
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate("actor", "name email")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AuditLog.countDocuments(filter),
  ]);

  return { logs, pagination: buildPagination(page, limit, total) };
}

// 6. Quản lý Danh mục (Categories)
export async function getCategories({ page, limit, type, status, keyword }) {
  const filter = {
    ctuKey: { $ne: "general" },
    name: { $ne: "Đại cương & Môn chung" },
  };
  if (type !== "all") filter.type = type;
  if (status !== "all") filter.active = status === "active";
  if (keyword) {
    const regex = new RegExp(escapeRegex(keyword), "i");
    filter.$or = [{ name: regex }, { description: regex }, { slug: regex }];
  }

  const [categories, total] = await Promise.all([
    Category.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Category.countDocuments(filter),
  ]);

  return { categories, pagination: buildPagination(page, limit, total) };
}

function toSlug(str = "") {
  return String(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function createCategory(req, data) {
  const payload = {
    ...data,
    slug: data.slug || toSlug(data.name),
  };
  const category = await Category.create(payload);
  await writeAudit(req, "create_category", "category", category.id, {
    name: category.name,
  });
  return category;
}

export async function updateCategory(req, id, updates) {
  const category = await Category.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!category) throw new Error("CATEGORY_NOT_FOUND");
  await writeAudit(req, "update_category", "category", category.id, {
    changes: updates,
  });
  return category;
}

export async function deleteCategory(req, id) {
  const category = await Category.findById(id);
  if (!category) throw new Error("CATEGORY_NOT_FOUND");

  const [posts, documents] = await Promise.all([
    Post.countDocuments({ category: category.name, type: { $ne: "Tài liệu" } }),
    Document.countDocuments({ category: category.name }),
  ]);

  if (posts > 0 || documents > 0) {
    const error = new Error("CATEGORY_IN_USE");
    error.posts = posts;
    error.documents = documents;
    throw error;
  }

  await category.deleteOne();
  await writeAudit(req, "delete_category", "category", category.id, {
    name: category.name,
  });
  return true;
}

export async function syncCtuCategories(req) {
  const result = await syncCtuCategoriesData();
  await writeAudit(req, "sync_ctu_categories", "category", "ctu_sync", result);
  return result;
}

// 7. Cài đặt hệ thống
export async function getSettings() {
  const settings = await getSystemSettings();
  return Object.entries(settings).map(([key, value]) => ({ key, value }));
}

export function getSiteBranding() {
  return getSystemSettings(
    "siteName",
    "siteTagline",
    "contactEmail",
    "maintenanceMode",
    "maxUploadSizeMB",
    "allowedFileTypes",
    "enableDocPreview",
    "enableAiAssistant",
    "maxQuizQuestions",
  );
}

export async function updateSetting(req, key, value) {
  value = normalizeSystemSetting(key, value);
  if (value === undefined) throw new Error("INVALID_SYSTEM_SETTING");
  const setting = await SystemSetting.findOneAndUpdate(
    { key },
    { $set: { value, updatedBy: req.auth.sub } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  await writeAudit(req, "update_setting", "system_setting", key);
  return setting;
}

const vietnameseSearchLetters = {
  a: "aàáảãạăằắẳẵặâầấẩẫậ",
  d: "dđ",
  e: "eèéẻẽẹêềếểễệ",
  i: "iìíỉĩị",
  o: "oòóỏõọôồốổỗộơờớởỡợ",
  u: "uùúủũụưừứửữự",
  y: "yỳýỷỹỵ",
};

function postFilterPattern(value) {
  if (typeof value !== "string") return null;
  const text = removeVietnameseTones(value.trim().slice(0, 120));
  if (!text) return null;

  const pattern = Array.from(text, (letter) => {
    const variants = vietnameseSearchLetters[letter];
    if (!variants) return escapeRegex(letter);
    // Match both precomposed Vietnamese letters and decomposed accents.
    const combiningMarks = letter === "d" ? "" : "[\u0300-\u036f]*";
    return `[${variants}]${combiningMarks}`;
  }).join("");
  return new RegExp(pattern, "i");
}

function postAttachmentPresence(field, wantsImage) {
  const legacyImage = {
    $or: [
      {
        $regexMatch: {
          input: { $ifNull: ["$attachment.fileType", ""] },
          regex: /^image\//,
        },
      },
      {
        $regexMatch: {
          input: { $ifNull: ["$attachment.fileName", ""] },
          regex: /\.(png|jpe?g|gif|webp|bmp|svg)$/i,
        },
      },
    ],
  };
  return {
    $or: [
      {
        $anyElementTrue: [
          {
            $map: {
              input: { $ifNull: [`$${field}`, []] },
              in: { $ne: [{ $ifNull: ["$$this.url", ""] }, ""] },
            },
          },
        ],
      },
      {
        $and: [
          { $ne: [{ $ifNull: ["$attachment.url", ""] }, ""] },
          wantsImage ? legacyImage : { $not: [legacyImage] },
        ],
      },
    ],
  };
}

// 8. Quản lý bài viết phía Admin
function postDateBoundary(value, time) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return null;
  const day = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== value)
    return null;
  return new Date(`${value}T${time}+07:00`);
}

function engagementBound(value) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

export async function getAdminPosts({
  page,
  limit,
  focus,
  search,
  searchFields,
  dateFrom,
  dateTo,
  sortOrder,
  pinned,
  category,
  type,
  status,
  title,
  content,
  postType,
  course,
  courseExact,
  tag,
  tagExact,
  documentType,
  academicYear,
  imagePresence,
  filePresence,
  engagement,
  engagementMinimum,
  engagementMaximum,
}) {
  const filters = [];
  const searchPattern = postFilterPattern(search);
  if (searchPattern) {
    const requestedFields =
      typeof searchFields === "string" ? searchFields.split(",") : [];
    const selectedFields = ["author", "title", "content"].filter((field) =>
      requestedFields.includes(field),
    );
    const matches = [];
    if (!selectedFields.length || selectedFields.includes("title"))
      matches.push({ title: searchPattern });
    if (!selectedFields.length || selectedFields.includes("author")) {
      const authorIds = await User.distinct("_id", { name: searchPattern });
      matches.push({ author: { $in: authorIds } });
    }
    if (selectedFields.includes("content")) {
      matches.push(
        { body: searchPattern },
        { description: searchPattern },
        { content: searchPattern },
      );
    }
    if (!selectedFields.length) {
      const courseIds = await findCourseIdsByCode(searchPattern);
      matches.push({ tags: searchPattern }, { courses: { $in: courseIds } });
    }
    filters.push({ $or: matches });
  }
  const typeValue =
    typeof type === "string" && type !== "all" ? type : postType;
  const query = {};
  if (pinned === "true") query.isPinned = true;
  if (typeof category === "string" && category && category !== "all")
    query.category = category;
  if (["Hỏi đáp", "Thảo luận", "Tài liệu"].includes(typeValue))
    query.type = typeValue;
  if (typeof documentType === "string" && documentType)
    query.documentType = documentType;

  const titlePattern = postFilterPattern(title);
  const contentPattern = postFilterPattern(content);
  const yearText =
    typeof academicYear === "string" ? academicYear.trim().slice(0, 120) : "";
  const tagPattern = postFilterPattern(
    typeof tag === "string" ? tag.trim().replace(/^#/, "") : tag,
  );
  const coursePattern = postFilterPattern(course);
  if (titlePattern) query.title = titlePattern;
  if (contentPattern)
    filters.push({
      $or: [
        { body: contentPattern },
        { description: contentPattern },
        { content: contentPattern },
      ],
    });
  if (yearText)
    query.academicYear = new RegExp(
      escapeRegex(yearText).replace(/[-–—−]/g, "[-–—−]"),
      "i",
    );
  if (tagExact === "true" && typeof tag === "string" && tag.trim()) {
    query.tags = new RegExp(
      `^${escapeRegex(tag.trim().replace(/^#/, ""))}$`,
      "i",
    );
  } else if (tagPattern) query.tags = tagPattern;
  if (coursePattern) {
    const exactCode =
      courseExact === "true"
        ? new RegExp(`^${escapeRegex(course.trim())}$`, "i")
        : null;
    const ids = await Course.distinct(
      "_id",
      exactCode
        ? { code: exactCode }
        : { $or: [{ code: coursePattern }, { name: coursePattern }] },
    );
    filters.push({
      $or: [
        { courses: { $in: ids } },
        { "courses.0": { $exists: false }, tags: exactCode || coursePattern },
      ],
    });
  }

  for (const [value, field] of [
    [imagePresence, "images"],
    [filePresence, "attachments"],
  ]) {
    if (value !== "yes" && value !== "no") continue;
    const present = postAttachmentPresence(field, field === "images");
    filters.push({ $expr: value === "yes" ? present : { $not: [present] } });
  }
  const likesCount = {
    $ifNull: ["$likeCount", { $size: { $ifNull: ["$likedBy", []] } }],
  };
  const commentsCount = { $ifNull: ["$commentCount", 0] };
  const totalEngagement = { $add: [likesCount, commentsCount] };
  const minimum = engagementBound(engagementMinimum);
  const maximum = engagementBound(engagementMaximum);
  if (engagement === "yes" || engagement === "no") {
    filters.push({
      $expr:
        engagement === "yes"
          ? { $gt: [totalEngagement, 0] }
          : { $eq: [totalEngagement, 0] },
    });
  }
  if (minimum !== null && engagement === "likesAbove") {
    filters.push({ $expr: { $gt: [likesCount, minimum] } });
  }
  if (minimum !== null && engagement === "commentsAbove") {
    filters.push({ $expr: { $gt: [commentsCount, minimum] } });
  }
  if (engagement === "likesRange") {
    if (minimum !== null)
      filters.push({ $expr: { $gte: [likesCount, minimum] } });
    if (maximum !== null)
      filters.push({ $expr: { $lte: [likesCount, maximum] } });
  }
  const from = postDateBoundary(dateFrom, "00:00:00.000");
  const to = postDateBoundary(dateTo, "23:59:59.999");
  if (from || to) {
    query.createdAt = {};
    if (from) query.createdAt.$gte = from;
    if (to) query.createdAt.$lte = to;
  }
  if (filters.length) query.$and = filters;
  const sortDirection = sortOrder === "oldest" ? 1 : -1;

  if (status === "reported") {
    const reportedPostIds = await Report.find({
      targetType: { $in: ["post", "document"] },
      status: "pending",
    }).distinct("targetId");
    query._id = { $in: reportedPostIds };
  } else if (["pending", "published", "hidden", "rejected"].includes(status)) {
    query.status = status;
  }

  const order = { createdAt: sortDirection, _id: sortDirection };
  const ranking = new Map([
    ["most", totalEngagement],
    ["mostLikes", likesCount],
    ["mostComments", commentsCount],
  ]).get(engagement);
  const currentPage = ranking
    ? page
    : await findTargetPage(Post, query, {
        focus,
        page,
        limit,
        direction: sortDirection,
      });
  const offset = (currentPage - 1) * limit;
  const population = [
    { path: "author", select: "name email role" },
    postCoursesPopulation,
    { path: "history.actor", select: "name" },
  ];
  const postsQuery = ranking
    ? Post.aggregate([
        { $match: query },
        { $set: { engagementRank: ranking } },
        { $sort: { engagementRank: -1, ...order } },
        { $skip: offset },
        { $limit: limit },
        { $unset: "engagementRank" },
      ]).then((rows) => Post.populate(rows, population))
    : Post.find(query)
        .populate(population)
        .sort(order)
        .skip(offset)
        .limit(limit)
        .lean();

  const metricsScope = ["Hỏi đáp", "Thảo luận", "Tài liệu"].includes(type)
    ? { type }
    : {};

  const [
    totalAll,
    pendingCount,
    publishedCount,
    hiddenCount,
    reportedCount,
    totalFiltered,
    configuredCategories,
    postCategories,
    academicYears,
    tags,
    posts,
  ] = await Promise.all([
    Post.countDocuments(metricsScope),
    Post.countDocuments({ ...metricsScope, status: "pending" }),
    Post.countDocuments({ ...metricsScope, status: "published" }),
    Post.countDocuments({ ...metricsScope, status: "hidden" }),
    Report.distinct("targetId", {
      targetType: { $in: ["post", "document"] },
      status: "pending",
    }).then((ids) =>
      Post.countDocuments({ ...metricsScope, _id: { $in: ids } }),
    ),
    Post.countDocuments(query),
    Category.distinct("name", { name: { $type: "string", $ne: "" } }),
    Post.distinct("category", { category: { $type: "string", $ne: "" } }),
    Post.distinct("academicYear", {
      academicYear: { $type: "string", $ne: "" },
    }),
    typeValue === "Thảo luận"
      ? Post.distinct("tags", { type: "Thảo luận", tags: { $ne: "" } })
      : [],
    postsQuery,
  ]);

  return {
    posts,
    filterOptions: {
      categories: [...new Set([...configuredCategories, ...postCategories])],
      academicYears,
      tags,
    },
    pagination: {
      page: currentPage,
      limit,
      total: totalFiltered,
      totalPages: Math.ceil(totalFiltered / limit) || 1,
    },
    stats: {
      total: totalAll,
      pending: pendingCount,
      published: publishedCount,
      hidden: hiddenCount,
      reported: reportedCount,
    },
  };
}

export async function updateAdminPost(
  req,
  id,
  { status, moderationReason, isPinned },
) {
  const post = await Post.findById(id);
  if (!post) throw new Error("POST_NOT_FOUND");

  const adminUser = await User.findById(req.auth?.sub).select("name role");
  const adminName = adminUser
    ? `${adminUser.name} (${adminUser.role})`
    : "Ban Quản Trị";

  let moderationEntry;
  let actionText = "";
  let defaultNote = moderationReason || "";

  if (status && status !== post.status) {
    if (status === "published") {
      defaultNote =
        defaultNote || "Nội dung bài viết phù hợp tiêu chuẩn học thuật";
    } else if (status === "hidden") {
      defaultNote =
        defaultNote || "Bài viết bị ẩn do vi phạm quy chuẩn cộng đồng";
    } else if (status === "pending") {
      actionText = "Chuyển về chờ duyệt (Pending)";
      defaultNote = defaultNote || "Đưa về hàng đợi để rà soát lại";
    } else {
      actionText = `Đổi trạng thái sang [${status}]`;
    }
    if (["published", "hidden"].includes(status)) {
      moderationEntry = postModerationEntry(status, req.auth.sub, defaultNote);
      if (status === "published")
        post.set(publicationFields(post, moderationEntry.time));
    }
    post.$where = { status: post.status };
    post.status = status;
  }

  if (isPinned !== undefined && isPinned !== post.isPinned) {
    post.isPinned = Boolean(isPinned);
    actionText = post.isPinned
      ? "Ghim bài viết lên đầu diễn đàn"
      : "Bỏ ghim bài viết";
    defaultNote =
      defaultNote ||
      (post.isPinned
        ? "Ưu tiên hiển thị bài viết nổi bật"
        : "Hủy ghim bài viết");
  }

  if (moderationReason !== undefined) post.moderationReason = moderationReason;

  if (Array.isArray(post.history)) {
    post.history = post.history.filter(
      (h) => h && typeof h.action === "string" && h.action.trim() !== "",
    );
  } else {
    post.history = [];
  }

  if (post.history.length === 0) {
    post.history.push({
      action: "Tạo bài viết ban đầu",
      user: "Tác giả bài viết",
      note: "Sinh viên đăng bài lên diễn đàn học tập",
      time: post.createdAt,
    });
  }

  if (moderationEntry) post.history.push(moderationEntry);
  if (actionText) {
    post.history.push({
      action: actionText,
      actor: req.auth.sub,
      user: adminName,
      note: defaultNote,
      time: new Date(),
    });
  }

  await post.save();
  await post.populate([
    { path: "author", select: "name email role" },
    postCoursesPopulation,
    { path: "history.actor", select: "name" },
  ]);
  return post;
}

export async function deleteAdminPost(id) {
  const post = await Post.findByIdAndDelete(id);
  if (!post) throw new Error("POST_NOT_FOUND");
  await Comment.deleteMany({ post: id });
  return true;
}

export async function getCourses({
  page,
  limit,
  category,
  scope,
  status,
  keyword,
}) {
  const filter = {};
  const conditions = [];
  if (category && category !== "all") {
    conditions.push({ $or: [{ category }, { faculties: category }] });
  }
  if (scope === "general") filter.isGeneral = true;
  if (scope === "faculty") filter.isGeneral = false;
  if (status !== "all") filter.active = status === "active";
  if (keyword) {
    const regex = new RegExp(escapeRegex(keyword), "i");
    conditions.push({
      $or: [
        { code: regex },
        { name: regex },
        { category: regex },
        { faculties: regex },
      ],
    });
  }
  if (conditions.length) filter.$and = conditions;

  const [courses, total] = await Promise.all([
    Course.find(filter)
      .sort({ isGeneral: -1, code: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Course.countDocuments(filter),
  ]);
  return { courses, pagination: buildPagination(page, limit, total) };
}

const GENERAL_COURSE_CATEGORY = "Đại cương & Môn chung";

function normalizeCourseFaculties(value, fallbackCategory = "") {
  const values = Array.isArray(value) ? value : [];
  const normalized = values
    .map((faculty) => String(faculty || "").trim())
    .filter((faculty) => faculty && faculty !== GENERAL_COURSE_CATEGORY);
  if (
    !normalized.length &&
    fallbackCategory &&
    fallbackCategory !== GENERAL_COURSE_CATEGORY
  ) {
    normalized.push(String(fallbackCategory).trim());
  }
  return [...new Set(normalized)];
}

export async function createCourse(req, data) {
  const isGeneral = Boolean(data.isGeneral);
  const faculties = normalizeCourseFaculties(data.faculties, data.category);
  const course = await Course.create({
    code: String(data.code || "")
      .trim()
      .toUpperCase(),
    name: String(data.name || "").trim(),
    credits: Number(data.credits) || 3,
    category: faculties[0] || GENERAL_COURSE_CATEGORY,
    faculties,
    isGeneral,
    source: "manual",
  });
  await writeAudit(req, "create_course", "course", course.id, {
    code: course.code,
    name: course.name,
  });
  return course;
}

export async function updateCourse(req, id, updates) {
  const course = await Course.findById(id);
  if (!course) throw new Error("COURSE_NOT_FOUND");
  for (const field of [
    "code",
    "name",
    "credits",
    "category",
    "faculties",
    "isGeneral",
    "active",
  ]) {
    if (updates[field] !== undefined) course[field] = updates[field];
  }
  if (updates.faculties !== undefined || updates.category !== undefined) {
    course.faculties = normalizeCourseFaculties(
      updates.faculties !== undefined ? updates.faculties : course.faculties,
      updates.category !== undefined ? updates.category : course.category,
    );
    course.category = course.faculties[0] || GENERAL_COURSE_CATEGORY;
  }
  await course.save();
  await writeAudit(req, "update_course", "course", course.id, {
    code: course.code,
  });
  return course;
}

export async function deleteCourse(req, id) {
  const course = await Course.findById(id);
  if (!course) throw new Error("COURSE_NOT_FOUND");
  await course.deleteOne();
  await writeAudit(req, "delete_course", "course", course.id, {
    code: course.code,
  });
  return true;
}

export async function syncCtuCourses(req) {
  const result = await syncCtuCoursesData();
  await writeAudit(req, "sync_ctu_courses", "course", "ctu_sync", result);
  return result;
}

export async function importCourses(req, list) {
  const result = await syncCtuCoursesData(list);
  await writeAudit(req, "import_courses", "course", "bulk_import", result);
  return result;
}
