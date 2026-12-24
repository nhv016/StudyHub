import { v2 as cloudinary } from "cloudinary";
import multer from "multer";
import path from "path";
import { randomUUID } from "node:crypto";

// Khởi tạo cấu hình Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Danh sách MIME type được phép (Tài liệu + Hình ảnh)
const ALLOWED_DOC_TYPES = [
  "application/pdf",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
];

// Cấu hình Multer upload
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (_req, file, callback) => {
    const isAllowed =
      ALLOWED_DOC_TYPES.includes(file.mimetype) ||
      ALLOWED_IMAGE_TYPES.includes(file.mimetype);

    callback(
      isAllowed
        ? null
        : new Error(
            "Chỉ hỗ trợ tài liệu (PDF, TXT, DOCX) hoặc ảnh (PNG, JPG, WEBP, GIF).",
          ),
      isAllowed,
    );
  },
});

// Hàm upload buffer lên Cloudinary (tự động phân biệt ảnh vs tài liệu)
export function handleUpload(buffer, filename, mimetype = "") {
  const ext = path.extname(filename).toLowerCase();
  const baseName =
    path.basename(filename, ext).replace(/[^a-zA-Z0-9]/g, "_") || "upload";

  const isImage =
    mimetype.startsWith("image/") ||
    [".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext);

  // Với ảnh: Cloudinary tự thêm đuôi chuẩn nên public_id không cần ext (tránh bị .png.png)
  // Với tài liệu raw: giữ ext trong public_id để link tải về đúng định dạng
  const publicId = isImage
    ? `${randomUUID()}-${baseName}`
    : `${randomUUID()}-${baseName}${ext}`;

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: isImage ? "image" : "raw",
        folder: isImage ? "studyhub-ctu/images" : "studyhub-ctu",
        public_id: publicId,
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(buffer);
  });
}

export function deleteUploadedImage(publicId) {
  return cloudinary.uploader.destroy(publicId, { resource_type: "image" });
}

export function deleteUploadedDocument(publicId) {
  return cloudinary.uploader.destroy(publicId, { resource_type: "raw" });
}
