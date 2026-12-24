import { request } from "./client.js";
import { mapPost } from "../utils/formatters.js";

export function saveAccount(fields) {
  return request("/api/auth/me", {
    method: "PATCH",
    body: JSON.stringify(fields),
  });
}

export function getFavoriteTopics() {
  return request("/api/auth/me/favorite-topics");
}

export function saveFavoriteTopics(topicIds) {
  return request("/api/auth/me/favorite-topics", {
    method: "PUT",
    body: JSON.stringify({ topicIds }),
  });
}

export function setupPassword(newPassword) {
  return request("/api/auth/me/password", {
    method: "POST",
    body: JSON.stringify({ newPassword }),
  });
}

export function changePassword(currentPassword, newPassword) {
  return request("/api/auth/me/password", {
    method: "PUT",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function loadAccountPosts({
  scope,
  status,
  page,
  userId,
  signal,
}) {
  const query = new URLSearchParams({ scope, status, page });
  const { items, hasMore } = await request(`/api/posts/mine?${query}`, {
    signal,
  });
  return { items: items.map((item) => mapPost(item, userId)), hasMore };
}

export function editAccountPost(id, fields) {
  return request(`/api/posts/${id}`, {
    method: "PATCH",
    body: JSON.stringify(fields),
  });
}
