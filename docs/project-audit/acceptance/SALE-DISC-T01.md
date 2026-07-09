# Biên bản nghiệm thu — SALE-DISC-T01: Giảm giá hàng bán sau ghi sổ

**Ngày:** 2026-07-09
**Trạng thái:** ✅ DONE
**Quyết định nghiệp vụ tham chiếu:** `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 4

---

## 1. Tóm tắt

Cho phép giảm giá hóa đơn bán hàng **đã ghi sổ**, tuyệt đối không sửa trực tiếp hóa đơn gốc. Hóa đơn
**chưa** ghi sổ tiếp tục dùng cơ chế sửa trực tiếp đã có sẵn từ `SALES-INV-T01`
(`salesInvoiceService.updateInvoice()`, chỉ cho phép khi `status='draft'`) — không cần chứng từ riêng,
đúng quyết định, không xây lại việc đã có. Mã chứng từ `GGHB1`.

## 2. Thiết kế

### 2.1 Migration 024

`sales_discounts` (header: `so_ct`, `ngay_ct`, `ly_do` bắt buộc, `tk_co`, `tong_giam`, `status`) +
`sales_discount_lines` (mỗi dòng = 1 lần giảm giá cho 1 `sales_invoice_id` cụ thể + 1 mức `thue_suat`
— hỗ trợ **1 chứng từ điều chỉnh nhiều hóa đơn khác nhau** trong cùng 1 chứng từ, đúng yêu cầu "nếu
liên quan nhiều hóa đơn phải có bảng phân bổ đến từng hóa đơn/thuế suất"). Posting rule
`SALES_DISCOUNT_POST` (Nợ 511,3331 / Có 131,111,112).

### 2.2 "Giá trị còn có thể giảm" — tính động, không sửa hóa đơn gốc

Vì `sales_invoices` (header-only, từ `SALES-INV-T01`) tuyệt đối không được sửa trực tiếp, giá trị còn
có thể giảm được tính ĐỘNG mỗi lần kiểm tra:

```
còn lại (chưa thuế) = hóa_đơn.tien_hang - SUM(sales_discount_lines.tien_giam_chua_thue
                                              của các sales_discounts đã POSTED liên kết tới hóa đơn đó)
còn lại (thuế)       = hóa_đơn.tien_thue - SUM(...tien_giam_thue... tương tự)
```

Không thêm cột lũy kế vào `sales_invoices` — hóa đơn gốc không bị đụng tới dù chỉ 1 cột mới. Chứng từ
`REVERSED` không còn tính vào tổng đã giảm (đã xác nhận qua test — hủy ghi sổ trả lại đúng "giá trị còn
có thể giảm" như trước khi giảm).

### 2.3 Thuế suất gốc lưu theo dòng

`sales_discount_lines.thue_suat` do kế toán xác nhận/nhập khi lập chứng từ — `sales_invoices` không có
cột thuế suất cứng (chỉ có `tien_hang`/`tien_thue` dạng số tiền tổng), nên hệ thống không tự suy đoán
ngược ra tỷ lệ. Điều này cho phép đúng yêu cầu: "chiết khấu của hàng đã bán ở thời điểm thuế suất 8%
dùng thuế suất tại thời điểm bán hàng, không phải thuế suất hiện hành."

### 2.4 Vòng đời

`DRAFT → CONFIRMED` (tự động hạch toán ngay nếu hợp lệ, cùng mẫu `SALES-INV-T01`/`PUR-INV-MIN-T01`) `→
POSTED` (mã ct `GGHB1`) `→ REVERSED` (TERMINAL — không quay lại `CONFIRMED`; "không sửa bút toán ban
đầu" áp dụng cho cả chính bút toán điều chỉnh — sửa sau ghi sổ phải lập chứng từ giảm giá mới). `+
CANCELLED` (chỉ từ `DRAFT`/`CONFIRMED`).

### 2.5 Backend + UI

`salesDiscountService.js`/`Controller` — cùng mẫu `salesInvoiceService.js` (header+dòng tạo cùng lúc,
`confirmDiscount()` tự động hạch toán, `postDiscount()`/`unpostDiscount()` qua `PostingEngine`). Thêm
`SALES_DISCOUNT` vào Exception Center (đúng mẫu đã thiết lập cho mọi tính năng tự động hạch toán). UI:
thêm menu mới "Giảm giá hàng bán sau ghi sổ" (`ar-discount`, nhóm "Công nợ phải thu — AR", cạnh
`ar-invoice` — không có placeholder sẵn khớp nghĩa, `ar-adjust` "Điều chỉnh công nợ" quá chung chung
nên không tái dùng); modal tạo có tìm-và-thêm hóa đơn đã hạch toán (tái dùng nguyên `GET
/sales-invoices?search=&status=posted` có sẵn, không cần API mới), hiển thị "giá trị còn có thể giảm"
trước khi kế toán nhập số tiền.

## 3. Bằng chứng kiểm thử

### 3.1 `testSalesDiscount.js` — 24 kịch bản, PASS 100% (ngay lần chạy đầu tiên)

| Nhóm | Kịch bản | Kết quả |
| --- | --- | --- |
| Validate | Thiếu header, thiếu TK thuế khi có giảm thuế | PASS |
| Chặn hóa đơn chưa ghi sổ | Giảm giá hóa đơn `draft` bị chặn, thông báo rõ "sửa trực tiếp"; `invoice-remaining` trả `eligible=false` | PASS |
| Ghi sổ/đối chiếu | Tự động hạch toán khi xác nhận; `ct00` cân đối đúng Nợ 511+3331/Có 131; **bút toán hóa đơn GỐC không đổi** (trước/sau khi tạo VÀ sau khi hủy ghi sổ chứng từ giảm giá) | PASS |
| Vòng đời | Chặn ghi sổ trùng/hủy khi chưa unpost; hủy ghi sổ → `REVERSED` terminal (chặn post/confirm/unpost/cancel lại) | PASS |
| Giới hạn lũy kế | Giảm 3 lần liên tiếp cho cùng 1 hóa đơn (1 lần bị reversed nên không tính, 2 lần thật cộng đúng hết 10.000.000), giảm vượt phần còn lại bị chặn với thông báo rõ số tiền còn lại, `REVERSED` không tính vào lũy kế | PASS |
| Thuế suất gốc | Dòng ghi 8% (không phải 10% mặc định) được lưu và hạch toán đúng | PASS |
| Nhiều hóa đơn/1 chứng từ | 1 chứng từ có 2 dòng cho 2 hóa đơn khác nhau, tổng + sổ cái đúng | PASS |
| Ngoại lệ | TK Nợ sai → `confirmed` + `postError`, xuất hiện Exception Center (`SALES_DISCOUNT`) + needs-posting list | PASS |
| Kỳ khóa | Khóa/mở kỳ 2026-10 tạm thời — chặn khi khóa, thành công sau khi mở lại | PASS |
| Phân trang | 7 chứng từ, ghép nhiều trang nhỏ = đúng 1 lần tải lớn | PASS |
| Permission | 403 cho user không có `sales_discount.manage` | PASS |

### 3.2 `npm test` — 35 bộ, không hồi quy

Chuỗi `&&` đầy đủ gặp lỗi libuv đã biết trước đây (`UV_HANDLE_CLOSING`, Node/Windows, không liên quan
code — xem `docs/project-audit/acceptance/PUR-INV-MIN-T01.md`/`CHECKPOINT.md` các lần trước) ngay sau
`PAY-REPORT-T01`. Xác nhận: (1) script kế tiếp (`testPayrollPayment.js`) chạy riêng PASS 19/19; (2)
toàn bộ phần còn lại của chuỗi (`testG106SearchableDropdown.js` → `testSalesDiscount.js`, 9 file) chạy
nối tiếp bằng `&&` riêng — PASS 100%, EXIT_CODE=0. Kết hợp cả 2 nửa: toàn bộ 35 file đều PASS.

> [!NOTE]
> Đính chính DOC-TEST-COUNT-AUDIT-T01 (2026-07-09): số gốc ghi nhầm "40 bộ", số thật = 35.

### 3.3 Kiểm chứng UI thật (Playwright)

Đăng nhập → mở nhóm "Công nợ phải thu — AR" → "Giảm giá hàng bán sau ghi sổ" → tiêu đề đúng, nút "Tạo
chứng từ giảm giá" hiện → mở modal → gõ "131212" vào TK Có trả về đúng 1 gợi ý, chọn thành công → tìm
hóa đơn đã hạch toán (để trống) trả về 6 kết quả → thêm 1 dòng, hiển thị đúng "giá trị còn có thể giảm"
(DT còn: 3.000.000 · Thuế còn: 300.000) → xóa dòng thành công. Không có lỗi console.

## 4. File đã thay đổi

**Migration:** `scripts/migrations/024_sales_discount_{up,down}.sql`

**Backend:** `src/services/salesDiscountService.js`, `src/controllers/salesDiscountController.js`,
`src/services/exceptionCenterService.js` (thêm nguồn `SALES_DISCOUNT`), `server.js` (routes
`/api/v1/sales-discounts*`)

**Frontend:** `public/app.js` (UI danh sách/modal), `public/navigationConfig.js` (menu mới `ar-discount`)

**Test:** `src/config/testSalesDiscount.js` (mới, 24 kịch bản), `src/config/testNavigationRegistry.js`
(thêm `ar-discount`), `package.json`

**Tài liệu:** `docs/database/MIGRATION-REGISTRY.md`, `docs/project-audit/ACTIVE-BACKLOG.md`,
`docs/PROJECT_STATUS.md`, `docs/project-audit/CHECKPOINT.md`, `docs/project-audit/11-blueprint-granular-status.md`,
`docs/project-audit/acceptance/SALE-DISC-T01.md` (tài liệu này)

## 5. Kết luận

`SALE-DISC-T01` hoàn thành đầy đủ phạm vi quyết định mục 4 — không phát sinh vấn đề kỹ thuật cần trình
bày thêm (khác với 2 ticket trước). Đây là ticket cuối cùng trong 4 mục đã duyệt còn lại thứ tự cao
(`PUR-INV-MIN-T01` → `PUR-ALLOC-T01` → `SALE-DISC-T01`); `SALE-QUOTE-T01` (Báo giá bán hàng, không hạch
toán, ưu tiên P3) là ticket cuối cùng còn lại trong hàng đợi.
