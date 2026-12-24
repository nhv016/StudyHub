import PostLikeNotification from "../models/PostLikeNotification.js";
// backend/src/services/interaction.service.js
import { Post, Document } from "../models/index.js";

export async function getSavedItems(userId) {
  const [posts, documents] = await Promise.all([
    Post.find({ savedBy: userId }).distinct("_id"),
    Document.find({ savedBy: userId }).distinct("_id"),
  ]);

  return {
    posts: posts.map(String),
    documents: documents.map(String),
  };
}

// Xử lý bật/tắt Like hoặc Lưu
export async function toggleInteraction(
  userId,
  targetType,
  targetId,
  action,
  { publishedOnly = false } = {},
) {
  const Model = targetType === "post" ? Post : Document;

  // 👉 ĐÃ SỬA: Cho phép tìm bài đã xuất bản (published)
  // HOẶC bài đang chờ duyệt (pending) nếu người lưu chính là tác giả (author)!
  const filter = {
    _id: targetId,
    $or: [
      { status: "published" },
      ...(!publishedOnly ? [{ author: userId, status: "pending" }] : []),
    ],
  };
  if (action === "like") {
    return togglePostLike(Model, filter, userId);
  }

  const item = await Model.findOne(filter);

  if (!item) {
    throw new Error("ITEM_NOT_FOUND");
  }

  const field = "savedBy";
  const alreadyActive = item[field].some((id) => id.toString() === userId);

  const updated = await Model.findOneAndUpdate(
    filter,
    alreadyActive
      ? { $pull: { [field]: userId } }
      : { $addToSet: { [field]: userId } },
    { new: true },
  );
  if (!updated) throw new Error("ITEM_NOT_FOUND");

  return { active: !alreadyActive, count: updated[field].length };
}

async function togglePostLike(Model, filter, userId) {
  // Mongoose does not cast values inside an update pipeline.
  const actorId = Post.schema.path("author").cast(userId);
  const likers = { $ifNull: ["$likedBy", []] };
  const updated = await Model.findOneAndUpdate(
    filter,
    [
      {
        $set: {
          likedBy: {
            $cond: [
              { $in: [actorId, likers] },
              {
                $filter: { input: likers, cond: { $ne: ["$$this", actorId] } },
              },
              { $concatArrays: [likers, [actorId]] },
            ],
          },
        },
      },
      { $set: { likeCount: { $size: "$likedBy" } } },
    ],
    { new: true },
  );
  if (!updated) throw new Error("ITEM_NOT_FOUND");

  const active = updated.likedBy.some((id) => String(id) === userId);
  if (
    active &&
    updated.status === "published" &&
    String(updated.author) !== userId
  ) {
    await PostLikeNotification.updateOne(
      { post: updated._id, actor: userId },
      { $setOnInsert: { recipient: updated.author, createdAt: new Date() } },
      { upsert: true },
    ).catch((error) => {
      if (error.code !== 11000) throw error;
    });
  }

  return { active, count: updated.likeCount };
}
