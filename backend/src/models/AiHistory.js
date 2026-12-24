import mongoose from "mongoose";

const aiHistorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["summarize", "quiz", "chat"],
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    // Chứa toàn bộ dữ liệu linh hoạt (bản tóm tắt, bộ câu hỏi, đáp án chọn, tin nhắn chat, danh sách file...)
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true, // Tự động tạo createdAt và updatedAt
  },
);

const AiHistory = mongoose.model("AiHistory", aiHistorySchema);
export default AiHistory; 
