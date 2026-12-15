# Triển khai Learn JP

## API trên Azure với Docker Compose

Trên máy chủ, đặt `.env` cạnh `package.json` ở thư mục gốc. Đặt `WEB_ORIGIN` theo
địa chỉ HTTPS của web đang chạy và cấu hình `GEMINI_API_KEY`. Có thể thêm
`GEMINI_API_KEY_2` đến `GEMINI_API_KEY_9`, `GEMINI_MODEL` và `GEMINI_TIMEOUT_MS`.
Giữ tệp này ngoài Git. Chạy `npm run azure:api` từ thư mục gốc để dựng và khởi động
API. Nếu máy chủ chỉ có Docker, dùng lệnh tương đương sau.

```sh
docker compose --env-file .env -f infra/azure/compose.yaml up -d --build api
```

## Phương án Render

Kiến trúc: Vercel (React/Vite) → proxy `/api` → Render (NestJS) → MongoDB Atlas.
Các tệp cấu hình này chưa xác nhận dịch vụ đã được tạo hoặc deploy thành công.

## MongoDB Atlas

Tạo cluster cho môi trường triển khai, tài khoản database chỉ có quyền `readWrite`
trên database `learnjp`, và cho phép các dải IP outbound của dịch vụ Render truy cập.
Lưu connection string có database `/learnjp` vào biến `MONGODB_URI` trên Render.
Không đưa connection string hoặc mật khẩu vào Git hay biến frontend.
Production chọn database `learnjp` một cách tường minh, kể cả khi URI Atlas không
có tên database. Chỉ đổi `MONGODB_DB_NAME` khi chủ động chọn database triển khai khác.
Cluster cần hỗ trợ transaction; backend dùng transaction để bảo vệ tiến độ và thưởng.

## Render

Repo root là thư mục chứa `package.json` và `render.yaml` (thư mục `learnjp` trên máy).
Import Blueprint từ `render.yaml`; cấu hình gói miễn phí đã được khai báo.
Nếu tên dịch vụ đã bị dùng, chọn tên khác và lấy URL thực sau khi tạo.

- Build: `npm ci --include=dev && npm run build:api`.
- Start: `npm run start --workspace @learnjp/api`.
- Health: `/api/health` phải trả HTTP 200 khi database sẵn sàng.
- `WEB_ORIGIN`: origin Vercel chính thức, không có dấu `/` cuối. Có thể phân cách
  nhiều origin bằng dấu phẩy; origin đầu tiên được dùng trong email đặt lại mật khẩu.
- `HOST=0.0.0.0`, `NODE_ENV=production`; Render tự cấp `PORT`.
- Cấu hình đầy đủ `S3_*` cho bucket riêng tư. Không dùng `.local/uploads` làm nơi
  lưu tệp lâu dài trên filesystem tạm của Render Free.
- Đặt `GEMINI_API_KEY` (tạo key miễn phí ở Google AI Studio) để bật nút giải thích câu sai
  bằng AI. Có thể thêm key dự phòng `GEMINI_API_KEY_2` … `GEMINI_API_KEY_9` (nên tạo ở các project Google
  khác nhau vì hạn mức free tính theo project): khi một key quá `GEMINI_TIMEOUT_MS` (mặc định
  12000 ms), hết hạn mức hoặc lỗi, máy chủ tự chuyển sang key kế tiếp; chỉ có một key thì thử
  lại một lần. Không có key thì nút báo tính năng chưa bật. `GEMINI_MODEL` chọn model;
  `AI_FREE_LIMIT` (mặc định 2) là tổng số lần gọi AI mới của mỗi tài khoản, lời giải đã lưu
  trong MongoDB không tính lượt. Hết lượt thì web báo cần nâng cấp gói và hiện mã QR
  `apps/web/public/assets/payment/upgrade-qr.jpg`. Không đặt key này trên Vercel.
- Cấu hình `SMTP_*` và `MAIL_FROM` để chức năng đặt lại mật khẩu hoạt động.
  Render Free chặn SMTP trên cổng 25, 465 và 587; cần nhà cung cấp hỗ trợ cổng khác
  hoặc đổi sang dịch vụ gửi thư qua HTTPS, hoặc dùng instance trả phí.

## Vercel

Import cùng repo, chọn root chứa `vercel.json`, Node.js 22.x.
Proxy API đã trỏ tới dịch vụ Render `https://learn-jp.onrender.com`.
Nếu đổi dịch vụ backend, cập nhật destination của rewrite `/api` trong `vercel.json`.
Không cần biến `API_ORIGIN`. Cấu hình tự build frontend và proxy API cùng origin để cookie
HttpOnly và CSRF tiếp tục hoạt động. Không đặt secret database/S3/SMTP trên Vercel.
Sau khi biết URL Vercel, cập nhật `WEB_ORIGIN` trên Render rồi kiểm tra lại.

## Nghiệm thu trên môi trường thật

1. Kiểm tra `/api/health` qua URL Render và qua domain Vercel.
2. Đăng ký, đăng nhập, tải lại trang và đăng xuất.
3. Chơi một phiên, nhận thưởng, tải lại và kiểm tra tiến độ đã lưu.
4. Thử hai tab để kiểm tra chống ghi đè và chống nhận thưởng lặp.
5. Upload/download tệp hỗ trợ, redeploy API rồi kiểm tra tệp vẫn còn.
6. Gửi thư đặt lại mật khẩu và kiểm tra liên kết dùng domain frontend chính thức.

Render Free có thể ngủ sau 15 phút không hoạt động; lần truy cập sau có thể phải
chờ khởi động lại. Không coi bản build local thành công là nghiệm thu online.

Tài liệu nhà cung cấp:
- https://vercel.com/docs/project-configuration/vercel-json
- https://render.com/docs/blueprint-spec
- https://render.com/docs/free
- https://render.com/articles/can-i-send-email-over-smtp-from-render
