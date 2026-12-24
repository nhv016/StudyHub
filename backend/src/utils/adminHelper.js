import { AuditLog, User } from "../models/index.js";

export function parsePage(value, fallback = 1) {
  return Math.max(Number.parseInt(value, 10) || fallback, 1);
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildPagination(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

// Hàm ghi lại vết hoạt động của Admin/Moderator vào CSDL
export async function writeAudit(
  req,
  action,
  targetType,
  targetId,
  details = {},
) {
  const actor = await User.findById(req.auth?.sub).select("name role");
  if (!actor) return;

  await AuditLog.create({
    actor: actor._id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    targetType,
    targetId: String(targetId || ""),
    details,
    ip: req.ip || "",
  });
}
