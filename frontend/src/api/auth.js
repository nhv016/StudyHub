import { request, getToken } from "./client.js";

export const authApi = {
  login(account, password) {
    return request(
      "/api/auth/login",
      {
        method: "POST",
        body: JSON.stringify({ account, password }),
      },
      "none",
    );
  },

  googleLogin(credential) {
    return request(
      "/api/auth/google",
      {
        method: "POST",
        body: JSON.stringify({ credential }),
      },
      "none",
    );
  },

  submitOnboarding(payload, token) {
    const activeToken = token || getToken();
    return request(
      "/api/auth/onboarding",
      {
        method: "POST",
        body: JSON.stringify(payload),
        headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
      },
      "none",
    );
  },

  getMe(token) {
    const activeToken = token || getToken();
    return request(
      "/api/auth/me",
      {
        headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
      },
      "none",
    );
  },
};
