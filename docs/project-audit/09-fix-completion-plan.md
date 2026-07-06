# 09 — Kế hoạch fix để hoàn thành hệ thống

**Ngày lập:** 2026-07-05
**Mục tiêu:** đưa MiniERP từ trạng thái “có nền tảng và workflow cơ bản” sang trạng thái “sẵn sàng cho pilot/production-ready” bằng cách đóng các blocker P0/P1 còn lại và hoàn thiện các module có giá trị cho người dùng.

---

## 1. Nguyên tắc điều hành

1. Làm trên môi trường Development (`MinERP_DEV`) và không sửa DB gốc.
2. Mỗi ticket phải có:
   - hiện trạng,
   - phương án,
   - thay đổi code/db,
   - test hoặc kiểm tra thủ công,
   - điều kiện nghiệm thu.
3. Không làm module Mua/Bán/Kho/Sản xuất trước khi Blueprint được duyệt.
4. Bất kỳ thay đổi schema nào đều phải có migration và rollback.
5. Mọi sửa lỗi hạch toán phải đi qua Posting Engine và không ghi trực tiếp `ct00`.

---

## 2. Ưu tiên thực hiện

### P0 — Chặn triển khai

1. ACC-015-T01 — Fix `acc_events` UNIQUE cho nhiều chi nhánh
2. ACC-DATA-T01 — Dọn orphan data PK1 `APK10079281`

### P1 — Phải sửa trước khi production-ready

1. INFRA-T01 — Thêm `testP0Fixes.js` vào `npm test`
2. ACC-P1-T03 — Thêm audit trail khi hủy ghi sổ
3. BK-T04 — Nghiệm thu UNC đầy đủ 6 trạng thái
4. BK-STMT-T01 — Nhập sao kê ngân hàng
5. BK-RECON-T01 — Đối chiếu sao kê
6. RPT-B02-T01 / RPT-B03-T01 — UI riêng cho B02/B03
7. RPT-SoCN-T01 / RPT-SoCN-T02 — Sổ chi tiết công nợ
8. PAY-ADJ-T01 / PAY-SLIP-T01 — Điều chỉnh công + phiếu lương UI

---

## 3. Workstream 1 — Hạch toán lõi (Ưu tiên cao nhất)

### Ticket 1: ACC-015-T01

**Mục tiêu:**

- Fix lỗi `acc_events` UNIQUE khi có nhiều `ma_dvcs` và cùng kỳ post khấu hao/phân bổ.

**Nhiệm vụ:**

- Cập nhật `src/services/fixedAssetService.js` và `src/services/toolService.js`.
- Đổi `source_ref` từ dạng `DEP:${period}` / `ALLOC:${period}` sang dạng có `ma_dvcs`.
- Tạo migration 015 thay thế migration 012 nếu cần.
- Thêm test cho 2 chi nhánh cùng post.

**Điều kiện nghiệm thu:**

- Post khấu hao/phân bổ ở ≥ 2 chi nhánh không rollback.
- `acc_events` hoạt động đúng với `source_ref` có `ma_dvcs`.

**File liên quan:**

- [src/services/fixedAssetService.js](src/services/fixedAssetService.js)
- [src/services/toolService.js](src/services/toolService.js)
- [src/services/postingEngine.js](src/services/postingEngine.js)

### Ticket 2: ACC-DATA-T01

**Mục tiêu:**

- Dọn dữ liệu orphan chứng từ `APK10079281` đúng quy trình.

**Nhiệm vụ:**

- Unpost chứng từ bằng API/UI đúng quy trình.
- Xóa chứng từ bằng quy trình đã được phép.
- Kiểm tra không còn dòng trong `ct00`, `ph11`, `ct11`.

**Điều kiện nghiệm thu:**

- `SELECT` xác nhận 0 dòng cho `stt_rec='APK10079281'` trong các bảng liên quan.

---

## 4. Workstream 2 — Regression test & infra

### Ticket 3: INFRA-T01

**Mục tiêu:**

- Đảm bảo toàn bộ regression test chạy bằng `npm test`.

**Nhiệm vụ:**

- Cập nhật [package.json](package.json) để thêm `testP0Fixes.js`.
- Chạy lại toàn bộ test suite.

**Điều kiện nghiệm thu:**

- `npm test` chạy thành công với số bộ test tăng từ 10 lên 11.

### Ticket 4: ACC-P1-T03

**Mục tiêu:**

- Lưu thông tin hủy ghi sổ (`reversed_by`, `reversed_at`, `reverse_reason`).

**Nhiệm vụ:**

- Cập nhật [src/services/voucherService.js](src/services/voucherService.js).
- Nếu header tables chưa có cột, chuẩn bị migration.
- Thêm test cho unpost voucher.

**Điều kiện nghiệm thu:**

- Sau khi unpost, header table có giá trị cho trường audit trail.

---

## 5. Workstream 3 — Ngân hàng

### Ticket 5: BK-T04

**Mục tiêu:**

- Đảm bảo UNC workflow đầy đủ 6 trạng thái và không bị lỗi edge case.

**Nhiệm vụ:**

- Mở rộng [src/config/testBankUncWorkflow.js](src/config/testBankUncWorkflow.js).
- Test các case: Draft → Pending → Approved → Sent → Paid → Posted.
- Test hủy, period lock, phí ngân hàng, và hạch toán tương ứng.

**Điều kiện nghiệm thu:**

- Có biên bản test riêng cho BK-T04.
- Tất cả case pass.

### Ticket 6: BK-STMT-T01

**Mục tiêu:**

- Hoàn thiện nhập sao kê ngân hàng.

**Nhiệm vụ:**

- Tạo migration 013 cho các bảng:
  - `bank_statements`
  - `bank_statement_lines`
  - `bank_import_profiles`
- Implement API:
  - `POST /bank/statements/import`
  - `GET /bank/statements`
  - `GET /bank/statements/:id/lines`
- Implement UI nhập/hiển thị sao kê.
- Chống trùng bằng hash theo `(ngày + ref + amount)`.

**Điều kiện nghiệm thu:**

- Import cùng file 2 lần không tạo bản ghi trùng.
- Import file mẫu từ 3 ngân hàng khác nhau thành công.

### Ticket 7: BK-RECON-T01

**Mục tiêu:**

- Hoàn thiện đối chiếu sao kê với chứng từ.

**Nhiệm vụ:**

- Tạo migration 014 cho `bank_recon_links`.
- Implement gợi ý tự động, khớp tay/tách/gộp, báo cáo chênh lệch.

**Điều kiện nghiệm thu:**

- Có thể đối chiếu sao kê với chứng từ và hiển thị chênh lệch.

---

## 6. Workstream 4 — Báo cáo & công nợ

### Ticket 8: RPT-B02-T01 / RPT-B03-T01

**Mục tiêu:**

- Tách view riêng cho B02 và B03 thay vì dùng tab chung.

**Nhiệm vụ:**

- Cập nhật frontend trong [public/app.js](public/app.js).
- Dùng API báo cáo hiện có.

**Điều kiện nghiệm thu:**

- Người dùng mở được view riêng cho B02/B03.

### Ticket 9: RPT-SoCN-T01 / RPT-SoCN-T02

**Mục tiêu:**

- Hiển thị sổ chi tiết công nợ phải thu/phải trả theo đối tác.

**Nhiệm vụ:**

- Implement API + UI cho 131/331.
- Tính số dư đầu kỳ, phát sinh, số dư cuối kỳ.

**Điều kiện nghiệm thu:**

- Lọc theo mã khách hàng / nhà cung cấp và xem số dư đúng.

---

## 7. Workstream 5 — Nhân sự và UI tiện ích

### Ticket 10: PAY-ADJ-T01

**Mục tiêu:**

- Hoàn thiện điều chỉnh công trên UI và API.

**Nhiệm vụ:**

- Dùng schema `attendance_adjustments` hiện có.
- Implement CRUD và UI.

### Ticket 11: PAY-SLIP-T01

**Mục tiêu:**

- Thêm trang xem phiếu lương và nút in PDF.

---

## 8. Lộ trình đề xuất (5 bước)

### Tuần 1 — Ổn định hạch toán

- Fix ACC-015-T01
- Fix ACC-DATA-T01
- Fix ACC-P1-T03
- Thêm test và verify

### Tuần 2 — Nền tảng & regression

- Fix INFRA-T01
- Hoàn thiện BK-T04
- Chuẩn bị test cho ngân hàng

### Tuần 3 — Ngân hàng

- Implement BK-STMT-T01
- Implement BK-RECON-T01

### Tuần 4 — Báo cáo & công nợ

- Implement B02/B03 view riêng
- Implement sổ chi tiết công nợ

### Tuần 5 — UAT & polish

- Chạy UAT từng phân hệ
- Cập nhật acceptance results
- Chuẩn bị go-live checklist

---

## 9. Definition of Done chung

Một ticket được xem là “xong” khi:

- code đã sửa,
- API/DB/UI hoạt động,
- có test hoặc kiểm tra thủ công,
- trạng thái trong `FEATURE_REGISTRY` được cập nhật đúng,
- có entry trong `08-acceptance-results.md`.

---

## 10. Những gì KHÔNG làm trong giai đoạn này

- Không tạo schema mới cho Mua/Bán/Kho/Sản xuất trước Blueprint.
- Không dùng CRUD suy đoán cho nghiệp vụ chưa được chốt.
- Không sửa DB gốc.
