import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth } from "../middleware/auth.js";
import Comment from "../models/Comment.js";
import Post from "../models/Post.js";
import PostLikeNotification from "../models/PostLikeNotification.js";
import { APPROVAL_ACTION, HIDE_ACTION } from "../utils/postPublication.js";
import User from "../models/User.js";

const router = Router();
router.use(requireAuth);

async function loadNotificationItems({ _id: userId, createdAt }) {
  const [comments, likes, moderation, announcements] = await Promise.all([
    Comment.aggregate([
      { $match: { status: "published", author: { $ne: userId } } },
      {
        $lookup: {
          from: Post.collection.name,
          localField: "post",
          foreignField: "_id",
          as: "post",
        },
      },
      { $unwind: "$post" },
      { $match: { "post.status": "published" } },
      {
        $lookup: {
          from: Comment.collection.name,
          localField: "parent",
          foreignField: "_id",
          as: "parentComment",
        },
      },
      {
        $match: {
          $or: [
            { "post.author": userId, parent: null },
            {
              parentComment: {
                $elemMatch: { author: userId, status: "published" },
              },
            },
          ],
        },
      },
      { $sort: { createdAt: -1, _id: -1 } },
      { $limit: 50 },
      {
        $lookup: {
          from: User.collection.name,
          localField: "author",
          foreignField: "_id",
          as: "actor",
        },
      },
      {
        $project: {
          type: { $literal: "comment" },
          author: { $arrayElemAt: ["$actor.name", 0] },
          postId: "$post._id",
          title: "$post.title",
          excerpt: { $substrCP: [{ $ifNull: ["$body", ""] }, 0, 160] },
          createdAt: 1,
          isReply: { $in: [userId, "$parentComment.author"] },
        },
      },
    ]),
    PostLikeNotification.aggregate([
      { $match: { recipient: userId } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $lookup: {
          from: Post.collection.name,
          localField: "post",
          foreignField: "_id",
          as: "post",
        },
      },
      { $unwind: "$post" },
      { $limit: 50 },
      {
        $lookup: {
          from: User.collection.name,
          localField: "actor",
          foreignField: "_id",
          as: "actor",
        },
      },
      {
        $project: {
          type: { $literal: "like" },
          author: { $arrayElemAt: ["$actor.name", 0] },
          postId: "$post._id",
          title: "$post.title",
          createdAt: 1,
        },
      },
    ]),
    Post.aggregate([
      { $match: { author: userId } },
      { $unwind: "$history" },
      {
        $match: {
          "history.action": { $in: [APPROVAL_ACTION, HIDE_ACTION] },
          "history.time": { $type: "date" },
        },
      },
      {
        $project: {
          _id: "$history._id",
          type: {
            $cond: [
              { $eq: ["$history.action", APPROVAL_ACTION] },
              "approved",
              "hidden",
            ],
          },
          author: { $literal: "Ban quản trị" },
          postId: "$_id",
          title: 1,
          excerpt: "$history.note",
          createdAt: "$history.time",
        },
      },
      { $sort: { createdAt: -1, _id: -1 } },
      { $limit: 50 },
    ]),
    Post.aggregate([
      {
        $match: {
          status: "published",
          author: { $ne: userId },
          announcedAt: { $gte: createdAt ?? new Date(0) },
        },
      },
      { $sort: { announcedAt: -1, _id: -1 } },
      { $limit: 50 },
      {
        $project: {
          type: { $literal: "announcement" },
          author: { $literal: "Ban quản trị" },
          postId: "$_id",
          title: 1,
          createdAt: "$announcedAt",
        },
      },
    ]),
  ]);

  return [...comments, ...likes, ...moderation, ...announcements]
    .sort(
      (a, b) =>
        b.createdAt - a.createdAt || String(b._id).localeCompare(String(a._id)),
    )
    .slice(0, 50);
}

router.get("/", async (req, res, next) => {
  try {
    const account = await User.findById(req.auth.sub)
      .select("+notificationsReadAt +readNotificationIds")
      .lean();
    if (!account || account.status === "suspended") return res.sendStatus(403);

    const items = await loadNotificationItems(account);
    const readIds = new Set(account.readNotificationIds);
    res.json(
      items.map((item) => ({
        ...item,
        unread:
          !readIds.has(`${item.type}:${item._id}`) &&
          (!account.notificationsReadAt ||
            item.createdAt > account.notificationsReadAt),
      })),
    );
  } catch (error) {
    next(error);
  }
});

router.post("/read", async (req, res, next) => {
  try {
    const { notificationId, type } = req.body ?? {};
    const accountFilter = { _id: req.auth.sub, status: { $ne: "suspended" } };
    if (notificationId !== undefined || type !== undefined) {
      if (
        !mongoose.isObjectIdOrHexString(notificationId) ||
        !["comment", "like", "approved", "hidden", "announcement"].includes(
          type,
        )
      ) {
        return res.status(400).json({ message: "Thông báo không hợp lệ." });
      }
      const account = await User.findOne(accountFilter)
        .select("+notificationsReadAt")
        .lean();
      if (!account) return res.sendStatus(403);
      const items = await loadNotificationItems(account);
      const item = items.find(
        (entry) => entry.type === type && String(entry._id) === notificationId,
      );
      if (!item)
        return res.status(404).json({ message: "Không tìm thấy thông báo." });
      if (
        !account.notificationsReadAt ||
        item.createdAt > account.notificationsReadAt
      ) {
        await User.updateOne(
          {
            ...accountFilter,
            $or: [
              { notificationsReadAt: null },
              { notificationsReadAt: { $lt: item.createdAt } },
            ],
          },
          { $addToSet: { readNotificationIds: `${item.type}:${item._id}` } },
          { timestamps: false },
        );
      }
      return res.sendStatus(204);
    }

    const result = await User.updateOne(
      accountFilter,
      {
        $max: { notificationsReadAt: new Date() },
        $unset: { readNotificationIds: 1 },
      },
      { timestamps: false },
    );
    if (!result.matchedCount) return res.sendStatus(403);
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

export default router;
