// backend/src/models/Course.js
import mongoose from "mongoose";

export function removeVietnameseTones(str = "") {
  return String(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

const courseSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 20,
    },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    credits: { type: Number, default: 3, min: 0, max: 20 },
    category: {
      type: String,
      required: true,
      trim: true,
      default: "Đại cương & Môn chung",
    },
    faculties: { type: [String], default: [], index: true },
    isGeneral: { type: Boolean, default: false, index: true },
    active: { type: Boolean, default: true, index: true },
    source: { type: String, enum: ["manual", "ctu"], default: "manual" },
    searchText: { type: String, default: "", index: true },
  },
  { timestamps: true },
);

courseSchema.pre("save", function (next) {
  this.code = String(this.code || "")
    .trim()
    .toUpperCase();
  this.searchText = removeVietnameseTones(`${this.code} ${this.name}`);
  next();
});

export const Course = mongoose.model("Course", courseSchema);
export default Course;
