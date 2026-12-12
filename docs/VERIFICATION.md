# Đối chiếu bản TypeScript với Flutter

Ngày kiểm tra: 08/11/2026. Đích chuyển đổi là giữ giao diện, nội dung và thuật toán của `C:\GR1\learn_jp`, thay phần triển khai bằng TypeScript và MongoDB. Không dùng Flutter runtime trong bản web.

## Các phần đã đối chiếu

| Nguồn Flutter (`lib/`) | Bản TypeScript |
| --- | --- |
| `widgets/campus_map.dart`, mô hình campus, painter địa hình và học sinh | `apps/web/src/flutter/World.tsx`, `terrain.ts`, `student.tsx` |
| Campus, học tập, phòng chơi, hồ sơ, học vụ, hỗ trợ, quản trị | `apps/web/src/flutter/FlutterApp.tsx`, `Screens.tsx`, `Journal.tsx`, `CampusPanels.tsx`, `ProfileForm.tsx`, `Support.tsx`, `Admin.tsx` |
| Minigame và Flame runner/catching | `apps/web/src/flutter/Game.tsx`, `QuestionLayouts.tsx`, `Arena.tsx` |
| `models/school_progress.dart`, nhiệm vụ, phần thưởng, mở khóa | `packages/shared/src/school.ts`, `rewards.ts`, `flutter-parity.ts` |
| `providers/study_provider.dart`, SM2, thống kê, bài thi thử | `packages/shared/src/flutter-parity.ts`, `apps/api/src/game.ts` |
| Ngân hàng câu hỏi và lộ trình N5 | `packages/shared/src/data/` — 35 câu, 5 chặng, 10 bài |

Ảnh, font và nội dung được lấy từ dự án gốc. Bản vẽ campus dùng phép chiếu, kích thước, lớp hiển thị và bộ sinh số ngẫu nhiên có seed tương ứng Dart. NPC đi trên lưới theo bốn hướng. Khi mở trang con rồi quay lại, campus được giữ để bảo toàn camera.

Các quy tắc được chuyển gồm HP, thời gian chờ từng trò, số câu, sao và ngưỡng đạt; thưởng lần đầu/lượt trong ngày; cấp trường; mở đất; điều kiện công trình; chuỗi đón Aki/Ren/Hana; nhiệm vụ khóa theo trình tự; ôn thẻ và bốn mức tự đánh giá; thi thử 25 câu/25 phút có sửa đáp án, bỏ qua và tiếp tục phiên.

Chép chính tả sử dụng khoảng cách trên Unicode code point như Dart. Viết Kanji dùng mặt nạ ký tự 96 × 96 xuất từ Flutter gốc, vùng dung sai và ngưỡng bao phủ theo thuật toán nguồn; không phải bộ nhận dạng thứ tự nét.

## Bằng chứng kiểm tra

Ngày 12/12/2026, sau khi tổ chức lại mã nguồn, `npm.cmd run lint` và build production đều đạt. Vitest đạt 42/42 với MongoDB replica set cục bộ, gồm ba ca mới cho store và kiểm tra origin của email trong luồng đặt lại mật khẩu. Playwright đạt 4/4 trên Microsoft Edge ở các kích thước desktop và điện thoại. Vite báo hai gói JavaScript vượt 500 kB sau minify, gồm gói chính và Phaser.

### Lượt đối chiếu Flutter ngày 08/11/2026

- TypeScript: kiểm tra kiểu cho API, web và shared.
- Vitest: **39/39 ca đạt**, gồm domain, API thực với MongoDB replica set, hành trình khai giảng, migration và đối chiếu Dart.
- Playwright: **4/4 bài đạt** trong lượt chạy cuối (58,4 giây). Đăng ký qua giao diện, học bài đầu, mở khóa bài kế tiếp, reload giữ tiến độ, đọc snapshot khi API trả 503, campus desktop/mobile, zoom hai ngón mô phỏng và mở/thoát 10 minigame ở 390 px và 1366 px.
- Kiểm tra bổ sung đã đạt: ba thẻ sổ nhiệm vụ, lưu hồ sơ, cài đặt giọng đọc, bốn thẻ báo cáo, sửa/bỏ qua/tiếp tục bài thi, gửi ticket local kèm tệp, đọc hòm thư và đặt/xoay/hủy bản nháp công trình.
- Chạy 11 test campus/phòng chơi Flutter trên bản sao cục bộ của nguồn; xuất lại ảnh tham chiếu để tránh dùng ảnh cũ. Test xuất mặt nạ Kanji cũng đã qua.
- `scripts/parity/reference.dart` chạy với model Dart nguồn, sinh fixture phần thưởng, khoảng cách chuỗi và chuỗi số ngẫu nhiên. Test TypeScript so kết quả với fixture đó.
- Build production xuất `apps/web/dist`, `apps/api/dist`, `packages/shared/dist`.

Ảnh Flutter tham chiếu: `reference/flutter/screens/`. Ảnh web mỗi lần QA: `.local/parity/`. Hash mã nguồn Flutter lúc đối chiếu: `reference/flutter/source-sha256.json`. Các ảnh hiện dùng để đối chiếu bằng mắt; chưa có kiểm tra tự động khẳng định mọi pixel trùng nhau.

## Ranh giới kiểm chứng

Đã kiểm tra Chromium cục bộ và đối chiếu các phần nêu trên. Chưa thể khẳng định giống tuyệt đối từng pixel trên mọi thiết bị: CSS/browser có thể rasterize font khác Flutter; cần nghiệm thu trực quan thêm trên thiết bị đích. Chưa kiểm tra toàn bộ ma trận Safari/Firefox, cảm ứng trên thiết bị thật hay độ trễ mạng thực tế.

Việc đổi Firebase sang NestJS/MongoDB làm thay cơ chế xác thực và đồng bộ. Thao tác tài nguyên được server xác nhận bằng transaction/version/biên nhận chống lặp; offline đọc snapshot và giữ thao tác chờ đồng bộ. Hòm thư web hiện tải lại mỗi 10 giây. Đây là các giới hạn vận hành cần kiểm chứng cùng trải nghiệm gốc.

TTS dùng Web Speech `ja-JP`; chất lượng giọng và tốc độ phụ thuộc trình duyệt/hệ điều hành. SMTP/S3 chưa cấu hình; development ghi thư khôi phục vào `.local/mail`, tệp vào vùng riêng `.local/uploads`.

Chưa đọc hoặc chuyển dữ liệu Firebase production, chưa triển khai công khai. Công cụ migration có dry-run; phiên thi cũ được lưu để đối soát, chưa chuyển thành phiên web đang chạy. Xem [MIGRATION.md](MIGRATION.md). Chưa đo tải đồng thời, SLA hay nghiệm thu toàn bộ SRS trên hạ tầng production.
