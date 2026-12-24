import * as commentService from "../services/comment.service.js";

const imageTypes = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);
const imageError = "Chỉ hỗ trợ ảnh PNG, JPG, WEBP, GIF tối đa 10 MB mỗi ảnh.";

function isValidImage({ mimetype, size }) {
  return imageTypes.has(mimetype) && size <= 10 * 1024 * 1024;
}

export async function getComments(req, res, next) {
  try {
    const comments = await commentService.getCommentsByPost(req.params.id);
    res.json(comments);
  } catch (error) {
    next(error);
  }
}

export async function createComment(req, res, next) {
  try {
    const { body = "" } = req.body ?? {};
    const images = req.files ?? [];
    if (
      typeof body !== "string" ||
      body.trim().length > 3000 ||
      (!body.trim() && !images.length)
    ) {
      return res
        .status(400)
        .json({ message: "Nhập tối đa 3.000 ký tự hoặc đính kèm ảnh." });
    }
    if (images.some((image) => !isValidImage(image))) {
      return res.status(400).json({ message: imageError });
    }
    const comment = await commentService.createComment(
      req.params.id,
      req.auth.sub,
      {
        ...req.body,
        body,
        mentionParent: [true, "true"].includes(req.body.mentionParent),
      },
      images,
    );
    res.status(201).json(comment);
  } catch (error) {
    if (error.message === "POST_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy bài viết." });
    next(error);
  }
}

export async function likeComment(req, res, next) {
  try {
    const result = await commentService.toggleLikeComment(
      req.params.id,
      req.auth.sub,
    );
    res.json(result);
  } catch (error) {
    if (error.message === "COMMENT_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy bình luận." });
    next(error);
  }
}

export async function updateComment(req, res, next) {
  try {
    const {
      body,
      removedImageIds = [],
      removeMention = false,
    } = req.body ?? {};
    const image = req.files?.[0];
    if (
      typeof body !== "string" ||
      body.trim().length > 3000 ||
      !Array.isArray(removedImageIds) ||
      removedImageIds.some((id) => typeof id !== "string")
    ) {
      return res
        .status(400)
        .json({ message: "Dữ liệu chỉnh sửa bình luận không hợp lệ." });
    }
    if (image && !isValidImage(image))
      return res.status(400).json({ message: imageError });
    const comment = await commentService.updateComment(
      req.params.id,
      req.auth,
      body,
      {
        image,
        removedImageIds,
        removeMention: removeMention === true || removeMention === "true",
      },
    );
    res.json(comment);
  } catch (error) {
    if (error.message === "COMMENT_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy bình luận." });
    if (error.message === "FORBIDDEN")
      return res
        .status(403)
        .json({ message: "Bạn không có quyền sửa bình luận này." });
    if (error.message === "EMPTY_COMMENT")
      return res
        .status(400)
        .json({ message: "Nhập nội dung hoặc giữ lại một ảnh." });
    if (error.name === "DocumentNotFoundError")
      return res
        .status(409)
        .json({
          message: "Bình luận đã thay đổi. Vui lòng tải lại và thử lại.",
        });
    next(error);
  }
}

export async function deleteComment(req, res, next) {
  try {
    const deletedCount = await commentService.deleteComment(
      req.params.id,
      req.auth,
    );
    res.json({ message: "Đã xóa bình luận thành công.", deletedCount });
  } catch (error) {
    if (error.message === "COMMENT_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy bình luận." });
    if (error.message === "FORBIDDEN")
      return res
        .status(403)
        .json({ message: "Bạn không có quyền xóa bình luận này." });
    next(error);
  }
}
