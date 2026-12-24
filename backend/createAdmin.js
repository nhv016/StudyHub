// backend/createAdmin.js
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { isValidNewPassword } from "./src/utils/passwordPolicy.js";
import { User } from "./src/models/User.js";

async function createAdminAccount() {
  try {
    if (!process.env.MONGODB_URI) {
      console.error("❌ Thiếu MONGODB_URI trong file backend/.env");
      process.exit(1);
    }

    const rawPassword = process.env.ADMIN_PASSWORD;
    if (!isValidNewPassword(rawPassword)) {
      console.error(
        "Đặt ADMIN_PASSWORD trong backend/.env với mật khẩu từ 8 ký tự, tối đa 72 byte.",
      );
      process.exitCode = 1;
      return;
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log("🔌 Đã kết nối cơ sở dữ liệu MongoDB...");

    const email = "admin@ctu.edu.vn";
    const username = "admin";
    const passwordHash = await bcrypt.hash(rawPassword, 12);

    // Kiểm tra xem tài khoản này đã có trong database chưa
    let admin = await User.findOne({ $or: [{ email }, { username }] });

    if (admin) {
      // Nếu đã có thì nâng cấp lên Admin và đặt lại mật khẩu
      admin.role = "admin";
      if (admin.name === "Quản trị viên StudyHub") admin.name = "Quản trị viên";
      admin.passwordHash = passwordHash;
      admin.isProfileCompleted = true;
      admin.status = "active";
      await admin.save();
      console.log("✅ Đã cập nhật tài khoản sẵn có thành Admin!");
    } else {
      // Nếu chưa có thì tạo mới tinh
      admin = await User.create({
        name: "Quản trị viên",
        email,
        username,
        passwordHash,
        role: "admin",
        userType: "ctu_personnel",
        isProfileCompleted: true,
        status: "active",
      });
      console.log("🎉 Đã tạo mới tài khoản Admin thành công!");
    }

    console.log("\n===========================================");
    console.log("THÔNG TIN ĐĂNG NHẬP TRANG QUẢN TRỊ:");
    console.log("👉 Tên đăng nhập / Email : admin (hoặc admin@ctu.edu.vn)");
    console.log("===========================================\n");

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("❌ Lỗi tạo tài khoản admin:", error);
    process.exit(1);
  }
}

createAdminAccount();
