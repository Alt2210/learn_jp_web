# Chuyển dữ liệu Flutter và Firebase

Ứng dụng mới chạy độc lập. Việc chuyển mã nguồn không tự chuyển dữ liệu Firebase production. Không chạy nhập thật trước khi có bản xuất, backup và đối soát.

## Nội dung đóng gói sẵn

`scripts/extract_source.py` đọc các hằng Dart, xuất 35 câu và 10 bài N5 sang `packages/shared/src/data`. `scripts/source-manifest.json` ghi số lượng và SHA-256 nguồn. Script này chỉ đọc dự án cũ; ảnh và font được sao chép có chọn lọc. Không sao chép `build`, `.git`, `node_modules`, credential hoặc cấu hình Firebase vào client mới.

## Xuất nguồn

`scripts/export-firestore.cjs` là công cụ read-only riêng. Dùng `firebase-admin` của môi trường tin cậy hoặc từ `LEARNJP_FLUTTER_SOURCE` (mặc định `C:/GR1/learn_jp`). Cung cấp quyền bằng Application Default Credentials hoặc `GOOGLE_APPLICATION_CREDENTIALS`; không đặt service-account JSON trong mã nguồn mới.

```powershell
$env:FIREBASE_SOURCE_PROJECT='your-source-project-id'
node scripts/export-firestore.cjs
```

Công cụ xuất user UID/email, school_profiles, progressV1, câu hỏi, catalog và metadata ticket. Không xuất mật khẩu, token hay private key. Bản xuất chứa dữ liệu cá nhân, nằm trong `.local/migration` và phải được bảo vệ.

## Kiểm tra trước nhập

```powershell
npm.cmd run import:legacy -- .local/migration/firestore-export-XXXXXXXX.json
```

Đây là dry-run cho tài khoản/trường: kiểm tra schema hồ sơ, parse JSON school slot, số dư, XP, footprint và ID. Không tự chuyển save thiếu layout thành trường rỗng. Bản cũ chưa có campus cần được nâng cấp/đồng bộ qua bản Flutter trước. Dữ liệu chỉ nằm trên Hive phải xuất/đồng bộ từ đúng thiết bị và tài khoản nguồn.

Định dạng JSON chuẩn:

```json
{
  "format": "learnjp-firestore-v1",
  "users": [{
    "uid": "firebase-uid",
    "email": "user@example.com",
    "profile": {"principalName":"An","schoolName":"Sakura","entryLevel":"new","dailyGoal":10},
    "progressV1": {"school":"JSON school slot","lessonsN5":"JSON lesson ids","study":"JSON study slot","quests":"JSON quest slot"}
  }],
  "questions": [{"id":"question-id","data":{}}]
}
```

## Nhập vào database thử nghiệm

Đặt `MONGODB_URI` đến replica set đích được chọn, chạy dry-run và kiểm tra báo cáo `.local/migration/report-*.json`, rồi:

```powershell
npm.cmd run import:legacy -- export.json --apply
```

Công cụ nhập user/trường bằng transaction, ánh xạ UID, giữ tài nguyên/XP/cấp/vị trí/sao/bài/cờ thưởng/cư dân, tiến độ nhiệm vụ, ngày học và thống kê câu trả lời nếu có trong bản xuất. Thẻ ôn giữ ID và lịch SM2, cùng câu hỏi riêng để tiếp tục ôn; không đưa các câu hỏi cá nhân này vào ngân hàng câu hỏi chung. Enum số Dart được ánh xạ rõ sang mã chuỗi. Dữ liệu gốc của tài khoản được giữ trong `legacyarchives` để đối soát. Chạy lại bỏ qua trường đã tồn tại và không ghi đè trường đang chơi; email đã đăng ký ở bản web cần được liên kết danh tính có kiểm chứng trước, không tự gộp.

Tài khoản nhập mới có mật khẩu ngẫu nhiên không được tiết lộ. Người dùng thiết lập mật khẩu bằng **Quên mật khẩu**; cần xác minh luồng email trước cutover. Quyền admin không được tự chuyển từ trường dữ liệu do client cung cấp; cấp lại bằng công cụ quản trị có kiểm soát.

## Phần cần đối soát trước cutover

- Catalog và ticket có trong bản xuất nhưng **chưa được tự ghi đè/import bởi công cụ tài khoản**. Dùng trình quản trị catalog sau khi đối chiếu ID. Ticket và tệp Firebase Storage cần công cụ ánh xạ owner/storage riêng trước khi thay hệ thống hỗ trợ thật.
- Phiên thi đang chạy của Flutter được lưu trong bản gốc để đối soát, không được coi là phiên web hợp lệ. Hoàn tất phiên ở bản cũ hoặc xác định chính sách chuyển trước cutover.
- Lịch sử trường gần đây được giữ; báo cáo phiên chi tiết ngoài những dữ liệu nguồn có sẵn cần được xác định riêng. Không thể tái tạo những câu trả lời mà bản cũ không lưu.
- Đối chiếu từng tài khoản, không chỉ đếm document: vàng/gỗ/tri thức, XP, công trình/cấp, plots, placements, lesson IDs, bestStars, claimed, cư dân và thẻ ôn.
- Chốt cửa sổ dừng ghi hoặc cơ chế delta; backup; kiểm chứng email đăng nhập lại; xác định rollback gồm cả dữ liệu phát sinh sau cutover.

Chưa có thao tác đọc/ghi Firebase production nào được chạy trong quá trình xây bản web này.
