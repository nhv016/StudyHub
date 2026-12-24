// backend/seedDemo.js
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User, Post, Category, Course } from "./src/models/index.js";

async function runSeed() {
  if (!process.env.MONGODB_URI) {
    console.error("❌ Thiếu MONGODB_URI trong .env");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log("🍃 Đã kết nối MongoDB để nạp dữ liệu...");

  // 1. NẠP 10 TÀI KHOẢN CHUẨN CTU (Mật khẩu chung: 12345678)
  const defaultPassword = await bcrypt.hash("12345678", 10);

  const sampleUsers = [
    // 2 Quản trị viên
    {
      name: "Quản trị viên CTU",
      email: "admin@ctu.edu.vn",
      username: "admin",
      role: "admin",
      userType: "ctu_personnel",
      isProfileCompleted: true,
    },
    {
      name: "Cán bộ Kiểm duyệt",
      email: "moderator@ctu.edu.vn",
      username: "moderator",
      role: "moderator",
      userType: "ctu_personnel",
      isProfileCompleted: true,
    },
    // 8 Sinh viên thuộc các khóa B21, B22, B23
    {
      name: "Nguyễn Hoàng Vinh",
      email: "vinhb2306651@student.ctu.edu.vn",
      username: "b2306651",
      role: "student",
      userType: "student",
      isProfileCompleted: true,
    },
    {
      name: "Trần Thị Mai Anh",
      email: "anhb2100456@student.ctu.edu.vn",
      username: "b2100456",
      role: "student",
      userType: "student",
      isProfileCompleted: true,
    },
    {
      name: "Lê Quốc Bảo",
      email: "baob2201234@student.ctu.edu.vn",
      username: "b2201234",
      role: "student",
      userType: "student",
      isProfileCompleted: true,
    },
    {
      name: "Phạm Minh Tuấn",
      email: "tuanb2205678@student.ctu.edu.vn",
      username: "b2205678",
      role: "student",
      userType: "student",
      isProfileCompleted: true,
    },
    {
      name: "Võ Thu Thảo",
      email: "thaob2301122@student.ctu.edu.vn",
      username: "b2301122",
      role: "student",
      userType: "student",
      isProfileCompleted: true,
    },
    {
      name: "Đặng Hữu Phước",
      email: "phuocb2303344@student.ctu.edu.vn",
      username: "b2303344",
      role: "student",
      userType: "student",
      isProfileCompleted: true,
    },
    {
      name: "Huỳnh Ngọc Hân",
      email: "hanb2307788@student.ctu.edu.vn",
      username: "b2307788",
      role: "student",
      userType: "student",
      isProfileCompleted: true,
    },
    {
      name: "Lâm Quốc Thịnh",
      email: "thinhb2109988@student.ctu.edu.vn",
      username: "b2109988",
      role: "student",
      userType: "student",
      isProfileCompleted: true,
    },
  ];

  const createdUsers = [];
  for (const u of sampleUsers) {
    let user = await User.findOne({ email: u.email });
    if (!user) {
      user = await User.create({
        ...u,
        passwordHash: defaultPassword,
        status: "active",
      });
    }
    createdUsers.push(user);
  }
  console.log(
    `✅ Đã sẵn sàng ${createdUsers.length} tài khoản người dùng (Mật khẩu: 12345678)`,
  );

  // 2. NẠP CÁC BÀI VIẾT MẪU ĐẶC TRƯNG MÔN HỌC CTU
  const samplePosts = [
    {
      author: createdUsers[2]._id, // Vinh
      title: "Hỏi về lỗi tràn bộ nhớ (Memory Leak) môn Cấu trúc dữ liệu CT177",
      body: "Chào mọi người, mình đang cài đặt cây nhị phân tìm kiếm bằng con trỏ trong C. Khi giải phóng bộ nhớ hàm free() thì hay bị lỗi segment fault, có bạn nào xem giúp mình với ạ?",
      category: "Trường Công nghệ Thông tin & TT",
      type: "Hỏi đáp",
      courseCode: "CT177",
      status: "published",
    },
    {
      author: createdUsers[3]._id, // Mai Anh
      title:
        "Đề thi cuối kỳ và Đáp án môn Kinh tế vi mô (KT101) học kỳ 1 năm 2025",
      body: "Tổng hợp 40 câu hỏi trắc nghiệm có đáp án chi tiết môn Kinh tế vi mô của Thầy/Cô trường Kinh tế. Tài liệu đã được rà soát kỹ lưỡng dành cho các bạn khóa mới ôn thi.",
      category: "Trường Kinh tế",
      type: "Tài liệu",
      courseCode: "KT101",
      status: "published",
      attachments: [
        {
          fileName: "De_Thi_Vi_Mo_KT101_CTU.pdf",
          url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
          publicId: "demo-kt101",
          sizeBytes: 1024 * 450,
          mimeType: "application/pdf",
        },
      ],
    },
    {
      author: createdUsers[4]._id, // Quốc Bảo
      title: "Tìm thành viên nhóm làm bài tập lớn môn Tiếng Anh học thuật 2",
      body: "Nhóm mình hiện có 2 bạn, cần tìm thêm 1 bạn làm phần thuyết trình về đề tài Bảo vệ môi trường sông Mekong. Ưu tiên các bạn siêng năng và có thể họp nhóm tại Thư viện khu 2.",
      category: "Khoa Ngoại ngữ",
      type: "Thảo luận",
      tags: ["FL002", "ENGLISH"],
      status: "published",
    },
    {
      author: createdUsers[5]._id, // Minh Tuấn
      title: "Tài liệu bài giảng môn Vẽ kỹ thuật cơ khí - Thầy Khoa Bách khoa",
      body: "Giáo trình hướng dẫn vẽ hình chiếu, mặt cắt trên AutoCAD. Tài liệu dung lượng 12MB đầy đủ các chương bài tập đồ án.",
      category: "Trường Bách khoa",
      type: "Tài liệu",
      courseCode: "KC101",
      status: "pending", // 👈 Bài chờ duyệt để Admin kiểm thử chức năng Phê duyệt
    },
    {
      author: createdUsers[6]._id, // Thu Thảo
      title: "Tóm tắt 100 câu hỏi ôn tập môn Pháp luật đại cương (KL001)",
      body: "Tài liệu ôn tập dạng flashcard các khái niệm vi phạm pháp luật, cơ cấu quy phạm pháp luật, năng lực chủ thể. Chúc các bạn K49, K50 thi tốt!",
      category: "Khoa Luật",
      type: "Tài liệu",
      courseCode: "KL001",
      status: "published",
    },
    {
      author: createdUsers[7]._id, // Hữu Phước
      title:
        "Chia sẻ kinh nghiệm thực tập tại Trại thực nghiệm Nông nghiệp Hòa An",
      body: "Một số lưu ý về thời gian làm việc, chuẩn bị trang phục bảo hộ và sổ tay ghi chép số liệu sinh trưởng cây trồng khi đi thực tế tại cơ sở Hậu Giang.",
      category: "Trường Nông nghiệp",
      type: "Thảo luận",
      tags: ["NN101", "HOAAN"],
      status: "published",
    },
  ];

  for (const p of samplePosts) {
    const exists = await Post.findOne({ title: p.title });
    if (!exists) {
      const { courseCode, ...post } = p;
      if (courseCode) {
        const course = await Course.findOne({ code: courseCode }).select("_id");
        if (course) post.courses = [course._id];
      }
      await Post.create(post);
    }
  }
  console.log(
    "✅ Đã nạp danh sách bài viết mẫu CTU (có cả bài đã duyệt và chờ duyệt)!",
  );
  // 3. NẠP DỮ LIỆU MẪU CHO TRANG BÁO CÁO VI PHẠM (REPORT)
  const { Report, Comment } = await import("./src/models/index.js");

  // Lấy vài bài viết và user để gắn vào báo cáo
  const allPosts = await Post.find().limit(3);
  const student1 = createdUsers[3]; // Mai Anh
  const student2 = createdUsers[4]; // Quốc Bảo
  const student3 = createdUsers[6]; // Thu Thảo
  const adminActor = createdUsers[0]; // Admin

  const sampleReports = [
    {
      reporter: student1._id,
      targetType: "post",
      targetId: allPosts[0]._id,
      reason:
        "Bài viết chứa nội dung quảng cáo bán tài liệu không rõ nguồn gốc, nghi vấn lừa đảo học phí.",
      status: "pending", // Chờ xử lý
      createdAt: new Date(Date.now() - 1000 * 60 * 35), // 35 phút trước
    },
    {
      reporter: student2._id,
      targetType: "post",
      targetId: allPosts[1]._id,
      reason:
        "Tài liệu đính kèm bị lỗi font chữ Tiếng Việt ở trang 12 và thiếu đề thi năm 2024 như tiêu đề đã ghi.",
      status: "reviewed", // Đã xem xét
      reviewedBy: adminActor._id,
      reviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 2), // 2 giờ trước
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5),
    },
    {
      reporter: student3._id,
      targetType: "post",
      targetId: allPosts[2]._id,
      reason:
        "Người đăng dùng lời lẽ kích động, tranh cãi gay gắt thiếu chuẩn mực văn hóa học đường CTU.",
      status: "pending",
      createdAt: new Date(Date.now() - 1000 * 60 * 120), // 2 giờ trước
    },
    {
      reporter: student1._id,
      targetType: "document",
      targetId: allPosts[1]._id, // Giả lập báo cáo tài liệu
      reason:
        "Tệp PDF nghi vấn vi phạm bản quyền sách giáo trình độc quyền của Nhà xuất bản ĐH Cần Thơ.",
      status: "dismissed", // Đã từ chối (báo cáo sai)
      reviewedBy: adminActor._id,
      reviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 24), // 1 ngày trước
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 26),
    },
    {
      reporter: student2._id,
      targetType: "post",
      targetId: allPosts[0]._id,
      reason:
        "Nội dung bài viết bị trùng lặp (Spam) 3 lần liên tiếp trên diễn đàn môn CT177.",
      status: "pending",
      createdAt: new Date(Date.now() - 1000 * 60 * 15), // 15 phút trước
    },
  ];

  // Xóa báo cáo cũ và nạp mới
  await Report.deleteMany({});
  await Report.insertMany(sampleReports);
  console.log("✅ Đã nạp thành công 5 báo cáo mẫu cho trang Kiểm duyệt!");
  console.log("\n🎉 HOÀN TẤT NẠP DỮ LIỆU SEED!");
  process.exit(0);
}

runSeed().catch((err) => {
  console.error("❌ Lỗi nạp dữ liệu:", err);
  process.exit(1);
});
