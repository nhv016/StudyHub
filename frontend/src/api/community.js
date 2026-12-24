import { request } from "./client.js";

export function getCommunitySummary() {
  return request("/api/community/summary", {}, "none");
}

export function getCommunityContributions(period, signal) {
  const query = new URLSearchParams({ period });
  return request(`/api/community/contributions?${query}`, { signal }, "none");
}

export function reportCommunityPresence() {
  return request("/api/community/presence", { method: "POST" });
}

export function getTrendingCourses(signal) {
  return request("/api/community/trending-courses", { signal }, "none");
}
