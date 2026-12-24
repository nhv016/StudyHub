import jwt from "jsonwebtoken";

export function createToken(user) {
  if (!process.env.JWT_SECRET)
    throw new Error("JWT_SECRET chưa được cấu hình.");
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
}

export function requireAuth(req, res, next) {
  const token = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7)
    : null;
  if (!token || !process.env.JWT_SECRET)
    return res.status(401).json({ message: "Vui lòng đăng nhập." });
  try {
    req.auth = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res
      .status(401)
      .json({ message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn." });
  }
}

export function requireModerator(req, res, next) {
  if (!["admin", "moderator"].includes(req.auth?.role))
    return res
      .status(403)
      .json({ message: "Bạn không có quyền thực hiện thao tác này." });
  next();
}

export function requireAdmin(req, res, next) {
  if (req.auth?.role !== "admin")
    return res
      .status(403)
      .json({ message: "Thao tác này chỉ dành cho quản trị viên." });
  next();
}
