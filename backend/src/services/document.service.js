import { canSendAnnouncement } from "./announcement.service.js";
import {
  DOCUMENT_FORMATS,
  getSystemSettings,
} from "./systemSettings.service.js";
import {
  postPublicationTime,
  publicationFields,
} from "../utils/postPublication.js";
// backend/src/services/document.service.js
import { Document, DOCUMENT_TYPES } from "../models/Document.js";
import {
  deleteUploadedDocument,
  deleteUploadedImage,
  handleUpload,
} from "../config/cloudinary.js";
import {
  findCourseIdsByCode,
  postCoursesPopulation,
  resolveValidCourses,
} from "./course.service.js";

export async function getDocuments(query) {
  const filter = { status: "published" };
  if (query.category) filter.category = query.category;
  if (typeof query.search === "string" && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const courseIds = await findCourseIdsByCode(new RegExp(escaped, "i"));
    filter.$or = [
      { title: { $regex: escaped, $options: "i" } },
      { body: { $regex: escaped, $options: "i" } },
      { category: { $regex: escaped, $options: "i" } },
      { tags: { $regex: escaped, $options: "i" } },
      { documentType: { $regex: escaped, $options: "i" } },
      { academicYear: { $regex: escaped, $options: "i" } },
      { "attachments.fileName": { $regex: escaped, $options: "i" } },
      { courses: { $in: courseIds } },
    ];
  }
  const paginated = query.page !== undefined;
  const pageNumber = Number(query.page);
  const page =
    Number.isSafeInteger(pageNumber) && pageNumber > 0 && pageNumber <= 1000000
      ? pageNumber
      : 1;
  const pageSize = paginated ? 25 : 50;
  const documents = await Document.aggregate([
    { $match: filter },
    { $set: { publishedAt: postPublicationTime } },
    { $sort: { publishedAt: -1, _id: -1 } },
    { $skip: (page - 1) * pageSize },
    { $limit: pageSize + (paginated ? 1 : 0) },
    { $project: { editRevision: 0, editVersions: 0 } },
  ]);
  await Document.populate(documents, [
    { path: "author", select: "name role" },
    postCoursesPopulation,
  ]);

  const items = documents.slice(0, pageSize).map((item) => {
    const file = item.attachments?.[0] || {
      url: item.attachment?.url,
      fileName: item.attachment?.fileName,
      sizeBytes: item.attachment?.fileSize,
      mimeType: item.attachment?.fileType,
    };
    return { ...item, ...file, description: item.body };
  });

  return paginated ? { items, hasMore: documents.length > pageSize } : items;
}

export async function createDocument(auth, body, files) {
  const notifyEveryone = await canSendAnnouncement(auth, body.notifyEveryone);
  const fileList = Array.isArray(files) ? files : files ? [files] : [];
  const { allowedFileTypes, maxUploadSizeMB, autoApproveDocuments } =
    await getSystemSettings(
      "allowedFileTypes",
      "maxUploadSizeMB",
      "autoApproveDocuments",
    );
  const formats = allowedFileTypes.split(", ");
  if (fileList.some((file) => file.size > maxUploadSizeMB * 1024 * 1024)) {
    throw Object.assign(new Error("DOCUMENT_TOO_LARGE"), { maxUploadSizeMB });
  }
  const documentType =
    typeof body.documentType === "string"
      ? body.documentType.trim()
      : body.documentType;
  if (!DOCUMENT_TYPES.includes(documentType)) {
    throw new Error("INVALID_DOCUMENT_TYPE");
  }
  if (
    !fileList.length ||
    fileList.length > 3 ||
    fileList.some(
      (file) =>
        !formats.some(
          (format) =>
            file.mimetype === DOCUMENT_FORMATS[format] &&
            file.originalname.toLowerCase().endsWith(format),
        ),
    )
  ) {
    throw new Error("INVALID_DOCUMENT_FILES");
  }

  const academicYear =
    typeof body.academicYear === "string"
      ? body.academicYear.trim()
      : body.academicYear;
  if (academicYear === undefined || academicYear === "")
    throw new Error("MISSING_ACADEMIC_YEAR");
  const years =
    typeof academicYear === "string" && /^(\d{4})–(\d{4})$/.exec(academicYear);
  if (!years || Number(years[2]) !== Number(years[1]) + 1)
    throw new Error("INVALID_ACADEMIC_YEAR");

  const title = body.title?.trim();
  const description = body.description?.trim();
  const category = body.category?.trim();
  const courseIds = await resolveValidCourses(body.courseCode ?? body.tags);
  if (
    !title ||
    !description ||
    description.length > 2000 ||
    !category ||
    !courseIds.length
  ) {
    throw new Error("INCOMPLETE_DOCUMENT");
  }

  const attachments = [];
  const uploadedFiles = [];
  try {
    for (const file of fileList) {
      const fileName = Buffer.from(file.originalname, "latin1").toString(
        "utf8",
      );
      const uploaded = await handleUpload(file.buffer, fileName, file.mimetype);
      uploadedFiles.push(uploaded);
      attachments.push({
        url: uploaded.secure_url,
        publicId: uploaded.public_id,
        fileName,
        sizeBytes: file.size,
        mimeType: file.mimetype,
      });
    }

    return await Document.create({
      author: auth.sub,
      ...(notifyEveryone ? { notifyEveryone } : {}),
      title,
      body: description,
      category,
      documentType,
      academicYear,
      courses: courseIds,
      attachments,
      status: autoApproveDocuments ? "published" : "pending",
      ...(autoApproveDocuments
        ? publicationFields({ notifyEveryone }, new Date())
        : {}),
      history: [
        {
          action: "Gửi tài liệu",
          user: "Tác giả bài viết",
          note: autoApproveDocuments
            ? "Tài liệu được tự động xuất bản."
            : "Đang chờ Ban Quản Trị duyệt.",
        },
      ],
    });
  } catch (error) {
    const cleanup = await Promise.allSettled(
      uploadedFiles.map(({ public_id, resource_type }) =>
        resource_type === "image"
          ? deleteUploadedImage(public_id)
          : deleteUploadedDocument(public_id),
      ),
    );
    for (const result of cleanup) {
      if (result.status === "rejected")
        console.error("Không thể xóa tệp đã tải lên:", result.reason);
    }
    throw error;
  }
}

export async function incrementDownload(id) {
  const filter = { _id: id, status: "published" };
  const update = { $inc: { downloads: 1 } };
  const doc = await Document.findOneAndUpdate(filter, update, { new: true });
  if (!doc) throw new Error("DOC_NOT_FOUND");
  return {
    url:
      doc.attachments?.[0]?.url || doc.get("attachment")?.url || doc.get("url"),
    downloads: doc.downloads,
  };
}
