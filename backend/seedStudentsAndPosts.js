import { createHash, randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { config } from "dotenv";
import mongoose from "mongoose";
import Category from "./src/models/Category.js";
import Discussion from "./src/models/Discussion.js";
import Question from "./src/models/Question.js";
import User from "./src/models/User.js";
import { isValidNewPassword } from "./src/utils/passwordPolicy.js";

config({ path: fileURLToPath(new URL("./.env", import.meta.url)) });

const demoStudents = [
  {
    name: "Nguyễn Ngọc An",
    faculty: "Trường Công nghệ Thông tin & TT",
    question: {
      title: "Khi nào nên dùng phép JOIN trong SQL?",
      body: "Em có hai bảng SinhVien và DangKyHocPhan. Khi lấy cả những sinh viên chưa đăng ký học phần, vì sao INNER JOIN bỏ qua các bạn đó? Em muốn hiểu cách đổi sang LEFT JOIN.",
    },
    discussion: {
      title: "Cách chia việc khi làm bài tập lập trình nhóm",
      body: "Nhóm mình thường chốt trước đầu vào, đầu ra của từng chức năng rồi mới chia việc. Mỗi bạn viết một ví dụ nhỏ để cả nhóm thử ghép bài. Các nhóm khác thường tổ chức thế nào?",
    },
  },
  {
    name: "Trần Minh Khôi",
    faculty: "Trường Công nghệ Thông tin & TT",
    question: {
      title: "Phân biệt ngăn xếp và hàng đợi thế nào cho dễ nhớ?",
      body: "Mình hiểu push và pop trong ngăn xếp, nhưng khi làm bài duyệt đồ thị vẫn hay chọn nhầm cấu trúc. Bạn nào có ví dụ áp dụng hàng đợi trong thuật toán BFS không?",
    },
    discussion: {
      title: "Tìm nhóm ôn cấu trúc dữ liệu ở Khu II",
      body: "Mình muốn lập nhóm nhỏ để giải lại các bài về danh sách liên kết, cây nhị phân và duyệt đồ thị. Mỗi buổi chọn hai bài rồi đổi cách giải để so sánh.",
    },
  },
  {
    name: "Lê Thảo Nhi",
    faculty: "Trường Kinh tế",
    question: {
      title: "Đọc hệ số tương quan âm như thế nào?",
      body: "Nếu hệ số tương quan bằng −0,65, em nên diễn giải chiều và mức độ liên hệ thế nào? Em đang phân vân cách trình bày kết quả trong phần thống kê mô tả.",
    },
    discussion: {
      title: "Gợi ý làm khảo sát cho bài tiểu luận",
      body: "Nhóm mình thử gửi bảng hỏi cho vài bạn trước để phát hiện câu khó hiểu. Sau khi sửa, bọn mình mới thu thập câu trả lời chính thức. Bạn nào có cách kiểm tra bảng hỏi hiệu quả hơn thì chia sẻ nhé.",
    },
  },
  {
    name: "Phạm Quỳnh Như",
    faculty: "Khoa Ngoại ngữ",
    question: {
      title: "Nên trình bày kết quả khảo sát bằng tiếng Anh ra sao?",
      body: "Mình đang viết phần kết quả khảo sát cho bài thuyết trình. Khi mô tả tỷ lệ phần trăm, có mẫu câu nào giúp phân biệt nhóm chiếm đa số với nhóm có tỷ lệ cao nhất không?",
    },
    discussion: {
      title: "Lập nhóm luyện thuyết trình tiếng Anh",
      body: "Mỗi buổi có thể chọn một chủ đề và tập nói ba phút, sau đó các bạn cùng góp ý về cách dẫn dắt và phát âm. Mình muốn tìm thêm bạn để luyện đều đặn trong tuần.",
    },
  },
  {
    name: "Võ Hoàng Nam",
    faculty: "Trường Bách khoa",
    question: {
      title: "Chọn chiều dòng điện khi giải mạch nhiều vòng",
      body: "Em chọn chiều dòng điện giả định cùng chiều kim đồng hồ. Khi tính ra giá trị âm, em cần đổi chiều trong sơ đồ hay chỉ ghi chú cách hiểu kết quả?",
    },
    discussion: {
      title: "Cách ghi số liệu thực hành để dễ làm báo cáo",
      body: "Nhóm mình ghi đơn vị ngay trên đầu cột và lưu cả số đo gốc. Khi vẽ biểu đồ, cách này giúp kiểm tra lại các điểm bất thường dễ hơn. Mọi người hay trình bày số liệu lặp lại thế nào?",
    },
  },
  {
    name: "Đặng Bảo Trân",
    faculty: "Khoa Luật",
    question: {
      title: "Tóm tắt tình huống pháp lý nên bắt đầu từ đâu?",
      body: "Khi đọc một tình huống dài, mình hay lẫn giữa sự kiện chính và ý kiến của các bên. Có cách nào lập dàn ý ngắn để xác định vấn đề trước khi trích điều luật không?",
    },
    discussion: {
      title: "Cách chia vai khi thảo luận tình huống trên lớp",
      body: "Nhóm mình chia người tóm tắt sự kiện, người tìm quy định và người phản biện. Cuối buổi, cả nhóm cùng kiểm tra từng lập luận có căn cứ hay chưa.",
    },
  },
  {
    name: "Bùi Gia Huy",
    faculty: "Trường Nông nghiệp",
    question: {
      title: "Phân biệt nghiệm thức đối chứng và nghiệm thức xử lý",
      body: "Mình đang lên kế hoạch đo chiều cao cây con. Nếu thử hai mức phân bón và một nhóm không bón, mình nên lặp số lần đo như thế nào để tiện so sánh?",
    },
    discussion: {
      title: "Ghi chép quan sát cây theo tuần",
      body: "Mình định ghi ngày đo, chiều cao, số lá và điều kiện thời tiết vào cùng một bảng. Bạn nào từng làm thí nghiệm cây con có thể góp ý thêm biến nào nên theo dõi không?",
    },
  },
  {
    name: "Huỳnh Hải Yến",
    faculty: "Trường Thủy sản",
    question: {
      title: "Vì sao nên đo oxy hòa tan ở nhiều thời điểm?",
      body: "Em muốn hiểu độ thay đổi của oxy hòa tan trong ngày. Khi lập lịch đo cho bài thực hành, đo buổi sáng và buổi chiều có giúp quan sát sự khác biệt không ạ?",
    },
    discussion: {
      title: "Rủ bạn sửa bài báo cáo thực hành theo nhóm",
      body: "Mình muốn trao đổi cách trình bày mục phương pháp, kết quả và nhận xét. Mỗi bạn mang một đoạn nháp, nhóm góp ý để báo cáo dễ đọc và bám vào số liệu hơn.",
    },
  },
];

function sampleId(key) {
  const hex = createHash("sha256")
    .update(`studyhub:students-text-demo:${key}`)
    .digest("hex");
  return new mongoose.Types.ObjectId(hex.slice(0, 24));
}

async function insertSample(Model, fields) {
  const document = new Model(fields);
  await document.validate();
  const { _id, ...values } = document.toObject();
  const result = await Model.collection.updateOne(
    { _id },
    { $setOnInsert: values },
    { upsert: true },
  );
  return result.upsertedCount;
}

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri)
    throw new Error(
      "Thiếu MONGODB_URI. Hãy chạy với cấu hình MongoDB của backend.",
    );

  const password =
    process.env.STUDYHUB_DEMO_PASSWORD ?? randomBytes(9).toString("base64url");
  if (!isValidNewPassword(password)) {
    throw new Error(
      "STUDYHUB_DEMO_PASSWORD phải có ít nhất 8 ký tự và tối đa 72 byte.",
    );
  }

  try {
    await mongoose.connect(uri, {
      autoIndex: false,
      autoCreate: false,
      serverSelectionTimeoutMS: 10_000,
    });
  } catch {
    throw new Error("Không kết nối được MongoDB với MONGODB_URI hiện tại.");
  }

  const createdUsernames = [];
  let createdPosts = 0;
  let skippedStudents = 0;
  try {
    const faculties = await Category.find({
      active: true,
      type: { $in: ["post", "both"] },
    }).distinct("name");
    const passwordHash = await bcrypt.hash(password, 12);
    const now = Date.now();

    for (const [index, sample] of demoStudents.entries()) {
      const username = `studyhub-demo-sv${String(index + 1).padStart(2, "0")}`;
      const email = `${username}@student.ctu.edu.vn`;
      const author = sampleId(username);
      const collision = await User.exists({
        _id: { $ne: author },
        $or: [{ username }, { email }],
      });
      if (collision) {
        skippedStudents++;
        console.warn(
          `Bỏ qua ${username} vì tên đăng nhập hoặc email đã thuộc tài khoản khác.`,
        );
        continue;
      }

      const faculty = faculties.includes(sample.faculty) ? sample.faculty : "";
      const time = new Date(now - index * 120_000);
      const inserted = await insertSample(User, {
        _id: author,
        name: sample.name,
        email,
        username,
        passwordHash,
        faculty,
        role: "student",
        userType: "student",
        status: "active",
        isProfileCompleted: true,
        createdAt: time,
        updatedAt: time,
      });
      if (inserted) createdUsernames.push(username);

      const publication = {
        author,
        status: "published",
        publishedAt: time,
        createdAt: time,
        updatedAt: time,
      };
      createdPosts += await insertSample(Question, {
        _id: sampleId(`${username}:question`),
        ...publication,
        ...sample.question,
        category: faculty || "Tất cả",
        isAcademic: true,
      });
      createdPosts += await insertSample(Discussion, {
        _id: sampleId(`${username}:discussion`),
        ...publication,
        ...sample.discussion,
        category: faculty || null,
      });
    }
  } finally {
    await mongoose.disconnect();
    console.log(
      `Đã thêm ${createdUsernames.length} sinh viên và ${createdPosts} bài viết văn bản.`,
    );
    if (skippedStudents)
      console.log(`Đã bỏ qua ${skippedStudents} tài khoản bị trùng.`);
    if (createdUsernames.length) {
      console.log(`Tài khoản vừa tạo: ${createdUsernames.join(", ")}`);
      console.log(`Mật khẩu của các tài khoản vừa tạo: ${password}`);
    }
  }
}

seed().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
