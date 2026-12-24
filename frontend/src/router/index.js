import { createRouter, createWebHistory } from "vue-router";
import {
  getToken,
  getAdminToken,
  saveToken,
  saveAdminToken,
  getCurrentUser,
  getAdminCurrentUser,
} from "../api/index.js";
import NotFoundPage from "../pages/NotFoundPage.vue";
import LoginPage from "../features/auth/LoginPage.vue";
import { loginDestination } from "./loginDestination.js";

// Component rỗng đóng vai trò neo giữ vị trí cho router
const routeMarker = { render: () => null };

// Danh sách các route yêu cầu quyền quản trị
const adminRoutes = [
  "admin",
  "admin-reports",
  "admin-posts",
  "admin-comments",
  "admin-users",
  "admin-staff",
  "admin-activity",
  "admin-categories",
  "admin-settings",
];

// Danh sách các route chỉ dành riêng cho Admin tối cao (Moderator không được vào)
const adminOnlyRoutes = [
  "admin-users",
  "admin-staff",
  "admin-activity",
  "admin-categories",
  "admin-settings",
];

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", name: "forum", component: routeMarker },
    { path: "/kho-tai-lieu", name: "document-library", component: routeMarker },
    { path: "/thong-bao", name: "notifications", component: routeMarker },
    { path: "/ban-do", name: "campus-map", component: routeMarker },
    {
      path: "/cai-dat-tai-khoan",
      name: "account-settings",
      component: routeMarker,
    },

    // Route Đăng nhập
    {
      path: "/login",
      name: "login",
      component: LoginPage,
      meta: { guestOnly: true },
    },

    // Chuyển hướng các link admin cũ về /login
    { path: "/admin/login", redirect: "/login" },

    // Phân hệ Admin
    { path: "/admin", name: "admin", component: routeMarker },
    { path: "/admin/reports", name: "admin-reports", component: routeMarker },
    { path: "/admin/users", name: "admin-users", component: routeMarker },
    { path: "/admin/staff", name: "admin-staff", component: routeMarker },
    { path: "/admin/activity", name: "admin-activity", component: routeMarker },
    {
      path: "/admin/categories",
      name: "admin-categories",
      component: routeMarker,
    },
    { path: "/admin/settings", name: "admin-settings", component: routeMarker },
    { path: "/admin/posts", name: "admin-posts", component: routeMarker },
    { path: "/admin/comments", name: "admin-comments", component: routeMarker },

    // Trang 404
    { path: "/:pathMatch(.*)*", name: "not-found", component: NotFoundPage },
  ],
});

function loginRoute(to, unavailable = false) {
  return {
    name: "login",
    query: {
      ...(to.name !== "forum" || to.fullPath !== "/"
        ? { redirect: to.fullPath }
        : {}),
      ...(unavailable ? { unavailable: "1" } : {}),
    },
    replace: true,
  };
}

function clearSession() {
  saveToken(null);
  saveAdminToken(null);
  localStorage.removeItem("user");
}

router.beforeEach(async (to) => {
  const userToken = getToken();
  const adminToken = getAdminToken();
  if (!userToken && !adminToken) {
    localStorage.removeItem("user");
    return to.meta.guestOnly || loginRoute(to);
  }

  let user;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const verify = userToken ? getCurrentUser : getAdminCurrentUser;
    user = await verify({ signal: controller.signal });
  } catch (error) {
    if (userToken !== getToken() || adminToken !== getAdminToken())
      return false;
    const invalidSession = [401, 403].includes(error.status);
    if (invalidSession) clearSession();
    return to.meta.guestOnly || loginRoute(to, !invalidSession);
  } finally {
    clearTimeout(timeout);
  }

  if (userToken !== getToken() || adminToken !== getAdminToken()) return false;
  if (!user?.isProfileCompleted) {
    clearSession();
    return to.meta.guestOnly || loginRoute(to);
  }

  const {
    dateOfBirth: _dateOfBirth,
    gender: _gender,
    phoneNumber: _phoneNumber,
    address: _address,
    ...sessionUser
  } = user;
  localStorage.setItem("user", JSON.stringify(sessionUser));
  if (!userToken) saveToken(adminToken);

  if (to.meta.guestOnly)
    return loginDestination(router, to.query.redirect, user.role);
  if (!adminRoutes.includes(to.name)) return true;
  if (!["admin", "moderator"].includes(user.role)) {
    return { name: "forum", replace: true };
  }
  if (adminOnlyRoutes.includes(to.name) && user.role !== "admin") {
    return { name: "admin", replace: true };
  }
  saveAdminToken(userToken || adminToken);
  return true;
});

export default router;
