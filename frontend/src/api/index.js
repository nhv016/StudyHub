import {
  request,
  getToken,
  saveToken,
  getAdminToken,
  saveAdminToken,
} from "./client.js";
import { initials, colorFor, timeAgo, mapPost } from "../utils/formatters.js";
import { downloadDocumentFile } from "../utils/fileHelper.js";

// Re-export helpers để không làm gãy các file Vue đang import từ api.js
export {
  getToken,
  saveToken,
  getAdminToken,
  saveAdminToken,
  request,
  initials,
  colorFor,
  timeAgo,
  mapPost,
  downloadDocumentFile,
};

// Health Check
export async function checkApi() {
  try {
    await request("/api/health");
    return true;
  } catch {
    return false;
  }
}

// ================= AUTH APIs =================
export async function getCurrentUser(options) {
  return request("/api/auth/me", options);
}

export async function getAdminCurrentUser(options) {
  return request("/api/auth/me", options, "admin");
}

export async function login(credentials) {
  return request(
    "/api/auth/login",
    {
      method: "POST",
      body: JSON.stringify(credentials),
    },
    "none",
  );
}

export async function loginAdmin(credentials) {
  return request(
    "/api/auth/login",
    {
      method: "POST",
      body: JSON.stringify(credentials),
    },
    "none",
  );
}

export async function register(details) {
  return request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(details),
  });
}

export async function googleLogin(credential) {
  return request(
    "/api/auth/google",
    {
      method: "POST",
      body: JSON.stringify({ credential }),
    },
    "none",
  );
}

export async function submitOnboarding(payload, tempToken = null) {
  const token = tempToken || getToken();
  return request(
    "/api/auth/onboarding",
    {
      method: "POST",
      body: JSON.stringify(payload),
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
    "none",
  );
}

export function logout() {
  saveToken(null);
  saveAdminToken(null);
  localStorage.removeItem("user");
}

// ================= FEED & POST APIs =================
export async function loadFeed({ userId } = {}) {
  const query = new URLSearchParams();
  if (userId) query.set("currentUserId", userId);

  const suffix = query.size ? `?${query}` : "";
  const posts = await request(`/api/posts${suffix}`);
  return posts.map((post) => mapPost(post, userId));
}

export async function createPost(post) {
  const isFormData = post instanceof FormData;
  return request("/api/posts", {
    method: "POST",
    body: isFormData ? post : JSON.stringify(post),
  });
}

export async function deletePost(postId) {
  return request(`/api/posts/${postId}`, { method: "DELETE" });
}

export async function getPostById(id, userId = null) {
  const post = await request(`/api/posts/${id}`);
  return mapPost(post, userId);
}

// ================= INTERACTIONS & REPORTS =================
export async function toggleInteraction(targetType, id, action) {
  return request(`/api/interactions/${targetType}/${id}/${action}`, {
    method: "POST",
  });
}

export async function getSavedItems() {
  return request("/api/interactions/saved");
}

export async function createReport({ targetType = "post", targetId, reason }) {
  return request("/api/reports", {
    method: "POST",
    body: JSON.stringify({ targetType, targetId, reason }),
  });
}

// ================= DOCUMENTS APIs =================
export async function loadDocumentLibrary({ page, search, category, signal }) {
  const query = new URLSearchParams({ page });
  if (search?.trim()) query.set("search", search.trim());
  if (category && category !== "Tất cả") query.set("category", category);
  const { items, hasMore } = await request(`/api/documents?${query}`, {
    signal,
  });
  return { items: items.map((document) => mapPost(document)), hasMore };
}

export async function uploadDocument({
  file,
  files = file ? [file] : [],
  title,
  description,
  category,
  documentType,
  academicYear,
  courseCode = "",
  notifyEveryone = false,
}) {
  const form = new FormData();
  for (const attachment of files) form.append("file", attachment);
  form.append("title", title);
  form.append("description", description);
  form.append("category", category);
  if (documentType) form.append("documentType", documentType);
  if (academicYear) form.append("academicYear", academicYear);
  if (courseCode) form.append("courseCode", courseCode);
  if (notifyEveryone) form.append("notifyEveryone", "true");
  return request("/api/documents", { method: "POST", body: form });
}

export function searchDiscussionTags(search, signal) {
  const params = new URLSearchParams({ search });
  return request(`/api/posts/tags?${params}`, { signal });
}

export async function searchCourses({ search = "", category = "" } = {}) {
  const query = new URLSearchParams();
  if (search.trim()) query.set("search", search.trim());
  if (category && category !== "Tất cả") query.set("category", category);
  return request(`/api/courses?${query}`);
}

export async function downloadDocument(id) {
  return request(`/api/documents/${id}/download`, { method: "POST" });
}

// ================= AI APIs =================
export async function askAi(action, text, options = {}) {
  return request(`/api/ai/${action}`, {
    method: "POST",
    body: JSON.stringify({ text, ...options }),
  });
}

// ================= COMMENTS APIs =================
export async function loadComments(postId) {
  return request(`/api/posts/${postId}/comments`);
}

export function createComment(
  postId,
  body,
  parent = null,
  mentionParent = false,
  images = [],
) {
  if (images.length) {
    const form = new FormData();
    form.append("body", body);
    if (parent) form.append("parent", parent);
    if (mentionParent) form.append("mentionParent", "true");
    for (const file of images) form.append("images", file);
    return request(`/api/posts/${postId}/comments`, {
      method: "POST",
      body: form,
    });
  }
  return request(`/api/posts/${postId}/comments`, {
    method: "POST",
    body: JSON.stringify({
      body,
      parent,
      ...(mentionParent && { mentionParent }),
    }),
  });
}

export function toggleCommentLike(commentId) {
  return request(`/api/comments/${commentId}/like`, { method: "POST" });
}

export function updateComment(
  commentId,
  body,
  image,
  removedImageIds = [],
  removeMention = false,
) {
  if (image) {
    const form = new FormData();
    form.append("body", body);
    form.append("images", image);
    if (removeMention) form.append("removeMention", "true");
    return request(`/api/comments/${commentId}`, {
      method: "PATCH",
      body: form,
    });
  }
  return request(`/api/comments/${commentId}`, {
    method: "PATCH",
    body: JSON.stringify({ body, removedImageIds, removeMention }),
  });
}

export function deleteComment(commentId) {
  return request(`/api/comments/${commentId}`, { method: "DELETE" });
}

// ================= AI HISTORY APIs (MONGODB) =================
export async function getAiHistory(params = {}) {
  const query = new URLSearchParams();
  if (params.type && params.type !== "all") query.set("type", params.type);
  if (params.sort) query.set("sort", params.sort);
  const suffix = query.size ? `?${query}` : "";
  return request(`/api/ai/history${suffix}`);
}

export async function saveAiHistory({ historyId, type, title, data }) {
  return request("/api/ai/history", {
    method: "POST",
    body: JSON.stringify({ historyId, type, title, data }),
  });
}

export async function deleteAiHistory(id) {
  return request(`/api/ai/history/${id}`, { method: "DELETE" });
}

export async function clearAllAiHistory() {
  return request("/api/ai/history", { method: "DELETE" });
}

// Lấy danh sách danh mục công khai cho trang chủ
export async function getCategories() {
  return request("/api/categories");
}
