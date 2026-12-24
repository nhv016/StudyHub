const avatarColors = ["mint", "peach", "blue", "purple"];

export function getStudentNumber(account) {
  const username = account?.username || "";
  return account?.userType === "student" && /^[a-z]\d{7}$/i.test(username)
    ? username.toUpperCase()
    : "";
}

export function initials(name = "Sinh viên") {
  if (!name) return "SV";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (
    parts[parts.length - 2][0] + parts[parts.length - 1][0]
  ).toUpperCase();
}

export function colorFor(name = "") {
  return avatarColors[
    [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) %
      avatarColors.length
  ];
}

export function timeAgo(value) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60000),
  );
  if (minutes < 1) return "Vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

export function formatAdminDisplayName(name) {
  return name?.replace(/^Quản trị viên StudyHub(?=$| \()/, "Quản trị viên");
}

export function getPostCourseCodes(post) {
  if (post.type === "Thảo luận") return [];
  const codes = (post.courses ?? [])
    .map((course) => course?.code)
    .filter(Boolean);
  return codes.length ? codes : post.tags || [];
}

export function mapPost(post, userId) {
  const author = post.author?.name || "Sinh viên CTU";
  const authorId = post.author?._id || post.author?.id || post.author;
  const isMine = Boolean(userId && String(authorId) === String(userId));

  const hasAttachment = Boolean(post.attachment && post.attachment.url);
  const fileType = post.attachment?.fileType || "";
  const fileName = post.attachment?.fileName || "";
  const fileSize = post.attachment?.fileSize || 0;
  const isImage =
    hasAttachment &&
    (fileType.startsWith("image/") ||
      /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(fileName));

  let displaySize = "Tài liệu";
  if (fileSize > 0) {
    if (fileSize < 1024 * 1024)
      displaySize = `${Math.round(fileSize / 1024)} KB`;
    else displaySize = `${(fileSize / (1024 * 1024)).toFixed(1)} MB`;
  }

  return {
    id: post._id,
    authorId,
    isMine,
    apiType: "post",
    type: post.type || "Thảo luận",
    status: post.status || "published",
    isPinned: Boolean(post.isPinned),
    author,
    initials: initials(author),
    color: colorFor(author),
    authorRole: post.author?.role,
    role: authorRoleLabel(post.author?.role),
    time: timeAgo(
      post.status === "published"
        ? post.publishedAt || post.createdAt
        : post.createdAt,
    ),
    title: post.title,
    body: post.body,
    category: post.category,
    documentType: post.documentType,
    academicYear: post.academicYear,
    isAcademic: post.isAcademic === true,
    attachments: (post.attachments ?? []).map((attachment) => ({
      file: attachment.fileName,
      icon: attachment.mimeType?.includes("pdf") ? "📘" : "📄",
      size: attachment.sizeBytes
        ? `${(attachment.sizeBytes / 1024 / 1024).toFixed(1)} MB`
        : "Tệp học tập",
      documentUrl: attachment.url,
    })),
    tags: (post.type || "Thảo luận") === "Thảo luận" ? post.tags || [] : [],
    courseCodes: getPostCourseCodes(post),
    courseNames: (post.courses ?? [])
      .map((course) => course?.name)
      .filter(Boolean),
    courseLabels: getPostCourseCodes(post).map((code) => {
      const name = post.courses?.find((course) => course?.code === code)?.name;
      return name ? `${code} · ${name}` : code;
    }),
    file: hasAttachment ? fileName : null,
    fileType,
    isImage,
    imageUrls: (post.images || []).map((image) => image.url).filter(Boolean),
    documentUrl: hasAttachment ? post.attachment.url : null,
    size: displaySize,
    icon: fileType.includes("pdf")
      ? "📘"
      : fileType.includes("word") || fileType.includes("document")
        ? "📝"
        : "📄",
    likes: post.likedBy?.length || 0,
    comments: post.commentCount || 0,
    isLiked: post.likedBy?.some((id) => String(id) === String(userId)) || false,
    isSaved: post.savedBy?.some((id) => String(id) === String(userId)) || false,
    createdAt: post.createdAt,
    publishedAt: post.status === "published" ? post.publishedAt : null,
  };
}

function authorRoleLabel(role) {
  if (role === "admin") return "Quản trị viên";
  if (role === "moderator") return "Điều hành viên";
  return "Sinh viên CTU";
}
