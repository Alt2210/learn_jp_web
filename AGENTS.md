# Phát triển Learn JP Web

## Cấu trúc và trách nhiệm

- Bắt đầu từ `apps/web/src/main.tsx` khi lần theo giao diện. `flutter/FlutterApp.tsx` quản lý campus và ngăn xếp màn hình. Giữ campus được mount khi mở phòng con để bảo toàn camera. Màn hình dạng trang nằm trong `flutter/screens/`. Component trực quan dùng chung nằm trong `flutter/ui.tsx`.
- Đặt state cục bộ của biểu mẫu và hiệu ứng trong component sở hữu chúng. Phiên đăng nhập, trạng thái trường và thao tác đang đồng bộ thuộc `state/app-store.ts`. Dùng `api/request.ts` cho HTTP và `storage/drafts.ts` cho IndexedDB. `apps/web/src/api.ts` là điểm import chung cho giao diện.
- Chọn controller trong `apps/api/src/controllers/` theo nhóm route. Controller kiểm tra đầu vào, quyền và chuyển việc xử lý cho service. Đặt logic phiên chơi, chấm bài trong `game.ts`, xác thực trong `auth.ts` và lưu trữ tệp trong `files.ts`. Khởi tạo middleware ở `app.ts`.
- Khi web và API cùng cần một luật hoặc kiểu dữ liệu, đặt nó trong `packages/shared/src/` và xuất qua `index.ts`. Trong package này, import trực tiếp từ mô-đun định nghĩa để tránh vòng phụ thuộc. Tách dữ liệu danh mục, schema và luật thay đổi trạng thái theo các tệp hiện có.
- Giữ nội dung học và dữ liệu đối chiếu ở `packages/shared/src/data/`. Khi cập nhật nội dung nguồn, kiểm tra công cụ trong `scripts/`, fixture và tài liệu đối chiếu liên quan.

## Quy ước viết mã

- Dùng PascalCase cho component, class và kiểu dữ liệu. Tệp chứa một màn hình lấy tên component. Dùng camelCase cho hàm, biến và hook; tên hook bắt đầu bằng `use`. Tệp tiện ích mới dùng kebab-case và controller dùng hậu tố `.controller.ts`.
- Dùng `import type` cho kiểu dữ liệu khi có thể. Với dependency injection của NestJS, giữ import giá trị cho class được dùng làm token. Kiểm tra dữ liệu đầu vào bên ngoài bằng schema trước khi áp dụng nghiệp vụ.
- Ưu tiên hàm có tên thể hiện hành vi. Tách hàm hoặc component khi có trách nhiệm độc lập hoặc cùng logic xuất hiện ở nhiều nơi. Giữ nhãn tiếng Việt, văn bản tiếng Nhật, lớp CSS và thứ tự import stylesheet khi thay đổi cấu trúc.
- Theo cấu hình Prettier và TypeScript ở thư mục gốc. Giữ import, biến và tham số đang dùng. Khi sửa một lỗi, ưu tiên ca kiểm thử tái hiện lỗi qua điểm gọi thực tế.

## Dữ liệu và tương thích

- Server xác nhận mọi thay đổi tài nguyên. Giữ `operationId` và phiên bản gốc khi gửi lại thao tác. Dùng cơ chế transaction/biên nhận của `Database`; chỉ hiển thị phần thưởng đã xác nhận. Kiểm tra chủ sở hữu khi áp dụng snapshot và phản hồi đến muộn.
- Giữ hợp đồng route, cookie, CSRF, quyền quản trị, quyền đọc tệp và các khóa IndexedDB hiện có. Thay đổi trường lưu trữ hoặc định dạng API cần phương án tương thích và đồng thuận trước khi triển khai. Seed nội dung phải bảo toàn dữ liệu quản trị viên đã chỉnh sửa.

## Kiểm tra

1. Từ thư mục gốc, chạy `npm.cmd run lint` để kiểm tra kiểu, import chưa dùng và định dạng. Type-check dựng khai báo của shared trước khi kiểm tra các workspace phụ thuộc.
2. Khởi động MongoDB replica set bằng `npm.cmd run db:local` hoặc Docker Compose. Chạy `npm.cmd test` cho domain, API, đồng bộ, migration và đối chiếu Flutter.
3. Khi thay đổi giao diện hoặc luồng người dùng, chạy web/API với database thử nghiệm rồi chạy `npm.cmd run test:e2e`. Xem README để chọn trình duyệt. Đối chiếu với `reference/flutter/screens/` khi sửa bố cục.
4. Chạy `npm.cmd run build` để kiểm tra đầu ra production của shared, API và web.
