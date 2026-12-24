import mongoose from "mongoose";
import { getSystemSettings } from "./systemSettings.service.js";
import { postModerationEntry } from "../utils/postPublication.js";
import { Post, Document, Comment, Report } from "../models/index.js";

export async function createReport(
  reporterId,
  { targetType, targetId, reason },
) {
  const targets = {
    post: Post,
    document: Document,
    comment: Comment,
  };

  const Target = targets[targetType];

  if (!Target || !mongoose.isValidObjectId(targetId)) {
    throw new Error("INVALID_TARGET");
  }

  const exists = await Target.exists({ _id: targetId });
  if (!exists) {
    throw new Error("TARGET_NOT_FOUND");
  }

  const isPostReport = targetType === "post" || targetType === "document";
  const policy = isPostReport
    ? await getSystemSettings("reportThresholdToHide")
    : null;
  await Report.init();
  if (await hasReported(reporterId, { targetId, targetType }))
    throw new Error("ALREADY_REPORTED");

  let report;
  try {
    report = await Report.create({
      reporter: reporterId,
      targetType,
      targetId,
      reason: reason.trim(),
      ...(isPostReport
        ? { uniquePostReport: true }
        : { uniqueCommentReport: true }),
    });
  } catch (error) {
    if (error.code === 11000) throw new Error("ALREADY_REPORTED");
    throw error;
  }

  if (policy) {
    const reporters = await Report.distinct("reporter", {
      targetId,
      targetType: { $in: ["post", "document"] },
      status: "pending",
    });
    if (reporters.length >= policy.reportThresholdToHide) {
      const reason = "Tự động ẩn do đạt ngưỡng báo cáo.";
      await Post.updateOne(
        { _id: targetId, status: "published" },
        {
          $set: { status: "hidden", moderationReason: reason },
          $push: { history: postModerationEntry("hidden", undefined, reason) },
        },
      );
    }
  }

  return {
    id: report.id,
    status: report.status,
  };
}

export async function hasReported(reporterId, { targetId, targetType }) {
  if (
    !["post", "document", "comment"].includes(targetType) ||
    !mongoose.isObjectIdOrHexString(targetId)
  ) {
    throw new Error("INVALID_TARGET");
  }
  return Boolean(
    await Report.exists({
      reporter: reporterId,
      targetId,
      targetType:
        targetType === "comment" ? "comment" : { $in: ["post", "document"] },
    }),
  );
}
