# Learn JP Web

Bản chuyển đổi cục bộ từ `C:\GR1\learn_jp` sang TypeScript, React, Phaser, NestJS và MongoDB. Mã nguồn nằm độc lập trong thư mục này; không cần Flutter hoặc Firebase để chạy bản mới.

Mục tiêu là giữ giao diện, tài sản hình ảnh, nội dung và thuật toán của Flutter gốc. Giao diện đang sử dụng nằm trong `apps/web/src/flutter/`; các màn hình thiết kế lại trước đó không còn là giao diện khởi chạy. Xem [bản đối chiếu và phạm vi đã kiểm tra](docs/VERIFICATION.md).

## Chạy trên Windows

Yêu cầu Node.js 22.12+ hoặc 24 LTS, npm. Các lệnh PowerShell dùng `npm.cmd` để tránh chính sách chặn `npm.ps1`.

```powershell
cd C:\Users\trinh\Downloads\CNWEB\learnjp
npm.cmd ci
Copy-Item .env.example .env
```

Mở terminal thứ nhất:

```powershell
npm.cmd run db:local
```

Lần đầu công cụ tải MongoDB 8.0.17 cho Windows; gói tải khoảng 756 MB. Đây là MongoDB thật với replica set một node và WiredTiger, không phải database mô phỏng. Dữ liệu lưu bền trong `.local/mongo`; binary lưu trong `.cache/mongodb`. Giữ terminal này mở trong lúc dùng ứng dụng. Nếu đã có MongoDB replica set hoặc Atlas, đặt `MONGODB_URI` trong `.env` và bỏ bước này. Không chạy hai MongoDB trên cùng cổng 27017.

Terminal thứ hai:

```powershell
npm.cmd run dev
```

Truy cập **http://localhost:5173** hoặc **http://127.0.0.1:5173**. Đăng ký tài khoản trên giao diện; không có tài khoản/mật khẩu mặc định. API chạy ở cổng 3001; Vite proxy `/api` sang backend.

Cách dùng Docker thay MongoDB tải trực tiếp:

```powershell
docker compose -f infra/compose.yaml up -d
npm.cmd run dev
```

## Các chức năng đã chuyển

- Tài khoản email/mật khẩu: đăng ký, đăng nhập, đăng xuất, đổi mật khẩu, liên kết đặt lại mật khẩu; cookie HttpOnly và CSRF.
- Campus Phaser isometric 24 × 24 ô; kéo/zoom/bản đồ nhỏ; mở đất, đặt/di chuyển/đổi hướng, nâng cấp công trình và trang trí.
- Luật vàng/gỗ/tri thức/XP/sao, quà cấp trường, nhiệm vụ ngày, kế hoạch khai giảng; dự án 5 mốc đón Aki, Ren, Hana.
- **35 câu hỏi mẫu, 5 chặng và 10 bài N5** trích xuất từ Dart, giữ ID/nội dung; seed MongoDB không ghi đè nội dung đã chỉnh sửa.
- 10 minigame theo các phòng chơi Flutter: vượt rào, hứng từ, xếp câu, chia động từ, tìm/viết Kanji, phát thanh, chép chính tả, hội thoại và đọc hiểu; giữ HP, ngưỡng đạt và thời gian chuyển câu theo nguồn.
- Ôn câu sai/đến hạn, thẻ ôn với bốn mức đánh giá; thi thử 25 câu/25 phút, sửa đáp án, bỏ qua, khôi phục phiên thi; báo cáo kỹ năng, lịch sử và mục tiêu.
- Ticket với tối đa 5 tệp, mỗi tệp 10 MiB; quyền tải tệp riêng tư; phản hồi admin có phiên bản và trạng thái đã đọc.
- Quản trị với ba thẻ câu hỏi, hỗ trợ và lộ trình N5; biểu mẫu câu hỏi/bài học.
- Backend chấm và ghi thưởng; cập nhật tài nguyên và biên nhận chống lặp bằng transaction MongoDB, kiểm tra version để chống ghi đè giữa hai tab.
- IndexedDB lưu snapshot trường, thông tin tiếp tục phiên thi và thao tác trường đang chờ xác nhận theo tài khoản. Khi offline chỉ đọc cache; không cộng vật liệu chưa được server xác nhận.

## Quản trị

Sau khi đăng ký tài khoản cần quản trị, chạy trong môi trường tin cậy:

```powershell
npm.cmd run admin -- your-email@example.com
```

Tải lại trang để thấy mục Quản trị. Không có API cho phép client tự cấp quyền admin.

## Email và lưu tệp

- Trong development, nếu chưa cấu hình SMTP, thư khôi phục được ghi thành tệp `.local/mail/*.json`; mở trường `url` trong tệp mới nhất. Không phải email thật đã gửi.
- Đặt `SMTP_*` và `MAIL_FROM` để gửi email thật. Production cần SMTP hoạt động.
- Nếu cấu hình `S3_BUCKET` và các biến S3, upload dùng object storage. Khi chưa cấu hình, tệp riêng tư được lưu tại `.local/uploads`, chỉ tải qua API có xác thực. Local storage cần volume bền khi triển khai.
- TTS dùng Web Speech với ngôn ngữ `ja-JP`; giọng đọc phụ thuộc trình duyệt và hệ điều hành. Cần kiểm tra thiết bị có giọng Nhật phù hợp. Các câu hỏi mẫu nguồn chưa có tệp audio thu sẵn.
- Chấm Kanji kế thừa thuật toán so khớp hình dạng gần đúng, không nhận dạng thứ tự nét.

## Kiểm tra và build

MongoDB cần đang chạy trước các bài kiểm tra API; chúng tạo database riêng và xóa đúng database kiểm thử sau khi xong.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Để chạy kiểm thử trình duyệt: giữ `npm.cmd run dev` đang chạy, có Google Chrome đã cài:

```powershell
npm.cmd run test:e2e
```

Ảnh QA và biên bản test nằm trong `.local/parity`, `test-results` (không đưa vào Git); ảnh Flutter đối chiếu ở `reference/flutter/screens`. Suite kiểm tra luồng học và reload trên desktop/mobile, API thật, chống lặp/ghi đồng thời, cách ly tài khoản, ticket riêng tư và toàn bộ 5 mốc đón lớp mà không cấp tài nguyên thử nghiệm.

Build xuất `apps/web/dist`, `apps/api/dist`, `packages/shared/dist`. Khi triển khai, phục vụ static web và proxy `/api` đến Node.js API; đặt `NODE_ENV=production`, `WEB_ORIGIN` theo origin thực, `MONGODB_URI` replica set, HTTPS và volume/object storage. API có thể đặt `HOST=0.0.0.0` khi chạy container. Không public cổng MongoDB ra internet. Các chỉ tiêu tải và khả dụng của SRS cần đo trên hạ tầng triển khai riêng.

## Cấu trúc

```text
apps/web/                 React, Vite, Phaser, IndexedDB
apps/api/                 NestJS, auth, MongoDB, game sessions, files
packages/shared/          Types, validation, luật thưởng/xây dựng và dữ liệu N5
scripts/                  Công cụ nhập/xuất và cấp quyền quản trị
tests/                    Kiểm thử domain, API, hành trình và migration
e2e/                      Kiểm thử trình duyệt
infra/                    Docker Compose MongoDB
docs/                     Chuyển dữ liệu và tình trạng nghiệm thu
```

## Dữ liệu của bản Flutter

Ứng dụng mới dùng database độc lập. **Chưa chuyển tài khoản/dữ liệu Firebase production**, chưa đọc credential và chưa triển khai thay bản cũ. Xem [hướng dẫn chuyển dữ liệu](docs/MIGRATION.md) trước khi nhập dữ liệu thật. Mã nguồn gốc tại `C:\GR1\learn_jp` được giữ nguyên.

Xem [tình trạng kiểm chứng](docs/VERIFICATION.md) để phân biệt chức năng đã chạy kiểm tra với hạng mục vận hành cần cấu hình/đo thêm.
