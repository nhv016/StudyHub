import SystemSetting from "../models/SystemSetting.js";

export const DOCUMENT_FORMATS = {
  ".pdf": "application/pdf",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain",
};

export const AI_MODELS = ["openai/gpt-oss-20b", "openai/gpt-oss-120b"];

const defaults = Object.freeze({
  siteName: "StudyHub CTU",
  siteTagline: "Cùng nhau học hỏi, chia sẻ và tiến bộ mỗi ngày.",
  contactEmail: "admin@ctu.edu.vn",
  maintenanceMode: false,
  autoApprovePosts: true,
  autoApproveDocuments: false,
  reportThresholdToHide: 5,
  maxUploadSizeMB: 15,
  allowedFileTypes: ".pdf, .docx, .txt",
  enableDocPreview: true,
  enableAiAssistant: true,
  aiDefaultModel: AI_MODELS[0],
  maxQuizQuestions: 30,
  aiRateLimitPerHour: 60,
  requireStudentEmail: true,
});

const ranges = {
  reportThresholdToHide: [1, 50],
  maxUploadSizeMB: [1, 15],
  maxQuizQuestions: [5, 50],
  aiRateLimitPerHour: [10, 300],
};

export function normalizeSystemSetting(key, value) {
  if (!Object.hasOwn(defaults, key)) return undefined;
  if (typeof defaults[key] === "boolean")
    return typeof value === "boolean" ? value : undefined;
  if (Object.hasOwn(ranges, key)) {
    const [min, max] = ranges[key];
    return Number.isInteger(value) && value >= min && value <= max
      ? value
      : undefined;
  }
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  if (key === "siteName" || key === "siteTagline") {
    const normalized = text.replace(/\s+/g, " ");
    return normalized &&
      [...normalized].length <= (key === "siteName" ? 60 : 160)
      ? normalized
      : undefined;
  }
  if (key === "contactEmail") {
    return /^[\w.!+-]+@[\w-]+(?:\.[\w-]+)+$/.test(text) && text.length <= 254
      ? text
      : undefined;
  }
  if (key === "aiDefaultModel")
    return AI_MODELS.includes(text) ? text : undefined;
  const formats = [
    ...new Set(
      text
        .toLowerCase()
        .split(",")
        .map((item) => item.trim()),
    ),
  ];
  return formats.every((format) => Object.hasOwn(DOCUMENT_FORMATS, format))
    ? formats.join(", ")
    : undefined;
}

export async function getSystemSettings(...requestedKeys) {
  const keys = requestedKeys.length ? requestedKeys : Object.keys(defaults);
  const rows = await SystemSetting.find({ key: { $in: keys } })
    .select("key value")
    .lean();
  const saved = new Map(
    rows.map(({ key, value }) => [key, normalizeSystemSetting(key, value)]),
  );
  return Object.fromEntries(
    keys.map((key) => [key, saved.get(key) ?? defaults[key]]),
  );
}
