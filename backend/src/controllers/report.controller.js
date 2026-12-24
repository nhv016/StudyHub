import * as reportService from "../services/report.service.js";

export async function createReport(req, res, next) {
  try {
    const { targetType, targetId, reason } = req.body;

    if (!reason?.trim()) {
      return res.status(400).json({ message: "Vui lòng nhập lý do báo cáo." });
    }

    const result = await reportService.createReport(req.auth.sub, {
      targetType,
      targetId,
      reason,
    });

    return res.status(201).json(result);
  } catch (error) {
    if (error.message === "INVALID_TARGET") {
      return res
        .status(400)
        .json({ message: "Loại nội dung báo cáo không hợp lệ." });
    }
    if (error.message === "ALREADY_REPORTED") {
      return res.status(409).json({
        code: "ALREADY_REPORTED",
        message:
          req.body?.targetType === "comment"
            ? "Bạn đã báo cáo bình luận này rồi."
            : "Bạn đã báo cáo bài viết này rồi.",
      });
    }
    if (error.message === "TARGET_NOT_FOUND") {
      return res
        .status(404)
        .json({ message: "Không tìm thấy nội dung cần báo cáo." });
    }
    next(error);
  }
}

export async function getReportStatus(req, res, next) {
  try {
    const reported = await reportService.hasReported(req.auth.sub, req.params);
    res.set("Cache-Control", "no-store").json({ reported });
  } catch (error) {
    if (error.message === "INVALID_TARGET") {
      return res
        .status(400)
        .json({ message: "Loại nội dung báo cáo không hợp lệ." });
    }
    next(error);
  }
}
