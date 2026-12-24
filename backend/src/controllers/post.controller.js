import * as postService from "../services/post.service.js";

export async function getPosts(req, res, next) {
  try {
    const posts = await postService.getPosts(
      req.query,
      req.headers.authorization,
    );
    res.json(posts);
  } catch (error) {
    next(error);
  }
}

export async function getMyPosts(req, res, next) {
  try {
    res.json(await postService.getMyPosts(req.auth.sub, req.query));
  } catch (error) {
    next(error);
  }
}

export async function getDiscussionTags(req, res, next) {
  try {
    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim().normalize("NFC")
        : "";
    res.json(
      await postService.getDiscussionTags(
        search.slice(0, postService.MAX_TAG_LENGTH),
      ),
    );
  } catch (error) {
    next(error);
  }
}

export async function createPost(req, res, next) {
  try {
    const { title, body, category, type } = req.body;
    if (
      !title?.trim() ||
      (type !== "Hỏi đáp" && !body?.trim()) ||
      (type !== "Thảo luận" && !category?.trim())
    ) {
      return res
        .status(400)
        .json({ message: "Vui lòng nhập đầy đủ tiêu đề, nội dung và chủ đề." });
    }

    const images = req.files?.images ?? [];
    if (
      images.length &&
      (type === "Tài liệu" ||
        images.some(
          (image) =>
            !image.mimetype.startsWith("image/") ||
            image.size > 10 * 1024 * 1024,
        ))
    ) {
      return res
        .status(400)
        .json({
          message: "Chỉ được đính kèm tối đa 10 ảnh, mỗi ảnh tối đa 10 MB.",
        });
    }

    const post = await postService.createPost(req.auth, req.body, images);
    return res.status(201).json({
      message:
        post.status === "pending"
          ? "Đã gửi bài viết và đang chờ duyệt."
          : "Đăng bài thành công!",
      post,
    });
  } catch (error) {
    if (error.message === "ANNOUNCEMENT_FORBIDDEN") {
      return res
        .status(403)
        .json({
          message: "Chỉ quản trị viên được gửi thông báo toàn diễn đàn.",
        });
    }
    if (error.message === "USE_DOCUMENT_UPLOAD") {
      return res
        .status(400)
        .json({
          message: "Vui lòng đăng tài liệu qua chức năng Chia sẻ tài liệu.",
        });
    }
    if (error.message === "INVALID_DISCUSSION_TAGS") {
      return res
        .status(400)
        .json({
          message: `Chỉ được dùng tối đa ${postService.MAX_DISCUSSION_TAGS} tag, mỗi tag tối đa ${postService.MAX_TAG_LENGTH} ký tự, không có khoảng trắng.`,
        });
    }
    if (error.message === "INVALID_COURSE_TAG") {
      return res
        .status(400)
        .json({ message: "Hãy chọn tối đa một học phần hợp lệ." });
    }
    next(error);
  }
}

export async function getPostDetail(req, res, next) {
  try {
    const post = await postService.getPostDetail(
      req.params.id,
      req.headers.authorization,
    );
    res.json(post);
  } catch (error) {
    if (error.message === "POST_NOT_FOUND") {
      return res.status(404).json({ message: "Không tìm thấy bài viết này." });
    }
    next(error);
  }
}

export async function getPostEditHistory(req, res, next) {
  try {
    res.json(
      await postService.getPostEditHistory(
        req.params.id,
        req.headers.authorization,
      ),
    );
  } catch (error) {
    if (error.message === "POST_NOT_FOUND") {
      return res.status(404).json({ message: "Không tìm thấy bài viết này." });
    }
    next(error);
  }
}

export async function updatePost(req, res, next) {
  try {
    const post = await postService.updatePost(
      req.params.id,
      req.auth,
      req.body,
    );
    res.json(post);
  } catch (error) {
    if (error.message === "POST_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy bài viết." });
    if (error.message === "FORBIDDEN")
      return res
        .status(403)
        .json({ message: "Bạn không thể chỉnh sửa bài viết này." });
    if (error.message === "DOCUMENT_EDIT_LOCKED")
      return res
        .status(403)
        .json({
          message: "Tài liệu đang chờ duyệt hoặc đã duyệt không thể chỉnh sửa.",
        });
    if (error.message === "EDIT_LIMIT")
      return res
        .status(429)
        .json({
          message: `Bạn đã sửa 3 lần trong 30 phút. Hãy thử lại sau khoảng ${error.retryAfter} phút.`,
        });
    if (error.message === "EDIT_CONFLICT")
      return res
        .status(409)
        .json({
          message: "Bài viết vừa thay đổi. Hãy tải lại trước khi sửa tiếp.",
        });
    if (
      [
        "INVALID_EDIT",
        "INVALID_COURSE_TAG",
        "INVALID_DISCUSSION_TAGS",
      ].includes(error.message)
    )
      return res
        .status(400)
        .json({
          message: "Tiêu đề, nội dung hoặc thông tin bài viết chưa hợp lệ.",
        });
    if (error.message === "FORBIDDEN_MODERATE")
      return res
        .status(403)
        .json({ message: "Bạn không có quyền kiểm duyệt bài viết." });
    next(error);
  }
}

export async function deletePost(req, res, next) {
  try {
    await postService.deletePost(req.params.id, req.auth);
    res.status(204).end();
  } catch (error) {
    if (error.message === "POST_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy bài viết." });
    if (error.message === "FORBIDDEN")
      return res
        .status(403)
        .json({ message: "Bạn không thể xóa bài viết này." });
    next(error);
  }
}

export async function likePost(req, res, next) {
  try {
    const result = await postService.toggleLikePost(
      req.params.id,
      req.auth.sub,
    );
    res.json(result);
  } catch (error) {
    if (error.message === "POST_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy bài viết." });
    next(error);
  }
}
