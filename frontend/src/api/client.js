export const USER_TOKEN_KEY = "studyhub-ctu-token";
export const ADMIN_TOKEN_KEY = "studyhub-ctu-admin-token";

export const BACKEND_URL =
  import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

export function getToken() {
  return localStorage.getItem(USER_TOKEN_KEY);
}

export function saveToken(token) {
  if (token) localStorage.setItem(USER_TOKEN_KEY, token);
  else localStorage.removeItem(USER_TOKEN_KEY);
}

export function getAdminToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function saveAdminToken(token) {
  if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
  else localStorage.removeItem(ADMIN_TOKEN_KEY);
}

export async function request(path, options = {}, authScope = "user") {
  const token =
    authScope === "admin"
      ? getAdminToken()
      : authScope === "user"
        ? getToken()
        : null;

  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${BACKEND_URL}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    throw Object.assign(
      new Error(payload?.message || `Yêu cầu thất bại (${response.status}).`),
      {
        code: payload?.code,
        status: response.status,
      },
    );
  }
  return payload;
}
