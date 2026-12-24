import mongoose from "mongoose";
import Post from "./Post.js";
import postImageSchema from "./PostImage.js";

const questionSchema = new mongoose.Schema({
  isAcademic: { type: Boolean, default: false },
  images: [postImageSchema],
  courses: [{ type: mongoose.Schema.Types.ObjectId, ref: "Course" }],
});

export default Post.discriminator("Question", questionSchema, "Hỏi đáp");
