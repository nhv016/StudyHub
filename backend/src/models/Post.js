import mongoose from "mongoose";

const postSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    body: { type: String, default: "", maxlength: 12000 },
    category: {
      type: String,
      trim: true,
      required() {
        return (this.type ?? this.getFilter?.().type) !== "Thảo luận";
      },
    },

    // 👉 1. Hỗ trợ 3 loại nội dung học thuật
    type: {
      type: String,
      enum: ["Hỏi đáp", "Thảo luận", "Tài liệu"],
      default: "Thảo luận",
    },

    // 👉 4. Vòng đời trạng thái bài viết
    status: {
      type: String,
      enum: ["pending", "published", "hidden", "rejected"],
      default: "published",
    },

    publishedAt: Date,
    notifyEveryone: Boolean,
    announcedAt: Date,
    likedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    savedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    likeCount: { type: Number, default: 0, min: 0 },
    commentCount: { type: Number, default: 0 },

    isPinned: { type: Boolean, default: false },
    moderationReason: { type: String, default: "" },

    editRevision: { type: Number, default: 0, select: false },
    editVersions: {
      type: [
        { _id: false, savedAt: Date, snapshot: mongoose.Schema.Types.Mixed },
      ],
      default: [],
      select: false,
    },

    history: [
      {
        actor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        action: { type: String, default: "Cập nhật bài viết" },
        user: { type: String, default: "Ban Quản Trị" },
        note: { type: String, default: "" },
        time: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true, discriminatorKey: "type" },
);

// Tạo text index phục vụ tìm kiếm bài viết và mã môn học
postSchema.index({ title: "text", body: "text", tags: "text" });
postSchema.index({ courses: 1 });
postSchema.index({ announcedAt: -1 }, { sparse: true });

export const Post = mongoose.model("Post", postSchema);
export default Post;
