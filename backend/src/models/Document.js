import mongoose from "mongoose";
import Post from "./Post.js";

export const DOCUMENT_TYPES = [
  "Bài giảng & slide",
  "Ghi chú & tóm tắt",
  "Bài tập & thực hành",
  "Đề thi & ôn tập",
  "Báo cáo & đồ án",
  "Tài liệu tham khảo",
];

const documentSchema = new mongoose.Schema({
  status: {
    type: String,
    enum: ["pending", "published", "hidden", "rejected"],
    default: "pending",
  },
  courses: [{ type: mongoose.Schema.Types.ObjectId, ref: "Course" }],
  documentType: { type: String, trim: true, enum: DOCUMENT_TYPES },
  academicYear: { type: String, trim: true },
  downloads: { type: Number, default: 0 },
  attachments: [
    {
      _id: false,
      url: { type: String, required: true },
      publicId: { type: String, required: true },
      fileName: { type: String, required: true },
      sizeBytes: { type: Number, required: true },
      mimeType: { type: String, required: true },
    },
  ],
});

export const Document = Post.discriminator(
  "Document",
  documentSchema,
  "Tài liệu",
);
export default Document;
