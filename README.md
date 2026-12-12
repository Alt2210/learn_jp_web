# Learn JP Web

Bản chuyển đổi cục bộ từ `C:\GR1\learn_jp` sang TypeScript, React, Phaser, NestJS và MongoDB. Mã nguồn nằm độc lập trong thư mục này; không cần Flutter hoặc Firebase để chạy bản mới.

Giao diện React trong `apps/web/src/flutter/` tái hiện campus, phòng chơi và màn hình của bản Flutter gốc. Phaser vẽ campus và các hoạt động thời gian thực. [Phạm vi đối chiếu với Flutter](docs/VERIFICATION.md).

## Chạy trên Windows

Yêu cầu Node.js 22.12+ hoặc 24 LTS, npm. Các lệnh PowerShell dùng `npm.cmd` để tránh chính sách chặn `npm.ps1`.

```powershell
# Chạy từ thư mục gốc của repository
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

## Ghé thăm trường

- Trường mặc định mở cửa đón khách, kể cả các trường cũ chưa lưu cài đặt này. Để đóng cửa, bấm tên trường của mình, chọn **Cài đặt** và tắt **Cho phép người khác ghé thăm**.
- Từ tài khoản khác, bấm tên trường của mình rồi chọn **Ghé thăm trường**. Tìm theo tên và mở khuôn viên để xem bản đồ, công trình và cấp của chúng. Khách có thể kéo và thu phóng bản đồ kể cả khi chủ trường đã thoát game.
- Khi chủ trường tắt quyền ghé, trường biến mất khỏi kết quả tìm kiếm mới và các lần mở bản đồ tiếp theo bị từ chối. Phiên xem đã mở hiển thị bản lưu đã tải cho đến khi khách rời màn hình.

## Đấu xếp hạng

- Bấm nút **Đấu xếp hạng** ở góc dưới bên phải, cạnh thanh điều hướng, rồi chọn **Tìm trận**. Hệ thống ghép hai người có Elo gần nhau và mở rộng khoảng tìm kiếm khi chờ lâu. Có thể quay lại màn hình xếp hạng để tiếp tục trận đang diễn ra.
- Khi trận kết thúc, chọn **Xem lại bài làm** để xem toàn bộ đề và đáp án đúng. Những câu đã nộp còn hiển thị đáp án của bạn và điểm từng câu. **Quay lại sảnh** đưa bạn về màn hình tìm trận. Từ sảnh, bạn có thể mở lại **Kết quả trận gần nhất**.
- **Lịch sử đấu** hiển thị 10 trận gần nhất với đối thủ, Elo trước và sau trận, điểm tổng, điểm từng phần khi có dữ liệu và nút **Xem lại đề**.
- Trong phòng đấu, bấm **Bảng xếp hạng** để xem tất cả người chơi theo Elo và vị trí của mình. Mỗi trang có tối đa 25 người. Tài khoản chưa đấu xuất hiện với 1.000 Elo và nhãn **Chưa đấu**. Cùng Elo thì cùng thứ hạng. Nếu trường đã đóng quyền ghé thăm, người khác thấy tên hiển thị **Trường ẩn danh**. Nút **ⓘ** mở luật chơi và các mốc lên bậc.
- Trận gồm 30 giây thi Kanji, từ vựng và ngữ pháp, 45 giây đọc hai câu ngắn, rồi hai câu nghe 20 giây mỗi câu. Sau mỗi phần, người chơi xem điểm phần vừa thi và tổng điểm trong 5 giây. Máy chủ chuyển phần theo đồng hồ chung của hai người. Câu nghe phát trong 15 giây đầu và chỉ mở lựa chọn trong 5 giây cuối.
- Sau khi ghép, màn hình hiện đối thủ, huy hiệu, Elo, cấp trường và đếm ngược 5 giây. Câu tốc độ, đọc và nghe đúng lần lượt được 10, 50 và 20 điểm ở các trận mới. Bỏ qua ở phần tốc độ hoặc đọc hiểu được 0 điểm và khóa trả lời trong 3 giây, trong khi đồng hồ trận vẫn chạy.
- Điểm cao hơn thắng. Khi bằng điểm, người đạt tổng điểm cuối sớm hơn thắng. Cùng 0 điểm hoặc đạt tổng điểm cuối cùng lúc thì hòa.
- Người chơi bắt đầu ở 1.000 Elo. Hệ thống dùng Elo với hệ số K = 32 và bảy bậc từ Sắt đến Thách Đấu. Đề lấy theo Elo thấp hơn trong cặp. Mỗi cấp N5–N1 có 8 câu đọc và 8 câu nghe. Máy chủ chọn hai câu mỗi phần theo trọng số, thiên về câu khó hơn khi Elo tăng trong cùng cấp.
- Trận thắng thưởng 30 vàng, 15 gỗ và 5 tri thức nếu cả hai người đã nộp ít nhất một câu trả lời. Mỗi người nhận tối đa ba lượt thưởng mỗi ngày theo giờ Việt Nam.
- Đoạn nghe WAV được phục vụ cùng tài nguyên web. Nội dung nằm trong `scripts/ranked-listening-short.json` và `scripts/ranked-listening-extra.json`. Có thể tạo lại tệp với `scripts/generate-ranked-audio.ps1 -ScriptFile ranked-listening-short.json` và `scripts/generate-ranked-audio.ps1 -ScriptFile ranked-listening-extra.json -Rate -1` trên Windows có cài giọng tiếng Nhật.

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
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

Lệnh `lint` chạy TypeScript strict, kiểm tra biến/import chưa dùng và kiểm tra định dạng Prettier. Có thể chạy riêng `npm.cmd run typecheck` hoặc `npm.cmd run format:check`.

Để chạy kiểm thử trình duyệt, khởi động API và Vite bằng `npm.cmd run dev`. Playwright mặc định dùng Chrome. Với Edge đã cài, đặt `$env:PLAYWRIGHT_CHANNEL='msedge'` trong terminal chạy test. E2E tạo tài khoản và trường qua API. Khi cần tách dữ liệu, đặt `MONGODB_URI` trỏ tới database thử nghiệm trước khi khởi động API.

```powershell
npm.cmd run test:e2e
```

Ảnh QA và biên bản test nằm trong `.local/parity`, `test-results` (không đưa vào Git); ảnh Flutter đối chiếu ở `reference/flutter/screens`. Suite kiểm tra luồng học và reload trên desktop/mobile, API thật, chống lặp/ghi đồng thời, cách ly tài khoản, ticket riêng tư và toàn bộ 5 mốc đón lớp mà không cấp tài nguyên thử nghiệm.

Build xuất `apps/web/dist`, `apps/api/dist`, `packages/shared/dist`. Khi triển khai, phục vụ static web và proxy `/api` đến Node.js API; đặt `NODE_ENV=production`, `WEB_ORIGIN` theo origin thực, `MONGODB_URI` replica set, HTTPS và volume/object storage. API có thể đặt `HOST=0.0.0.0` khi chạy container. Không public cổng MongoDB ra internet. Các chỉ tiêu tải và khả dụng của SRS cần đo trên hạ tầng triển khai riêng.

## Cấu trúc

```text
apps/
  web/src/
    main.tsx              Điểm khởi chạy React
    flutter/              Campus, phòng chơi, component và CSS đối chiếu bản gốc
      screens/            Đăng nhập, mật khẩu, học tập, học vụ và báo cáo
    api/request.ts        Gọi HTTP, gửi cookie/CSRF, giải mã phản hồi và lỗi
    state/app-store.ts    Phiên đăng nhập, tiến độ, thao tác chờ và đồng bộ
    storage/drafts.ts     Snapshot và bản nháp IndexedDB theo tài khoản
  api/src/
    app.ts                Khởi tạo NestJS, middleware và seed nội dung
    controllers/          Auth, game, support, admin, health và validation ID
    config/               Cấu hình origin cho CORS và email khôi phục
    auth.ts, game.ts      Xác thực, phiên chơi và chấm bài
    database.ts, files.ts Truy cập MongoDB, transaction và tệp đính kèm
packages/shared/src/
  index.ts                Các export công khai của @learnjp/shared
  models.ts               Kiểu dữ liệu
  school-catalog.ts       Danh mục công trình, hoạt động và các mốc
  school.ts, rewards.ts   Trạng thái trường, nhiệm vụ và phần thưởng
  validation.ts           Schema Zod cho tài khoản và thao tác trường
  data/                   Nội dung và dữ liệu tham chiếu
scripts/                  Công cụ vận hành, migration và đối chiếu Flutter
tests/, e2e/              Vitest và Playwright
infra/, docs/, reference/ Docker Compose, tài liệu và ảnh đối chiếu
```

Quy ước phát triển và cách chọn vị trí cho mã mới nằm trong [AGENTS.md](AGENTS.md).

## Dữ liệu của bản Flutter

Ứng dụng mới dùng database độc lập. **Chưa chuyển tài khoản/dữ liệu Firebase production**, chưa đọc credential và chưa triển khai thay bản cũ. Xem [hướng dẫn chuyển dữ liệu](docs/MIGRATION.md) trước khi nhập dữ liệu thật. Mã nguồn gốc tại `C:\GR1\learn_jp` được giữ nguyên.

Xem [tình trạng kiểm chứng](docs/VERIFICATION.md) để phân biệt chức năng đã chạy kiểm tra với hạng mục vận hành cần cấu hình/đo thêm.
