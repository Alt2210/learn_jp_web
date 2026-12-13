# Kiến trúc ứng dụng

Learn JP là monorepo TypeScript quản lý bằng npm workspaces. Node.js chạy API và công cụ phát triển; React và Phaser chạy trong trình duyệt.

## Các workspace

- `apps/web`: React quản lý màn hình và biểu mẫu; Phaser vẽ campus và hoạt động thời gian thực. `src/app/App.tsx` giữ campus được mount trong lúc mở trang con để bảo toàn camera. Các trang nằm trong `pages`, phần triển khai theo chức năng nằm trong `features`, component dùng chung nằm trong `components`.
- `apps/api`: NestJS xử lý xác thực, phiên chơi, chấm bài và lưu dữ liệu. Controller kiểm tra đầu vào/quyền rồi chuyển cho service. MongoDB replica set cung cấp transaction cho cập nhật tài nguyên và biên nhận chống lặp.
- `packages/shared`: kiểu dữ liệu, schema và hàm nghiệp vụ dùng chung. Các module học tập, ôn bài, campus và cấu hình hoạt động được tách riêng; import nội bộ trỏ trực tiếp tới module định nghĩa để tránh vòng phụ thuộc.

## Luồng dữ liệu

Trình duyệt gửi yêu cầu qua `api/request.ts`, kèm cookie phiên và CSRF cho thao tác ghi. `state/app-store.ts` quản lý trạng thái đã xác nhận cùng thao tác đang chờ. IndexedDB lưu snapshot và bản nháp theo tài khoản. Server kiểm tra version và `operationId` trước khi ghi; phần thưởng chỉ hiển thị sau khi được xác nhận.

Nội dung khởi tạo nằm trong `packages/shared/src/data`. Seed giữ nguyên ID và chỉ thêm nội dung thiếu, bảo toàn dữ liệu đã được quản trị viên sửa. Việc refactor không đổi route, cookie, khóa IndexedDB hay định dạng dữ liệu đã lưu. Các trường tương thích dữ liệu cũ trong API được giữ để không làm mất khả năng đọc dữ liệu hiện có.

## Đồ họa và tính ổn định

`campus.ts` chứa phép chiếu isometric và lưới đường đi. `SeededRandom` tạo chuỗi xác định để vị trí trang trí và đồ họa ổn định. Thay tên hoặc tổ chức module không thay thuật toán; thông báo bản quyền của thuật toán bên thứ ba nằm trong `THIRD_PARTY_NOTICES.md`.

Thứ tự CSS trong `main.tsx` là base, activities, layout. Giữ thứ tự này khi thay đổi kiểu hiển thị.
