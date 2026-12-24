import mongoose from "mongoose";

const schema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
  createdAt: { type: Date, required: true },
});

schema.index({ post: 1, actor: 1 }, { unique: true });
schema.index({ recipient: 1, createdAt: -1, _id: -1 });

export default mongoose.model("PostLikeNotification", schema);
