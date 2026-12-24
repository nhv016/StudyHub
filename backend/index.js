import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./src/config/db.js";
import routes from "./src/routes/index.js";

const app = express();
const port = process.env.PORT || 5000;

// Cấu hình CORS
const allowedOrigins = (
  process.env.CLIENT_ORIGIN || "http://localhost:5173,http://localhost:5174"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Not allowed by CORS"));
    },
  }),
);

app.use(express.json({ limit: "2mb" }));

// Health Check API
app.get("/api/health", (_req, res) =>
  res.json({ status: "ok", service: "StudyHub CTU API" }),
);

// TẤT CẢ CÁC API ENDPOINTS
app.use("/api", routes);

// Middleware xử lý lỗi toàn cục (Global Error Handler)
app.use((error, _req, res, _next) => {
  console.error(error);
  if (
    error.name === "MulterError" ||
    error.name === "CastError" ||
    error.name === "ValidationError"
  ) {
    return res
      .status(400)
      .json({ message: error.message || "Dữ liệu gửi lên không hợp lệ." });
  }
  res.status(500).json({ message: "Đã xảy ra lỗi máy chủ." });
});

// Kết nối Database và khởi động Server
connectDB().then(() => {
  app.listen(port, () => {
    console.log(`🚀 StudyHub CTU API is running at http://localhost:${port}`);
  });
});
