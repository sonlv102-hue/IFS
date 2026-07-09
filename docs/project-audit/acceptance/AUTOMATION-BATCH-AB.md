# Biên bản nghiệm thu — Automation Batch A + B

**Ngày:** 2026-07-07
**Tài liệu chiến lược:** `docs/decisions/2026-07-07_automation-strategy.md`,
`docs/project-audit/10-automation-maturity-matrix.md`

## Batch A — Nền tảng

| Việc | Kết quả |
| --- | --- |
| Audit toàn bộ logic hạch toán có song song với PostingEngine không | ✅ Không có — grep `INSERT/UPDATE/DELETE ct00` toàn `src/` chỉ khớp `postingEngine.js` và `voucherService.js` (nguồn gốc hợp lệ) |
| Idempotency | ✅ Đã có từ trước — `UX_acc_events_active_source` (filtered unique index, migration 012) |
| Chuẩn hóa audit log | ✅ Vá 2 lỗ: `closingEntryController.js` (kết chuyển/đảo kết chuyển), `periodController.js` (khóa/mở kỳ) — trước đây không ghi `logAudit` |
| Chuẩn hóa business status vs posting status | ✅ Xác nhận quy ước hiện tại (status enum + `acc_event_id` + `last_post_error`) đủ dùng, không refactor đổi tên cột hàng loạt (rủi ro cao, lợi ích thấp) — ghi thành quy ước dùng chung trong tài liệu chiến lược |

## Batch B — Doanh thu (phần không cần Kho/COGS, đúng ranh giới BLOCKED)

### 1. Auto-post hóa đơn bán hàng khi xác nhận

- **Trước:** `confirmInvoice()` chỉ đổi status → kế toán phải bấm "Hạch toán" riêng.
- **Sau:** `confirmInvoice()` tự động gọi `postInvoice()` ngay sau khi xác nhận. Hóa đơn đủ điều kiện
  (KH tồn tại, TK hợp lệ, kỳ mở, không trùng) → `status='posted'` ngay lập tức, trả `autoPosted: true`.
  Hóa đơn có vấn đề → dừng ở `status='confirmed'`, `last_post_error` ghi rõ lý do, `autoPosted: false`
  — **không tự đoán/sửa số liệu**, chỉ dừng lại đúng chỗ và giải thích.
- File sửa: `src/services/salesInvoiceService.js` (`confirmInvoice`), `src/controllers/salesInvoiceController.js`
  (message phân biệt tự động hạch toán thành công/thất bại), `public/app.js` (đổi nhãn nút "Hạch toán" →
  "Thử lại hạch toán" cho đúng ngữ nghĩa retry sau khi auto-post thất bại).

### 2. Accounting Exception Center v1

Màn hình mới "Hàng chờ ngoại lệ kế toán" (menu `exception-center`, nhóm Tổng quan) tổng hợp **4 nguồn
dữ liệu thật** (không hư cấu):

1. Hóa đơn bán hàng đã xác nhận nhưng chưa hạch toán (auto-post thất bại hoặc đang chờ).
2. UNC tồn đọng quá 3 ngày ở trạng thái pending/approved/sent (ngưỡng minh họa, chưa có SLA chính thức).
3. Dòng sao kê ngân hàng chưa khớp (`recon_status='unmatched'`).
4. Chứng từ PK1/PT1/PC1/BC1/BN1 còn nháp quá 5 ngày.

Mỗi ngoại lệ có: module, mã lỗi, mức độ (high/medium/low), mô tả, hành động đề xuất, liên kết tới màn
hình xử lý (điều hướng bằng `navigateTo`), thời điểm phát sinh. **Không bao gồm** "thiếu phiếu xuất
kho"/"chưa tính giá vốn" vì các nguồn đó chưa tồn tại (Kho/Sản xuất còn BLOCKED).

File mới: `src/services/exceptionCenterService.js`, `src/controllers/exceptionCenterController.js`.
File sửa: `server.js` (route `GET /api/v1/exceptions`, permission `reports.view`), `public/navigationConfig.js`
(menu + `FEATURE_REGISTRY['exception-center']='partial'`), `public/app.js` (`loadExceptionCenterView`).

## Test

- `testSalesInvoice.js` viết lại theo hành vi auto-post — **22/22 PASS**, bổ sung ca kiểm tra đường
  ngoại lệ (TK không tồn tại → confirm vẫn 200 nhưng `autoPosted=false`, xuất hiện đúng ở danh sách cần
  hạch toán và Exception Center).
- `testExceptionCenter.js` mới — **13/13 PASS** (401 không token, tạo ngoại lệ thật, đếm đúng, lọc theo
  module/severity, `summary.by_module` cộng đúng bằng `summary.total`, dọn dẹp).
- `npm test` toàn bộ — **25/25 bộ PASS**, exit code 0 (đã cập nhật `testNavigationRegistry.js` thêm
  `exception-center` vào `KNOWN_VIEWS`). [Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi
  nhầm "27/27 bộ", số thật = 25.]

## Giới hạn

- Ngưỡng "tồn đọng" (3 ngày UNC, 5 ngày chứng từ nháp) là giá trị mặc định minh họa — **cần kế toán
  trưởng xác nhận SLA thật** trước khi coi là quy tắc chính thức (không phải bug, là quyết định nghiệp
  vụ chưa có).
- Chưa kiểm chứng UI qua trình duyệt thật — `FEATURE_REGISTRY['exception-center']` giữ `partial`.
- Batch C (Mua hàng/Kho — 3-way match, COGS) **không thực hiện**, đúng ranh giới BLOCKED đã xác nhận
  lại trong `docs/decisions/2026-07-07_automation-strategy.md`.
- Batch D (auto-match ngân hàng theo ngưỡng tin cậy), Batch E (lịch chạy tự động khấu hao/phân bổ/lương),
  Batch F (Closing Center checklist) — chưa triển khai, để lại trong `10-automation-maturity-matrix.md`
  làm kế hoạch tiếp theo (đều cần thêm quyết định về ngưỡng/lịch/permission trước khi code).
