import * as adminService from "../services/admin.service.js";
import { parsePage } from "../utils/adminHelper.js";
import { handleUpload } from "../config/cloudinary.js";

export async function getStats(req, res, next) {
  try {
    const stats = await adminService.getSystemStats();
    res.json(stats);
  } catch (error) {
    next(error);
  }
}

export async function getReports(req, res, next) {
  try {
    const page = parsePage(req.query.page);
    const limit = Math.min(parsePage(req.query.limit, 20), 100);
    const status = String(req.query.status || "pending");
    const targetType = String(req.query.targetType || "all");
    const keyword = String(req.query.search || "").trim();

    if (!["all", "pending", "reviewed", "dismissed"].includes(status)) {
      return res
        .status(400)
        .json({ message: "Trạng thái báo cáo không hợp lệ." });
    }
    if (!["all", "post", "document", "comment"].includes(targetType)) {
      return res
        .status(400)
        .json({ message: "Loại nội dung báo cáo không hợp lệ." });
    }

    const data = await adminService.getReports({
      page,
      limit,
      status,
      targetType,
      keyword,
    });
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function updateReport(req, res, next) {
  try {
    const { status } = req.body;
    if (!["reviewed", "dismissed"].includes(status)) {
      return res
        .status(400)
        .json({ message: "Trạng thái xử lý không hợp lệ." });
    }

    const report = await adminService.updateReport(req, req.params.id, status);
    res.json({ message: "Cập nhật trạng thái báo cáo thành công.", report });
  } catch (error) {
    if (error.message === "REPORT_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy báo cáo." });
    next(error);
  }
}

export async function updateContentStatus(req, res, next) {
  try {
    const { targetType, id } = req.params;
    const { status } = req.body;

    if (!["published", "hidden"].includes(status)) {
      return res.status(400).json({ message: "Trạng thái không hợp lệ." });
    }

    const result = await adminService.updateContentStatus(
      req,
      targetType,
      id,
      status,
    );
    res.json({
      message: "Cập nhật trạng thái nội dung thành công.",
      ...result,
    });
  } catch (error) {
    if (error.message === "INVALID_TARGET")
      return res.status(400).json({ message: "Loại nội dung không hợp lệ." });
    if (error.message === "CONTENT_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy nội dung." });
    next(error);
  }
}

export async function getUsers(req, res, next) {
  try {
    const page = parsePage(req.query.page);
    const limit = Math.min(parsePage(req.query.limit, 20), 100);
    const keyword = String(req.query.search || "").trim();
    const role = String(req.query.role || "all");
    const status = String(req.query.status || "all");
    const userType = String(req.query.userType || "all");
    const scope = String(req.query.scope || "all");

    if (
      !["all", "student", "ctu_personnel", "staff"].includes(userType) ||
      !["all", "management"].includes(scope)
    ) {
      return res
        .status(400)
        .json({ message: "Bộ lọc tài khoản không hợp lệ." });
    }
    if (scope === "management" && role === "student") {
      return res
        .status(400)
        .json({ message: "Chọn quyền Quản trị viên hoặc Kiểm duyệt viên." });
    }

    if (!["all", "student", "moderator", "admin"].includes(role)) {
      return res
        .status(400)
        .json({ message: "Vai trò người dùng không hợp lệ." });
    }
    if (!["all", "active", "suspended"].includes(status)) {
      return res
        .status(400)
        .json({ message: "Trạng thái tài khoản không hợp lệ." });
    }

    const data = await adminService.getUsers({
      page,
      limit,
      role,
      status,
      keyword,
      userType,
      scope,
    });
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function updateUser(req, res, next) {
  try {
    const updates = {};
    if (req.body.status !== undefined) {
      if (!["active", "suspended"].includes(req.body.status)) {
        return res
          .status(400)
          .json({ message: "Trạng thái tài khoản không hợp lệ." });
      }
      updates.status = req.body.status;
    }

    if (req.body.role !== undefined) {
      if (!["student", "moderator", "admin"].includes(req.body.role)) {
        return res
          .status(400)
          .json({ message: "Vai trò người dùng không hợp lệ." });
      }
      updates.role = req.body.role;
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({ message: "Không có thay đổi hợp lệ." });
    }

    const user = await adminService.updateUser(req, req.params.id, updates);
    res.json({ message: "Cập nhật người dùng thành công.", user });
  } catch (error) {
    if (error.message === "CANNOT_MODIFY_SELF") {
      return res.status(400).json({
        message: "Không thể tự khóa hoặc thay đổi vai trò tài khoản hiện tại.",
      });
    }
    if (error.message === "USER_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy người dùng." });
    next(error);
  }
}

export async function getAuditLogs(req, res, next) {
  try {
    const page = parsePage(req.query.page);
    const limit = Math.min(parsePage(req.query.limit, 20), 100);
    const keyword = String(req.query.search || "").trim();
    const action = String(req.query.action || "all");
    const targetType = String(req.query.targetType || "all");
    const actorRole = String(req.query.actorRole || "all");
    const dateFrom = req.query.dateFrom ? new Date(req.query.dateFrom) : null;
    const dateTo = req.query.dateTo ? new Date(req.query.dateTo) : null;

    const data = await adminService.getAuditLogs({
      page,
      limit,
      action,
      targetType,
      actorRole,
      dateFrom,
      dateTo,
      keyword,
    });
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function uploadCategoryBanner(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Vui lòng chọn tệp ảnh." });
    }
    if (!req.file.mimetype.startsWith("image/")) {
      return res
        .status(400)
        .json({ message: "Chỉ hỗ trợ tệp hình ảnh (PNG, JPG, WEBP, GIF)." });
    }
    const fixedName = Buffer.from(req.file.originalname, "latin1").toString(
      "utf8",
    );
    const uploaded = await handleUpload(
      req.file.buffer,
      fixedName,
      req.file.mimetype,
    );
    res.json({ url: uploaded.secure_url, publicId: uploaded.public_id });
  } catch (error) {
    next(error);
  }
}

export async function getCategories(req, res, next) {
  try {
    const page = parsePage(req.query.page);
    const limit = Math.min(parsePage(req.query.limit, 20), 100);
    const keyword = String(req.query.search || "").trim();
    const type = String(req.query.type || "all");
    const status = String(req.query.status || "all");

    const data = await adminService.getCategories({
      page,
      limit,
      type,
      status,
      keyword,
    });
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function createCategory(req, res, next) {
  try {
    const name = String(req.body.name || "").trim();
    const type = req.body.type || "both";
    const description = String(req.body.description || "").trim();

    if (!name || name.length > 100) {
      return res
        .status(400)
        .json({ message: "Tên danh mục hợp lệ từ 1 đến 100 ký tự." });
    }

    const color = String(req.body.color || "#10b981").trim();
    const bannerUrl = String(req.body.bannerUrl || "").trim();
    const category = await adminService.createCategory(req, {
      name,
      type,
      description,
      color,
      bannerUrl,
    });

    res.status(201).json(category);
  } catch (error) {
    if (error.code === 11000)
      return res.status(409).json({ message: "Danh mục này đã tồn tại." });
    next(error);
  }
}

export async function updateCategory(req, res, next) {
  try {
    const category = await adminService.updateCategory(
      req,
      req.params.id,
      req.body,
    );
    res.json(category);
  } catch (error) {
    if (error.message === "CATEGORY_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy danh mục." });
    if (error.code === 11000)
      return res.status(409).json({ message: "Danh mục này đã tồn tại." });
    next(error);
  }
}

export async function deleteCategory(req, res, next) {
  try {
    await adminService.deleteCategory(req, req.params.id);
    res.json({ message: "Đã xóa danh mục thành công." });
  } catch (error) {
    if (error.message === "CATEGORY_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy danh mục." });
    if (error.message === "CATEGORY_IN_USE") {
      return res.status(409).json({
        message:
          "Không thể xóa danh mục vì vẫn còn bài viết hoặc tài liệu đang sử dụng.",
        posts: error.posts,
        documents: error.documents,
      });
    }
    next(error);
  }
}

export async function getSiteBranding(req, res, next) {
  try {
    res
      .set("Cache-Control", "no-store")
      .json(await adminService.getSiteBranding());
  } catch (error) {
    next(error);
  }
}

export async function getSettings(req, res, next) {
  try {
    const settings = await adminService.getSettings();
    res.json(settings);
  } catch (error) {
    next(error);
  }
}

export async function updateSetting(req, res, next) {
  try {
    const setting = await adminService.updateSetting(
      req,
      req.params.key,
      req.body?.value,
    );
    res.json(setting);
  } catch (error) {
    if (error.message === "INVALID_SYSTEM_SETTING") {
      return res.status(400).json({ message: "Giá trị cài đặt không hợp lệ." });
    }
    next(error);
  }
}

export async function getPosts(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.max(1, parseInt(req.query.limit) || 15);
    const data = await adminService.getAdminPosts({
      ...req.query,
      page,
      limit,
    });
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function getComments(req, res, next) {
  try {
    const status = req.query.status || "all";
    if (!["all", "published", "hidden", "reported"].includes(status)) {
      return res
        .status(400)
        .json({ message: "Bộ lọc bình luận không hợp lệ." });
    }
    const data = await adminService.getAdminComments({
      page: parsePage(req.query.page),
      limit: Math.min(parsePage(req.query.limit, 15), 100),
      search: req.query.search,
      focus: req.query.focus,
      status,
    });
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function updatePost(req, res, next) {
  try {
    const post = await adminService.updateAdminPost(
      req,
      req.params.id,
      req.body,
    );
    res.json({ message: "Cập nhật bài viết thành công.", post });
  } catch (error) {
    if (error.message === "POST_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy bài viết." });
    next(error);
  }
}

export async function deletePost(req, res, next) {
  try {
    await adminService.deleteAdminPost(req.params.id);
    res.json({ message: "Đã xóa bài viết thành công." });
  } catch (error) {
    if (error.message === "POST_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy bài viết." });
    next(error);
  }
}

export async function syncCtuCategories(req, res, next) {
  try {
    const result = await adminService.syncCtuCategories(req);
    res.json({
      message: `Đồng bộ CTU hoàn tất: thêm mới ${result.created}, cập nhật ${result.updated}, ẩn ${result.deactivated} danh mục đại cương.`,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getCourses(req, res, next) {
  try {
    const page = parsePage(req.query.page);
    const limit = Math.min(parsePage(req.query.limit, 20), 100);
    const data = await adminService.getCourses({
      page,
      limit,
      category: String(req.query.category || "all"),
      scope: String(req.query.scope || "all"),
      status: String(req.query.status || "all"),
      keyword: String(req.query.search || "").trim(),
    });
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function createCourse(req, res, next) {
  try {
    const course = await adminService.createCourse(req, req.body);
    res.status(201).json(course);
  } catch (error) {
    if (error.code === 11000)
      return res.status(409).json({ message: "Mã học phần này đã tồn tại." });
    next(error);
  }
}

export async function updateCourse(req, res, next) {
  try {
    const course = await adminService.updateCourse(
      req,
      req.params.id,
      req.body,
    );
    res.json(course);
  } catch (error) {
    if (error.message === "COURSE_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy học phần." });
    if (error.code === 11000)
      return res.status(409).json({ message: "Mã học phần bị trùng." });
    next(error);
  }
}

export async function deleteCourse(req, res, next) {
  try {
    await adminService.deleteCourse(req, req.params.id);
    res.json({ message: "Đã xóa học phần." });
  } catch (error) {
    if (error.message === "COURSE_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy học phần." });
    next(error);
  }
}

export async function syncCtuCourses(req, res, next) {
  try {
    const result = await adminService.syncCtuCourses(req);
    let sourceMessage = "";
    if (result.sourceMode === "crawl-ctu") {
      sourceMessage = `Đã crawl trực tiếp từ CTU theo ${result.programsCrawled} chương trình đào tạo.`;
      const failedQueries =
        result.branchQueriesFailed +
        result.facultyQueriesFailed +
        result.programsFailed;
      if (failedQueries) {
        sourceMessage += ` Cảnh báo: ${failedQueries} truy vấn crawl thất bại, liên kết khoa có thể chưa đầy đủ.`;
      }
      if (result.facultyFallbacks) {
        sourceMessage += ` Đã dùng danh sách theo đơn vị dự phòng cho ${result.facultyFallbacks} khoa/trường không có danh sách ngành.`;
      }
    } else if (result.sourceMode === "fallback-seed") {
      sourceMessage =
        "Cảnh báo: không lấy được dữ liệu trực tiếp, hệ thống đang dùng danh sách dự phòng nên liên kết khoa có thể thiếu.";
    }
    res.json({
      message: `Đã nạp ${result.created} môn mới, cập nhật ${result.updated} môn CTU. ${sourceMessage}`,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function importCourses(req, res, next) {
  try {
    const list = Array.isArray(req.body.courses) ? req.body.courses : [];
    if (!list.length)
      return res.status(400).json({ message: "Danh sách học phần trống." });
    const result = await adminService.importCourses(req, list);
    res.json({
      message: `Đã import ${result.created} môn mới, cập nhật ${result.updated} môn.`,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}
