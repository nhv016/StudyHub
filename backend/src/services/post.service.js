import {
  postModerationEntry,
  publicationFields,
  postPublicationTime,
  withPostPublicationTime,
} from "../utils/postPublication.js";
import { getSystemSettings } from "./systemSettings.service.js";
import { canSendAnnouncement } from "./announcement.service.js";
import { toggleInteraction } from "./interaction.service.js";
import { Post, Comment, Course } from "../models/index.js";
import { deleteUploadedImage, handleUpload } from "../config/cloudinary.js";
import jwt from "jsonwebtoken";
import { DOCUMENT_TYPES } from "../models/Document.js";
import {
  findCourseIdsByCode,
  postCoursesPopulation,
  resolveValidCourses,
} from "./course.service.js";

function readAuthenticatedUser(authHeader) {
  if (!authHeader?.startsWith("Bearer ") || !process.env.JWT_SECRET)
    return null;
  try {
    return jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
  } catch {
    return null;
  }
}

async function fillMissingCourseNames(posts) {
  const missing = new Map();
  for (const post of posts) {
    if (!["Hỏi đáp", "Tài liệu"].includes(post.type) || post.courses?.length)
      continue;
    const codes = (post.get("tags") ?? []).map((code) => code.toUpperCase());
    if (codes.length) missing.set(post, codes);
  }
  if (!missing.size) return posts;

  const codes = [...new Set([...missing.values()].flat())];
  const courses = await Course.find({ code: { $in: codes } })
    .select("code name")
    .lean();
  const byCode = new Map(courses.map((course) => [course.code, course]));
  return posts.map((post) => {
    const matches = missing
      .get(post)
      ?.map((code) => byCode.get(code))
      .filter(Boolean);
    return matches?.length ? { ...post.toObject(), courses: matches } : post;
  });
}

export async function getPosts({ category, type, tag, search }, authHeader) {
  const currentUserId = readAuthenticatedUser(authHeader)?.sub;
  const query = {
    $or: [
      { status: "published" },
      ...(currentUserId
        ? [
            {
              author: Post.schema.path("author").cast(currentUserId),
              status: "pending",
            },
          ]
        : []),
    ],
  };

  if (category && category !== "all") query.category = category;
  if (type && type !== "all") query.type = type;
  const conditions = [];
  if (tag) {
    const escapedTag = tag
      .replace(/^#+/, "")
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`^${escapedTag}$`, "i");
    const courseIds = await findCourseIdsByCode(pattern);
    conditions.push({
      $or: [{ tags: pattern }, { courses: { $in: courseIds } }],
    });
  }

  if (search?.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(escaped, "i");
    const courseIds = await findCourseIdsByCode(pattern);
    conditions.push({
      $or: [
        { title: pattern },
        { body: pattern },
        { category: pattern },
        { tags: pattern },
        { courses: { $in: courseIds } },
      ],
    });
  }
  if (conditions.length) query.$and = conditions;

  const rows = await Post.aggregate([
    { $match: query },
    { $set: { feedTime: postPublicationTime } },
    { $sort: { isPinned: -1, feedTime: -1, _id: -1 } },
    { $limit: 50 },
    { $project: { feedTime: 0, editRevision: 0, editVersions: 0 } },
  ]);
  const posts = await Post.populate(
    rows.map((row) => withPostPublicationTime(Post.hydrate(row))),
    [{ path: "author", select: "name role" }, postCoursesPopulation],
  );
  return fillMissingCourseNames(posts);
}

export async function getMyPosts(userId, { scope, status, page }) {
  const pageNumber = Number(page);
  const currentPage =
    Number.isSafeInteger(pageNumber) && pageNumber > 0
      ? Math.min(pageNumber, 100000)
      : 1;
  const pageSize = 20;
  const filter =
    scope === "saved"
      ? {
          savedBy: userId,
          $or: [{ status: "published" }, { author: userId, status: "pending" }],
        }
      : { author: userId };
  if (
    scope !== "saved" &&
    ["pending", "published", "hidden", "rejected"].includes(status)
  ) {
    filter.status = status;
  }

  const posts = await Post.find(filter)
    .populate("author", "name role")
    .populate(postCoursesPopulation)
    .sort({ createdAt: -1, _id: -1 })
    .skip((currentPage - 1) * pageSize)
    .limit(pageSize + 1);
  return {
    items: await fillMissingCourseNames(posts.slice(0, pageSize)),
    hasMore: posts.length > pageSize,
  };
}

export const MAX_DISCUSSION_TAGS = 3;
export const MAX_TAG_LENGTH = 30;

export async function getDiscussionTags(search) {
  const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tagFilter = {
    $ne: "",
    ...(escaped && { $regex: escaped, $options: "i" }),
  };

  return Post.aggregate([
    { $match: { type: "Thảo luận", status: "published" } },
    { $unwind: "$tags" },
    { $match: { tags: tagFilter } },
    {
      $group: {
        _id: { post: "$_id", tag: "$tags" },
        latest: { $max: "$createdAt" },
      },
    },
    { $sort: { latest: -1, "_id.post": -1 } },
    {
      $group: {
        _id: "$_id.tag",
        tag: { $first: "$_id.tag" },
        count: { $sum: 1 },
        latest: { $first: "$latest" },
      },
    },
    { $sort: { count: -1, latest: -1, tag: 1 } },
    { $limit: 20 },
    { $project: { _id: 0, tag: 1, count: 1 } },
  ]).collation({ locale: "vi", strength: 2, normalization: true });
}

function parseDiscussionTags(rawTags) {
  const entries = Array.isArray(rawTags)
    ? rawTags
    : String(rawTags || "").split(",");
  const tags = new Map();
  for (const entry of entries) {
    const tag = String(entry).trim().replace(/^#+/, "").trim().normalize("NFC");
    if (!tag) continue;
    if (tag.length > MAX_TAG_LENGTH || /[,\s#]/.test(tag))
      throw new Error("INVALID_DISCUSSION_TAGS");
    const key = tag.toLowerCase();
    if (!tags.has(key)) tags.set(key, tag);
  }
  if (tags.size > MAX_DISCUSSION_TAGS)
    throw new Error("INVALID_DISCUSSION_TAGS");
  return [...tags.values()];
}

function normalizeCategory(category, type) {
  const value = category?.trim();
  if (type === "Thảo luận" && (!value || ["Chung", "Tất cả"].includes(value)))
    return null;
  return value;
}

export async function createPost(auth, postData, imageFiles = []) {
  if (postData.type === "Tài liệu") throw new Error("USE_DOCUMENT_UPLOAD");

  const notifyEveryone = await canSendAnnouncement(
    auth,
    postData.notifyEveryone,
  );
  const { autoApprovePosts } = await getSystemSettings("autoApprovePosts");
  const now = new Date();
  const postType = postData.type === "Hỏi đáp" ? "Hỏi đáp" : "Thảo luận";
  const isDiscussion = postType === "Thảo luận";
  const category = normalizeCategory(postData.category, postType);
  const typeFields = isDiscussion
    ? { tags: parseDiscussionTags(postData.tags) }
    : {
        courses:
          category === "Tất cả"
            ? []
            : await resolveValidCourses(postData.courseCode ?? postData.tags),
        isAcademic:
          postData.isAcademic === true || postData.isAcademic === "true",
      };

  const images = [];
  let post;
  try {
    for (const image of imageFiles) {
      const uploaded = await handleUpload(
        image.buffer,
        image.originalname,
        image.mimetype,
      );
      images.push({ url: uploaded.secure_url, publicId: uploaded.public_id });
    }
    post = await Post.create({
      author: auth.sub,
      title: postData.title.trim(),
      body: (postData.body || "").trim(),
      category,
      type: postType,
      ...typeFields,
      status: autoApprovePosts ? "published" : "pending",
      ...(notifyEveryone ? { notifyEveryone } : {}),
      ...(autoApprovePosts ? publicationFields({ notifyEveryone }, now) : {}),
      images,
      history: [
        {
          action: "Đăng bài viết mới",
          user: auth.name || "Tác giả",
          note: autoApprovePosts
            ? "Bài viết được tự động xuất bản"
            : "Bài viết đang chờ duyệt",
          time: now,
        },
      ],
    });
  } catch (error) {
    const cleanup = await Promise.allSettled(
      images.map(({ publicId }) => deleteUploadedImage(publicId)),
    );
    for (const result of cleanup) {
      if (result.status === "rejected")
        console.error("Không thể xóa ảnh đã tải lên:", result.reason);
    }
    throw error;
  }

  await post.populate([
    { path: "author", select: "name role" },
    postCoursesPopulation,
  ]);
  return post;
}

export async function getPostDetail(postId, authHeader) {
  const post = await Post.findById(postId)
    .populate("author", "name role")
    .populate(postCoursesPopulation);
  if (!post) throw new Error("POST_NOT_FOUND");

  if (post.status === "published")
    return (await fillMissingCourseNames([withPostPublicationTime(post)]))[0];

  const currentUser = readAuthenticatedUser(authHeader);

  const authorId = post.author?._id || post.author;
  const isOwner =
    currentUser &&
    String(authorId) === String(currentUser.sub || currentUser.id);
  const isStaff =
    currentUser && ["admin", "moderator"].includes(currentUser.role);

  if (isOwner || isStaff) return (await fillMissingCourseNames([post]))[0];
  throw new Error("POST_NOT_FOUND");
}

const EDIT_LIMIT = 3;
const EDIT_WINDOW_MS = 30 * 60 * 1000;

function postVersionSnapshot(post) {
  const raw = post.toObject();
  const {
    title,
    body,
    category,
    type,
    status,
    tags,
    images,
    courses,
    documentType,
    academicYear,
    attachments,
    attachment,
    author,
    createdAt,
    isPinned,
    isAcademic,
  } = raw;
  return {
    _id: raw._id,
    title,
    body,
    category,
    type,
    status,
    tags,
    images,
    courses,
    documentType,
    academicYear,
    attachments,
    attachment,
    author,
    createdAt,
    isPinned,
    isAcademic,
  };
}

export async function getPostEditHistory(postId, authHeader) {
  const viewer = readAuthenticatedUser(authHeader);
  const post = await Post.findById(postId)
    .select("+editVersions")
    .populate("author", "name role")
    .populate(postCoursesPopulation);
  if (
    !post ||
    (post.status !== "published" &&
      String(post.author?._id || post.author) !== viewer?.sub)
  ) {
    throw new Error("POST_NOT_FOUND");
  }

  if (post.editVersions.length) return [...post.editVersions].reverse();
  const [withCourses] = await fillMissingCourseNames([post]);
  const snapshot = postVersionSnapshot(post);
  if (withCourses !== post) snapshot.courses = withCourses.courses;
  return [{ savedAt: post.createdAt, snapshot }];
}

export async function updatePost(postId, auth, updateData) {
  if (
    !updateData ||
    typeof updateData !== "object" ||
    Array.isArray(updateData)
  )
    throw new Error("INVALID_EDIT");
  const post = await Post.findById(postId)
    .select("+editRevision +editVersions")
    .populate("author", "name role")
    .populate(postCoursesPopulation);
  if (!post) throw new Error("POST_NOT_FOUND");

  const isOwner = String(post.author?._id || post.author) === auth.sub;
  const isModerator = ["admin", "moderator"].includes(auth.role);
  if (!isOwner && !isModerator) throw new Error("FORBIDDEN");
  if ("status" in updateData && !isModerator)
    throw new Error("FORBIDDEN_MODERATE");

  const set = {};
  const snapshot = postVersionSnapshot(post);
  const isDocument = post.type === "Tài liệu";
  const fields = [
    "title",
    "body",
    "category",
    ...(isDocument ? ["documentType", "academicYear"] : []),
  ];
  for (const field of fields) {
    if (!(field in updateData)) continue;
    const value = updateData[field];
    if (typeof value !== "string" && !(field === "category" && value === null))
      throw new Error("INVALID_EDIT");
    const next =
      field === "category" ? normalizeCategory(value, post.type) : value.trim();
    if ((snapshot[field] ?? "") !== (next ?? "")) set[field] = next;
  }
  if (post.type === "Hỏi đáp" && "isAcademic" in updateData) {
    if (typeof updateData.isAcademic !== "boolean")
      throw new Error("INVALID_EDIT");
    if ((snapshot.isAcademic ?? false) !== updateData.isAcademic)
      set.isAcademic = updateData.isAcademic;
  }
  if (post.type === "Thảo luận" && "tags" in updateData) {
    const tags = parseDiscussionTags(updateData.tags);
    if (JSON.stringify(tags) !== JSON.stringify(snapshot.tags ?? []))
      set.tags = tags;
  }
  let nextCourses;
  const allQuestionCategories =
    post.type === "Hỏi đáp" && (set.category ?? post.category) === "Tất cả";
  if (
    allQuestionCategories &&
    (snapshot.courses?.length || snapshot.tags?.length)
  ) {
    set.courses = [];
    nextCourses = [];
  } else if (
    !allQuestionCategories &&
    post.type !== "Thảo luận" &&
    "courseCode" in updateData
  ) {
    if (typeof updateData.courseCode !== "string")
      throw new Error("INVALID_EDIT");
    const code = updateData.courseCode.trim().toUpperCase();
    const previousCode =
      snapshot.courses?.[0]?.code ?? snapshot.tags?.[0] ?? "";
    if (isDocument && !code && previousCode) throw new Error("INVALID_EDIT");
    if (code !== previousCode.toUpperCase()) {
      set.courses = await resolveValidCourses(code);
      if (isDocument && !set.courses.length) throw new Error("INVALID_EDIT");
      nextCourses = await Course.find({ _id: { $in: set.courses } })
        .select("code name")
        .lean();
    }
  }

  const changedContent = Object.keys(set).length > 0;
  const now = new Date();
  const filter = { _id: post._id };
  const update = { $set: set };
  if (changedContent) {
    if (isDocument && ["pending", "published"].includes(post.status))
      throw new Error("DOCUMENT_EDIT_LOCKED");
    const title = set.title ?? post.title;
    const body = set.body ?? post.body ?? "";
    if (
      !title ||
      title.length > 180 ||
      body.length > (isDocument ? 2000 : 12000) ||
      (post.type !== "Hỏi đáp" && !body) ||
      (post.type !== "Thảo luận" && !(set.category ?? post.category))
    ) {
      throw new Error("INVALID_EDIT");
    }
    if (set.documentType && !DOCUMENT_TYPES.includes(set.documentType))
      throw new Error("INVALID_EDIT");
    if ("documentType" in set && !set.documentType)
      throw new Error("INVALID_EDIT");
    if ("academicYear" in set) {
      const years = /^(\d{4})–(\d{4})$/.exec(set.academicYear);
      if (!years || Number(years[2]) !== Number(years[1]) + 1)
        throw new Error("INVALID_EDIT");
    }
    const revisions = post.editVersions;
    const recent = revisions
      .slice(1)
      .filter(({ savedAt }) => now - savedAt < EDIT_WINDOW_MS);
    if (recent.length >= EDIT_LIMIT) {
      const retryAfter = Math.max(
        1,
        Math.ceil((EDIT_WINDOW_MS - (now - recent[0].savedAt)) / 60000),
      );
      throw Object.assign(new Error("EDIT_LIMIT"), { retryAfter });
    }
    const nextSnapshot = { ...snapshot, ...set };
    if (nextCourses) {
      nextSnapshot.courses = nextCourses;
      nextSnapshot.tags = [];
      if (snapshot.tags?.length) update.$unset = { tags: 1 };
    } else if (post.type !== "Thảo luận" && !snapshot.courses?.length) {
      const [previous] = await fillMissingCourseNames([post]);
      if (previous !== post) {
        snapshot.courses = previous.courses;
        nextSnapshot.courses = previous.courses;
      }
    }
    const version = { savedAt: now, snapshot: nextSnapshot };
    const revision = post.editRevision || 0;
    filter.editRevision = revision ? revision : { $in: [0, null] };
    if (isDocument) filter.status = post.status;
    update.$inc = { editRevision: 1 };
    update.$push = {
      editVersions: {
        $each: revisions.length
          ? [version]
          : [{ savedAt: post.createdAt, snapshot }, version],
      },
    };
  }
  if ("status" in updateData && updateData.status !== post.status) {
    set.status = updateData.status;
    filter.status = post.status;
    if (set.status === "published")
      Object.assign(set, publicationFields(post, now));
    if (["published", "hidden"].includes(set.status)) {
      update.$push ??= {};
      update.$push.history = postModerationEntry(set.status, auth.sub, "", now);
    }
  }

  const result = Object.keys(set).length
    ? await post.constructor
        .findOneAndUpdate(filter, update, {
          new: true,
          runValidators: true,
          strict: false,
        })
        .populate("author", "name role")
        .populate(postCoursesPopulation)
    : await Post.findById(postId)
        .populate("author", "name role")
        .populate(postCoursesPopulation);
  if (!result) throw new Error("EDIT_CONFLICT");
  return (await fillMissingCourseNames([result]))[0];
}

export async function deletePost(postId, auth) {
  const post = await Post.findById(postId);
  if (!post) throw new Error("POST_NOT_FOUND");

  const isOwner = post.author.toString() === auth.sub;
  const isModerator = ["admin", "moderator"].includes(auth.role);

  if (!isOwner && !isModerator) throw new Error("FORBIDDEN");

  await Promise.all([post.deleteOne(), Comment.deleteMany({ post: post.id })]);
  return true;
}

export async function toggleLikePost(postId, userId) {
  try {
    const result = await toggleInteraction(userId, "post", postId, "like", {
      publishedOnly: true,
    });
    return { liked: result.active, likes: result.count };
  } catch (error) {
    if (error.message === "ITEM_NOT_FOUND") throw new Error("POST_NOT_FOUND");
    throw error;
  }
}
