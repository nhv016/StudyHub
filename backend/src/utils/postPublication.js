export const APPROVAL_ACTION = "Phê duyệt bài viết (Đã duyệt)";
export const HIDE_ACTION = "Từ chối / Ẩn bài viết (Đã ẩn)";

export function postModerationEntry(
  status,
  actor,
  note = "",
  time = new Date(),
) {
  return {
    action: status === "published" ? APPROVAL_ACTION : HIDE_ACTION,
    actor,
    note,
    time,
  };
}

export function publicationFields(post, time) {
  return {
    publishedAt: time,
    ...(post.notifyEveryone && !post.announcedAt ? { announcedAt: time } : {}),
  };
}

export const postPublicationTime = {
  $cond: [
    { $eq: ["$status", "published"] },
    {
      $ifNull: [
        "$publishedAt",
        {
          $max: {
            $map: {
              input: {
                $filter: {
                  input: { $ifNull: ["$history", []] },
                  cond: { $eq: ["$$this.action", APPROVAL_ACTION] },
                },
              },
              in: "$$this.time",
            },
          },
        },
        "$createdAt",
      ],
    },
    "$createdAt",
  ],
};

export function withPostPublicationTime(post) {
  if (post.status !== "published" || post.publishedAt) return post;
  const approval = post.history?.findLast(
    ({ action }) => action === APPROVAL_ACTION,
  );
  if (approval?.time) post.publishedAt = approval.time;
  return post;
}
