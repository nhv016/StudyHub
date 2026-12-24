import * as documentService from "../services/document.service.js";

export async function getDocuments(req, res, next) {
  try {
    const docs = await documentService.getDocuments(req.query);
    res.json(docs);
  } catch (error) {
    next(error);
  }
}

export async function createDocument(req, res, next) {
  try {
    if (!req.files?.length)
      return res.status(400).json({ message: "Vui lòng chọn tệp tài liệu." });
    const doc = await documentService.createDocument(
      req.auth,
      req.body,
      req.files,
    );
    res.status(201).json(doc);
  } catch (error) {
    if (error.message === "ANNOUNCEMENT_FORBIDDEN") {
      return res
        .status(403)
        .json({
          message: "Chỉ quản trị viên được gửi thông báo toàn diễn đàn.",
        });
    }
    if (error.message === "INCOMPLETE_DOCUMENT") {
      return res
        .status(400)
        .json({
          message:
            "Vui lòng nhập tiêu đề, mô tả, Khoa/Trường/Viện và học phần.",
        });
    }
    if (error.message === "DOCUMENT_TOO_LARGE") {
      return res
        .status(400)
        .json({
          message: `Mỗi tệp tài liệu tối đa ${error.maxUploadSizeMB} MB.`,
        });
    }
    if (error.message === "INVALID_DOCUMENT_FILES") {
      return res
        .status(400)
        .json({
          message:
            "Chỉ được đính kèm tối đa 3 tệp theo định dạng được hệ thống cho phép.",
        });
    }
    if (error.message === "MISSING_ACADEMIC_YEAR") {
      return res
        .status(400)
        .json({ message: "Vui lòng chọn năm học cho tài liệu." });
    }
    if (error.message === "INVALID_ACADEMIC_YEAR") {
      return res.status(400).json({ message: "Năm học không hợp lệ." });
    }
    if (error.message === "INVALID_DOCUMENT_TYPE") {
      return res.status(400).json({ message: "Loại tài liệu không hợp lệ." });
    }
    if (error.message === "INVALID_COURSE_TAG") {
      return res
        .status(400)
        .json({ message: "Hãy chọn tối đa một học phần hợp lệ." });
    }
    next(error);
  }
}

export async function downloadDocument(req, res, next) {
  try {
    const result = await documentService.incrementDownload(req.params.id);
    res.json(result);
  } catch (error) {
    if (error.message === "DOC_NOT_FOUND")
      return res.status(404).json({ message: "Không tìm thấy tài liệu." });
    next(error);
  }
}
