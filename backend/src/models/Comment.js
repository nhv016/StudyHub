import mongoose from "mongoose";
import postImageSchema from "./PostImage.js";

const commentSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: true,
    },
    parent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Comment",
      default: null,
    },
    body: { type: String, default: "", maxlength: 3000 },
    images: [postImageSchema],
    mentionName: { type: String },
    likedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    status: {
      type: String,
      enum: ["published", "hidden"],
      default: "published",
    },
  },
  { timestamps: true },
);

export const Comment = mongoose.model("Comment", commentSchema);
export default Comment;
