import mongoose from "mongoose";

const reportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    targetType: {
      type: String,
      enum: ["post", "document", "comment"],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    uniquePostReport: { type: Boolean },
    uniqueCommentReport: { type: Boolean },
    reason: { type: String, required: true, maxlength: 500 },
    status: {
      type: String,
      enum: ["pending", "reviewed", "dismissed"],
      default: "pending",
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Older reports remain intact; new post reports are protected against concurrent submissions.
reportSchema.index(
  { reporter: 1, targetId: 1 },
  { unique: true, partialFilterExpression: { uniquePostReport: true } },
);

// Apply the constraint to new records without changing any older duplicate reports.
reportSchema.index(
  { reporter: 1, targetId: 1, targetType: 1 },
  { unique: true, partialFilterExpression: { uniqueCommentReport: true } },
);

export const Report = mongoose.model("Report", reportSchema);
export default Report;
