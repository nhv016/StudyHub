import mongoose from "mongoose";
import Post from "./Post.js";
import postImageSchema from "./PostImage.js";

const discussionSchema = new mongoose.Schema({
  images: [postImageSchema],
  tags: [{ type: String, trim: true }],
});

export default Post.discriminator("Discussion", discussionSchema, "Thảo luận");
