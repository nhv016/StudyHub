export function bannerStorageKey(accountId) {
  return `studyhub_hide_banner_${accountId || "guest"}`;
}

export function isBannerVisible(key, preference) {
  if (sessionStorage.getItem(key) === "true") return false;
  if (typeof preference === "boolean") return preference;
  return localStorage.getItem(key) !== "true";
}
