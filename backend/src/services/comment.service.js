import { deleteUploadedImage, handleUpload } from "../config/cloudinary.js";
import { Comment, Post } from "../models/index.js";

export async function getCommentsByPost(postId) {
  return await Comment.find({ post: postId, status: "published" })
    .populate("author", "name role")
    .sort({ createdAt: 1 })
    .limit(200);
}

export async function createComment(
  postId,
  authId,
  { body, parent, parentId, mentionParent },
  imageFiles = [],
) {
  const post = await Post.findOne({ _id: postId, status: "published" });
  if (!post) throw new Error("POST_NOT_FOUND");

  const replyTo = parent || parentId || null;
  let mentionName;
  if (mentionParent === true && replyTo) {
    const target = await Comment.findOne({
      _id: replyTo,
      post: post.id,
      status: "published",
    }).populate("author", "name");
    if (target?.author && String(target.author._id) !== String(authId)) {
      mentionName = target.author.name;
    }
  }

  const images = [];
  let comment;
  try {
    for (const file of imageFiles) {
      const image = await handleUpload(
        file.buffer,
        file.originalname,
        file.mimetype,
      );
      images.push({ url: image.secure_url, publicId: image.public_id });
    }
    comment = await Comment.create({
      author: authId,
      post: post.id,
      parent: replyTo,
      mentionName,
      body: body.trim(),
      images,
    });
  } catch (error) {
    await Promise.allSettled(
      images.map(({ publicId }) => deleteUploadedImage(publicId)),
    );
    throw error;
  }

  await Post.updateOne({ _id: post.id }, { $inc: { commentCount: 1 } });
  await comment.populate("author", "name role");
  return comment;
}

export async function toggleLikeComment(commentId, userId) {
  const comment = await Comment.findById(commentId);
  if (!comment || comment.status !== "published")
    throw new Error("COMMENT_NOT_FOUND");

  const alreadyLiked = comment.likedBy.some((id) => id.toString() === userId);
  await Comment.updateOne(
    { _id: comment.id },
    alreadyLiked
      ? { $pull: { likedBy: userId } }
      : { $addToSet: { likedBy: userId } },
  );

  return {
    liked: !alreadyLiked,
    likes: comment.likedBy.length + (alreadyLiked ? -1 : 1),
  };
}

export async function updateComment(
  commentId,
  auth,
  body,
  { image, removedImageIds = [], removeMention = false } = {},
) {
  const comment = await Comment.findById(commentId);
  if (!comment) throw new Error("COMMENT_NOT_FOUND");

  const isOwner = comment.author.toString() === auth.sub;
  const isModerator = ["admin", "moderator"].includes(auth.role);
  if (!isOwner && !isModerator) throw new Error("FORBIDDEN");

  const previousImages = comment.images ?? [];
  const keptImages = image
    ? []
    : previousImages.filter((item) => !removedImageIds.includes(item.publicId));
  const text = body.trim();
  if (!text && !image && !keptImages.length) throw new Error("EMPTY_COMMENT");

  let uploaded;
  if (image)
    uploaded = await handleUpload(
      image.buffer,
      image.originalname,
      image.mimetype,
    );
  comment.$where = { updatedAt: comment.updatedAt ?? null };
  comment.body = text;
  if (removeMention) comment.mentionName = undefined;
  if (uploaded || keptImages.length !== previousImages.length) {
    comment.images = uploaded
      ? [{ url: uploaded.secure_url, publicId: uploaded.public_id }]
      : keptImages;
  }

  try {
    await comment.save();
  } catch (error) {
    if (uploaded)
      await Promise.allSettled([deleteUploadedImage(uploaded.public_id)]);
    throw error;
  }

  const keptIds = new Set(keptImages.map((item) => item.publicId));
  await Promise.allSettled(
    previousImages
      .filter((item) => item.publicId && !keptIds.has(item.publicId))
      .map((item) => deleteUploadedImage(item.publicId)),
  );
  await comment.populate("author", "name role");
  return comment;
}

export async function deleteComment(commentId, auth) {
  const comment = await Comment.findById(commentId);
  if (!comment) throw new Error("COMMENT_NOT_FOUND");

  const isOwner = comment.author.toString() === auth.sub;
  const isModerator = ["admin", "moderator"].includes(auth.role);
  if (!isOwner && !isModerator) throw new Error("FORBIDDEN");

  const level1Replies = await Comment.find({ parent: comment.id });
  const level1Ids = level1Replies.map((r) => r._id);

  const deleteResult = await Comment.deleteMany({
    $or: [
      { _id: comment.id },
      { parent: comment.id },
      { parent: { $in: level1Ids } },
    ],
  });

  const deletedCount = deleteResult.deletedCount || 1;
  await Post.updateOne(
    { _id: comment.post },
    { $inc: { commentCount: -deletedCount } },
  );
  return deletedCount;
}
