import rateLimit from "express-rate-limit";
import { getSystemSettings } from "../services/systemSettings.service.js";

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

export const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: async () =>
    (await getSystemSettings("aiRateLimitPerHour")).aiRateLimitPerHour,
  keyGenerator: (req) => req.auth.sub,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Bạn đã vượt quá giới hạn, vui lòng thử lại sau.",
  },
});
