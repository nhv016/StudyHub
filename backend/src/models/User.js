// backend/src/models/User.js
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    username: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 30,
    },
    passwordHash: { type: String, required: false },
    role: {
      type: String,
      enum: ["student", "moderator", "admin"],
      default: "student",
    },
    userType: {
      type: String,
      enum: ["student", "ctu_personnel"],
      default: "student",
    },
    dateOfBirth: { type: String, trim: true }, // 👉 Ngày sinh (dạng YYYY-MM-DD hoặc DD/MM/YYYY)
    // Thêm vào schema trong backend/src/models/User.js
    gender: {
      type: String,
      enum: ["Nam", "Nữ", "Khác", ""],
      default: "",
    },
    phoneNumber: { type: String, trim: true }, // 👉 Số điện thoại
    address: { type: String, trim: true, default: "" },
    googleId: { type: String, sparse: true },
    isProfileCompleted: { type: Boolean, default: false },
    faculty: { type: String, trim: true, default: "" },
    showBanner: Boolean,
    favoriteTopicIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Category" }],
      default: undefined,
    },
    notificationsReadAt: { type: Date, select: false },
    readNotificationIds: { type: [String], select: false, default: [] },
    lastActiveAt: { type: Date, index: true, select: false },
    status: { type: String, enum: ["active", "suspended"], default: "active" },
  },
  { timestamps: true },
);

export const User = mongoose.model("User", userSchema);
export default User;
