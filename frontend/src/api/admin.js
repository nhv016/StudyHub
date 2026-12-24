import { request } from "../api/index.js";

function adminRequest(path, options) {
  return request(path, options, "admin");
}

export function getAdminStats() {
  return adminRequest("/api/admin/stats");
}

export function getAdminReports({
  status = "pending",
  targetType = "all",
  search = "",
  page = 1,
  limit = 20,
} = {}) {
  const query = new URLSearchParams({ status, targetType, page, limit });
  if (search.trim()) query.set("search", search.trim());
  return adminRequest(`/api/admin/reports?${query}`);
}

export function updateAdminReport(id, status) {
  return adminRequest(`/api/admin/reports/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function updateAdminContent(targetType, id, status) {
  return adminRequest(`/api/admin/content/${targetType}/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function getAdminComments({
  page = 1,
  search = "",
  status = "all",
  focus,
} = {}) {
  const query = new URLSearchParams({ page, status });
  if (search.trim()) query.set("search", search.trim());
  if (focus) query.set("focus", focus);
  return adminRequest(`/api/admin/comments?${query}`);
}

export function getAdminUsers({
  page = 1,
  limit = 20,
  search = "",
  role = "all",
  status = "all",
  userType = "all",
  scope = "all",
} = {}) {
  const query = new URLSearchParams({
    page,
    limit,
    role,
    status,
    userType,
    scope,
  });
  if (search.trim()) query.set("search", search.trim());
  return adminRequest(`/api/admin/users?${query}`);
}

export function updateUserAdmin(id, updates) {
  return adminRequest(`/api/admin/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

export function getAdminAuditLogs({
  page = 1,
  limit = 20,
  search = "",
  action = "all",
  targetType = "all",
  actorRole = "all",
  dateFrom = "",
  dateTo = "",
} = {}) {
  const query = new URLSearchParams({
    page,
    limit,
    action,
    targetType,
    actorRole,
  });
  if (search.trim()) query.set("search", search.trim());
  if (dateFrom) query.set("dateFrom", dateFrom);
  if (dateTo) query.set("dateTo", dateTo);
  return adminRequest(`/api/admin/audit-logs?${query}`);
}

export function getAdminCategories({
  page = 1,
  limit = 20,
  search = "",
  type = "all",
  status = "all",
} = {}) {
  const query = new URLSearchParams({ page, limit, type, status });
  if (search.trim()) query.set("search", search.trim());
  return adminRequest(`/api/admin/categories?${query}`);
}

export function createAdminCategory(data) {
  return adminRequest("/api/admin/categories", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateAdminCategory(id, data) {
  return adminRequest(`/api/admin/categories/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteAdminCategory(id) {
  return adminRequest(`/api/admin/categories/${id}`, {
    method: "DELETE",
  });
}

export function syncAdminCtuCategories() {
  return adminRequest("/api/admin/categories/sync-ctu", {
    method: "POST",
  });
}

export function getAdminSettings() {
  return adminRequest("/api/admin/settings");
}

export function updateAdminSetting(key, value) {
  return adminRequest(`/api/admin/settings/${encodeURIComponent(key)}`, {
    method: "PATCH",
    body: JSON.stringify({ value }),
  });
}

// 1. Lấy danh sách bài viết cho Admin
export function getAdminPosts(params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, value);
    }
  }
  return adminRequest(`/api/admin/posts?${query.toString()}`);
}

// 2. Cập nhật bài viết / đổi trạng thái
export function updateAdminPost(id, data) {
  return adminRequest(`/api/admin/posts/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

// 3. Xóa bài viết
export function deleteAdminPost(id) {
  return adminRequest(`/api/admin/posts/${id}`, {
    method: "DELETE",
  });
}

export function getAdminCourses(params = {}) {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "" && v !== "all")
      query.set(k, v);
  }
  return adminRequest(`/api/admin/courses?${query}`);
}
export function syncAdminCtuCourses() {
  return adminRequest("/api/admin/courses/sync-ctu", { method: "POST" });
}
export function importAdminCourses(courses) {
  return adminRequest("/api/admin/courses/import", {
    method: "POST",
    body: JSON.stringify({ courses }),
  });
}
export function createAdminCourse(data) {
  return adminRequest("/api/admin/courses", {
    method: "POST",
    body: JSON.stringify(data),
  });
}
export function updateAdminCourse(id, data) {
  return adminRequest(`/api/admin/courses/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}
export function deleteAdminCourse(id) {
  return adminRequest(`/api/admin/courses/${id}`, { method: "DELETE" });
}

export function uploadAdminCategoryBanner(file) {
  const form = new FormData();
  form.append("file", file);
  return adminRequest("/api/admin/categories/upload-banner", {
    method: "POST",
    body: form,
  });
}
