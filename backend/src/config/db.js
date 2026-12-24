import mongoose from "mongoose";
import User from "../models/User.js";
import Post from "../models/Post.js";

export async function connectDB() {
  if (!process.env.MONGODB_URI) {
    console.error("Thiếu MONGODB_URI trong file backend/.env.");
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    await User.updateMany(
      { userType: "staff" },
      { $set: { userType: "ctu_personnel" } },
      { timestamps: false },
    );
    await User.updateMany(
      { role: "admin", name: "Quản trị viên StudyHub" },
      { $set: { name: "Quản trị viên" } },
      { timestamps: false },
    );
    await Post.updateMany(
      { likeCount: null },
      [{ $set: { likeCount: { $size: { $ifNull: ["$likedBy", []] } } } }],
      { timestamps: false },
    );
    console.log("🍃 Đã kết nối MongoDB thành công.");
  } catch (error) {
    console.error("❌ Không thể kết nối MongoDB:", error.message);
    process.exit(1);
  }
}
