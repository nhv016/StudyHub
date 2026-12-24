import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    actorName: { type: String, required: true },
    actorRole: {
      type: String,
      enum: ["admin", "moderator"],
      required: true,
    },
    action: { type: String, required: true, index: true },
    targetType: { type: String, required: true },
    targetId: { type: String, default: "" },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    ip: { type: String, default: "" },
  },
  { timestamps: true },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ createdAt: -1, action: 1 });
auditLogSchema.index({ createdAt: -1, targetType: 1 });
auditLogSchema.index({ createdAt: -1, actorRole: 1 });

export default mongoose.model("AuditLog", auditLogSchema);
