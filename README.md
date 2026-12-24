# StudyHub CTU

StudyHub CTU là website diễn đàn học tập và chia sẻ tài liệu dành cho sinh viên Đại học Cần Thơ, tích hợp trợ lý AI để tóm tắt học liệu, hỏi đáp và tạo câu hỏi trắc nghiệm ôn tập.

Dự án được thực hiện trong khuôn khổ luận văn tốt nghiệp ngành Công nghệ thông tin tại Đại học Cần Thơ.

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

```text
├── frontend/          # Giao diện người dùng và trang quản trị
│   └── src/
├── backend/           # REST API và xử lý nghiệp vụ
│   ├── src/           # Routes, controllers, services và models
│   ├── index.js       # Khởi động API
│   └── createAdmin.js # Tạo hoặc cập nhật tài khoản quản trị
└── README.md
```

## Cài đặt và chạy trên máy cá nhân

Chuẩn bị Node.js 24 LTS, npm và một cơ sở dữ liệu MongoDB cục bộ hoặc trên MongoDB Atlas.

### 1. Cấu hình backend

Tạo file `backend/.env` và điền các giá trị phù hợp.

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

Có thể kiểm tra API tại <http://localhost:5000/api/health>.

### 2. Cấu hình frontend

Tạo file `frontend/.env`.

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

**Nguyễn Hoàng Vinh** — Ngành Công nghệ thông tin, Đại học Cần Thơ.