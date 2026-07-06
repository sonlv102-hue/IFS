# Rà soát Phân hệ Ngân hàng & Ủy nhiệm chi (BANK)

Ngày lập: 2026-07-05
Tài liệu này đánh giá tính khả dụng, cấu trúc mã nguồn, và mức độ hoàn thiện của phân hệ Ngân hàng & Ủy nhiệm chi (BANK-MASTER & BANK-UNC).

---

## 1. Kết quả kiểm tra chuỗi hạch toán và tích hợp

Kiểm tra chuỗi: **Menu → Route → UI → API → Controller → Service → Database → Permission → Hạch toán → Báo cáo → Test**.

### 1.1. Bảng kiểm kê chức năng phân hệ

| Mã | Chức năng | UI | API | DB | Quyền | Hạch toán | Test | Trạng thái | Thiếu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **BK-003** | Danh mục tài khoản ngân hàng (BANK-MASTER) | app.js: loadBankAccountsView() | `/api/v1/bank-accounts` | `dm_bank_accounts` | `bank.view`, `bank.manage` | Không | Không | **PARTIAL** | Chạy migration thực tế, viết test |
| **BK-004** | Ủy nhiệm chi (BANK-UNC) | app.js: loadUncView() | `/api/v1/unc` | `bank_payment_orders`, `bank_payment_order_refs` | `bank.view`, `bank.create`, `bank.manage` | Ghi sổ qua Posting Engine (`UNC_PAID`) | Không | **PARTIAL** | Chạy migration thực tế, viết test |
| **BK-005** | Số dư tài khoản ngân hàng | app.js: hiển thị trong bank-accounts | `/api/v1/bank-accounts` | Đọc số dư sổ cái `ct00` | `bank.view` | Không | Không | **PARTIAL** | Chạy migration thực tế, viết test |
| **BK-007** | In mẫu Ủy nhiệm chi | Popup HTML in trực tiếp | `/api/v1/unc/:id/print` | Đọc `bank_payment_orders` | `bank.view` | Không | Không | **PARTIAL** | Chạy migration thực tế, viết test |

---

## 2. Phân tích chi tiết chuỗi liên kết

### 2.1. Danh mục tài khoản ngân hàng (BANK-MASTER)

- **Menu:** Đã khai báo tại `MENU_CONFIG` trong [public/app.js](file:///f:/MiniERP/public/app.js#L212).
- **Route Frontend:** Trỏ về tabTarget `bank-accounts`.
- **UI:** Đã định nghĩa hàm `loadBankAccountsView()` hiển thị danh sách tài khoản, số dư sổ cái, hạn mức tín dụng và form thêm/sửa.
- **API/Route Backend:** Định nghĩa tại [server.js](file:///f:/MiniERP/server.js#L245) trỏ tới controller.
- **Controller:** Sử dụng [bankController.js](file:///f:/MiniERP/src/controllers/bankController.js) thực thi các hàm CRUD danh mục.
- **Service:** Sử dụng [bankService.js](file:///f:/MiniERP/src/services/bankService.js) để kiểm tra hợp lệ của tài khoản Nợ đối ứng (bắt buộc thuộc nhóm `112x` chi tiết và đang hoạt động).
- **Database:** Script tạo bảng `dm_bank_accounts` nằm trong migration `010_bank_accounts_up.sql` chưa chạy thực tế.
- **Permission:** Quyền truy cập được gán `bank.view` và `bank.manage`.
- **Hạch toán & Báo cáo:** Không hạch toán trực tiếp, số dư kế toán lấy động từ sổ cái `ct00` của tài khoản `112x` tương ứng.
- **Test:** Chưa có file test.

### 2.2. Ủy nhiệm chi (BANK-UNC)

- **Menu:** Đã khai báo tại `MENU_CONFIG` trong [public/app.js](file:///f:/MiniERP/public/app.js#L213).
- **Route Frontend:** Trỏ về tabTarget `bank-unc`.
- **UI:** Đã triển khai hàm `loadUncView()` hiển thị danh sách UNC, form lập và sửa, hiển thị trạng thái phê duyệt trực quan.
- **API/Route Backend:** Khai báo tại [server.js](file:///f:/MiniERP/server.js#L250) với 13 endpoints xử lý vòng đời.
- **Controller:** Sử dụng [uncController.js](file:///f:/MiniERP/src/controllers/uncController.js) điều hướng yêu cầu.
- **Service:** Sử dụng [uncService.js](file:///f:/MiniERP/src/services/uncService.js) quản lý vòng đời chuyển trạng thái (`draft` -> `pending` -> `approved` -> `sent` -> `paid` -> `posted`).
- **Database:** Migration `011_unc_up.sql` định nghĩa bảng `bank_payment_orders` và `bank_payment_order_refs` chưa chạy thực tế.
- **Hạch toán:** Khi chuyển trạng thái sang `posted`, service sẽ gọi `PostingEngine.postEvent` tự động định khoản Nợ `331/6xx/133...` và Có `112` với mã sự kiện hạch toán `UNC_PAID` (không hard-code tài khoản).
- **Test:** Chưa có file test.

---

## 3. Các vấn đề nghiêm trọng phát hiện được

1. **Thiếu hoàn toàn kịch bản kiểm thử (Test Suite):** Phân hệ mới có luồng logic rất phức tạp (quản lý trạng thái vòng đời phê duyệt 7 bước của UNC, kiểm tra hạn mức thấu chi ngân hàng, chống thanh toán trùng hóa đơn nguồn) nhưng hoàn toàn không có bất kỳ kịch bản test tự động nào trong `src/config/`.
2. ~~**Schema dữ liệu chưa khả dụng thực tế:**~~ ✅ **ĐÃ GIẢI QUYẾT (BK-T01, 2026-07-05).** Toàn bộ cấu trúc bảng (`dm_bank_accounts`, `bank_payment_orders`, `bank_payment_order_refs`) đã được tạo trên DB `MinERP_DEV`. Xác nhận bằng 16 test case (đủ cột, PK, FK, UNIQUE, CHECK, index, permission, posting rules, idempotent).
3. **Mã nguồn chưa commit trên repository:** Các file controller, service và migration mới viết đều đang nằm ở danh sách file chưa được theo dõi (untracked) trong git, làm tăng nguy cơ xung đột code khi làm việc nhóm.
