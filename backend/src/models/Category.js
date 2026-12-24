// backend/src/models/Category.js
import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, trim: true },
    ctuKey: { type: String, trim: true, index: true },
    source: { type: String, enum: ["manual", "ctu"], default: "manual" },
    description: { type: String, trim: true, default: "" },
    type: { type: String, enum: ["post", "document", "both"], default: "both" },
    active: { type: Boolean, default: true },
    color: { type: String, default: "#10b981" },
    bannerUrl: { type: String, trim: true, default: "" },
  },
  { timestamps: true },
);

export default mongoose.model("Category", categorySchema);
