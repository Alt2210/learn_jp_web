# Kiểm tra ứng dụng

## Kết quả refactor ngày 13/12/2026

- `npm.cmd run lint`: đạt kiểm tra TypeScript và Prettier.
- `npm.cmd test`: 46/46 ca đạt với MongoDB replica set cục bộ. Bốn ca chỉ dành cho công cụ chuyển dữ liệu đã được loại cùng công cụ đó.
- `npm.cmd run build`: shared, API và web đều build thành công. Vite vẫn cảnh báo kích thước gói chính và Phaser vượt 500 kB.
- `npm.cmd run test:e2e` với `PLAYWRIGHT_CHANNEL=msedge`: 6/6 ca đạt trong 3,6 phút, dùng API thật và database thử nghiệm riêng.
- Năm bộ dữ liệu được đổi tên/di chuyển giữ nguyên nội dung JSON, gồm dữ liệu học, mặt nạ Kanji và fixture kiểm tra.

## Kiểm tra tự động

Chạy từ gốc repository với MongoDB replica set cục bộ đang hoạt động:

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

- Vitest kiểm tra luật tài nguyên, phần thưởng, mở khóa, lịch ôn bài, phép chiếu campus, đường đi, chuỗi ngẫu nhiên có seed, đồng bộ store, API và xếp hạng.
- Kiểm tra API tạo database riêng và chỉ xóa database thử nghiệm sau khi hoàn tất.
- `tests/fixtures` chứa các giá trị kỳ vọng cố định để phát hiện thay đổi hành vi trong quá trình refactor.
- Build production tạo `packages/shared/dist`, `apps/api/dist` và `apps/web/dist`.

Để kiểm tra trình duyệt, chạy API và Vite bằng `npm.cmd run dev`, rồi chạy `npm.cmd run test:e2e`. Playwright kiểm tra campus ở desktop/điện thoại, đăng ký, học bài, tiếp tục tiến độ, minigame, học vụ, hỗ trợ, ghé thăm trường và xếp hạng. Ảnh chụp nằm trong `.local/qa`; trace và kết quả nằm trong `test-results`. Có thể chọn Edge bằng biến `PLAYWRIGHT_CHANNEL=msedge`.

## Giới hạn vận hành

Các bài kiểm tra cục bộ không thay thế đo tải, SLA hay kiểm tra toàn bộ Safari/Firefox và thiết bị cảm ứng thật. Chất lượng Web Speech `ja-JP` phụ thuộc giọng có sẵn trong trình duyệt/hệ điều hành. Chấm Kanji kiểm tra hình dáng bằng mặt nạ và vùng dung sai, không nhận dạng thứ tự nét.

Email khôi phục cần cấu hình SMTP. Tệp đính kèm cần object storage hoặc volume bền vững khi triển khai; thư/tệp development được lưu trong `.local`. Xem [triển khai](DEPLOYMENT.md) và [kiến trúc](ARCHITECTURE.md).
