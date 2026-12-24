# StudyHub CTU

StudyHub CTU là diễn đàn học tập và kho tài liệu dành cho sinh viên Đại học Cần Thơ. Sinh viên có thể tải học liệu lên, nhờ trợ lý AI tóm tắt, đặt câu hỏi và tạo bài trắc nghiệm để ôn tập.

**Luận văn tốt nghiệp ngành Công nghệ thông tin · Đại học Cần Thơ · 09/2026 – 12/2026**

## Giao diện

![Bảng tin StudyHub CTU với các chủ đề học tập, bài đăng và bộ lọc](screenshots/feed.png)

### Từ tài liệu đến bài trắc nghiệm

| 1. Chọn số câu hỏi | 2. Làm bài | 3. Xem điểm và giải thích |
| :---: | :---: | :---: |
| ![Thiết lập bài luyện tập](screenshots/quiz-setup.png) | ![Chọn đáp án](screenshots/quiz.png) | ![Đối chiếu đáp án sau khi nộp bài](screenshots/results.png) |

<details>
<summary>Xem thêm 8 màn hình · Diễn đàn, tài liệu, trợ lý AI, bản đồ và quản trị</summary>

| Đặt câu hỏi | Chia sẻ tài liệu |
| :---: | :---: |
| ![Soạn câu hỏi](screenshots/question.png) | ![Đăng tài liệu lên diễn đàn](screenshots/share.png) |
| **Tìm tài liệu theo học phần** | **Xem trước tài liệu** |
| ![Tìm kiếm trong kho tài liệu](screenshots/library.png) | ![Xem trước PDF](screenshots/preview.png) |
| **Tóm tắt học liệu** | **Hỏi đáp với AI** |
| ![Nội dung tóm tắt](screenshots/summary.png) | ![Trò chuyện với trợ lý](screenshots/chat.png) |
| **Bản đồ Khu II** | **Tổng quan quản trị** |
| ![Bản đồ khuôn viên trường](screenshots/map.png) | ![Thống kê hoạt động của hệ thống](screenshots/admin.png) |

</details>

## Tính năng chính

- **Diễn đàn học tập** — Đăng bài, tìm kiếm, bình luận, lưu bài và nhận thông báo.
- **Kho tài liệu** — Chia sẻ, tra cứu theo học phần, xem trước và tải tài liệu.
- **Trợ lý AI** — Tóm tắt, hỏi đáp và tạo trắc nghiệm từ văn bản nhập trực tiếp hoặc nội dung trích xuất từ tệp PDF, DOCX và TXT.
- **Bản đồ Khu II** — Xem bản đồ, chia sẻ vị trí khi được cấp quyền và tạo điểm hẹn.
- **Quản trị và kiểm duyệt** — Quản lý người dùng, bài viết, bình luận, danh mục và xử lý báo cáo.

## Công nghệ sử dụng

| Thành phần | Công nghệ |
| --- | --- |
| Giao diện | Vue 3, Vue Router, Vite |
| Máy chủ | Node.js, Express, REST API |
| Cơ sở dữ liệu | MongoDB, Mongoose |
| Xác thực | Google Sign-In, JWT, bcryptjs |
| Lưu trữ ảnh và tài liệu | Cloudinary |
| Trợ lý AI | Groq API, GPT-OSS |
| Bản đồ | Leaflet, OpenStreetMap |

## Cấu trúc dự án

| Đường dẫn | Nội dung |
| --- | --- |
| `frontend/src/` | Giao diện người dùng và trang quản trị |
| `backend/src/` | Routes, controllers, services và models |
| `backend/index.js` | Khởi động API |
| `backend/createAdmin.js` | Tạo hoặc cập nhật tài khoản quản trị |
| `screenshots/` | Ảnh giao diện trong README |

## Cài đặt và chạy trên máy cá nhân

Chuẩn bị Node.js 24 LTS, npm và một cơ sở dữ liệu MongoDB cục bộ hoặc trên MongoDB Atlas.

### 1. Cấu hình backend

Tạo tệp `backend/.env` và điền các giá trị phù hợp. Giữ các tệp `.env` trên máy cá nhân và loại chúng khỏi Git.

```dotenv
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/studyhub_ctu
JWT_SECRET=

GOOGLE_CLIENT_ID=
GROQ_API_KEY=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

- Điền `MONGODB_URI` và một giá trị bí mật riêng cho `JWT_SECRET`.
- Điền `GOOGLE_CLIENT_ID` để dùng Google Sign-In, `GROQ_API_KEY` để dùng trợ lý AI và các giá trị Cloudinary để tải ảnh, tài liệu lên.
- Khi thiết lập Google Sign-In, thêm `http://localhost:5173` vào danh sách **Authorized JavaScript origins** của ứng dụng Google.

Trong terminal thứ nhất, từ thư mục gốc của dự án, chạy:

```bash
cd backend
npm install
npm run dev
```

Kiểm tra API tại <http://localhost:5000/api/health>.

### 2. Cấu hình frontend

Tạo tệp `frontend/.env`.

```dotenv
VITE_BACKEND_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID=
```

Nếu dùng Google Sign-In, đặt `VITE_GOOGLE_CLIENT_ID` giống `GOOGLE_CLIENT_ID` ở backend.

Trong terminal thứ hai, từ thư mục gốc của dự án, chạy:

```bash
cd frontend
npm install
npm run dev
```

Mở <http://localhost:5173> để sử dụng ứng dụng.

### 3. Tạo tài khoản quản trị (tùy chọn)

Thêm `ADMIN_PASSWORD` vào `backend/.env` và đặt mật khẩu riêng. Sau đó, chạy lệnh sau từ thư mục `backend/`.

```bash
node createAdmin.js
```

Đăng nhập bằng `admin@ctu.edu.vn` và mật khẩu vừa cấu hình, rồi truy cập <http://localhost:5173/admin>.

## Bản dựng frontend

Từ thư mục `frontend/`, chạy:

```bash
npm run build
```

Kết quả được lưu trong `frontend/dist/`.

## Tác giả

[Nguyễn Hoàng Vinh](https://github.com/nhv016) · Ngành Công nghệ thông tin, Đại học Cần Thơ
