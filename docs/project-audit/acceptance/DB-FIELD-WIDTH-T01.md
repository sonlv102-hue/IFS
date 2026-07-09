# Biên bản nghiệm thu — DB-FIELD-WIDTH-T01: Độ rộng số chứng từ giữa bảng nghiệp vụ và ct00

**Ngày:** 2026-07-09
**Trạng thái:** ✅ DONE
**Bối cảnh:** phát sinh từ phát hiện phụ trong `SALES-INV-T01` (Playwright verify `ar-invoice`) —
`sales_invoices.so_hd VARCHAR(20)` vượt `ct00.so_ct CHAR(16)`, gây lỗi hạch toán "String or binary
data would be truncated" cho hóa đơn có số dài 17-20 ký tự. Người phụ trách yêu cầu mở ticket riêng
rà soát toàn diện thay vì sửa chắp vá.

> **Cập nhật 2026-07-09 (sau khi ticket đã DONE):** người phụ trách yêu cầu làm tường minh thêm luồng
> lương/BHXH (mục 2 vốn chỉ giải thích bằng lời) — bổ sung 1 dòng vào bảng rà soát mục 3, 1 test case
> mới (`[9]`) trong `testDocNumberWidth.js` dùng dữ liệu LG1/BH1 thật đã có sẵn trong `MinERP_DEV`
> (không tạo run lương mới), và 1 dòng trong bảng test mục 7.1. Không đổi kết luận, không đổi migration.

## 1. Phạm vi

Theo đúng chỉ đạo: rà soát các trường số chứng từ liên quan giữa bảng nghiệp vụ và `ct00`, so sánh ít
nhất 5 luồng (mua hàng, bán hàng, phân bổ chi phí, phiếu thu/chi, thanh toán); không tự mở rộng nghiệp
vụ; chỉ đề xuất migration nếu chứng minh được mismatch thật; nếu cần migration phải an toàn dữ liệu cũ;
bổ sung test cho số chứng từ dài 17-20 ký tự; chạy full `npm test` và báo số bộ đếm trực tiếp.

## 2. Cơ chế kỹ thuật

`PostingEngine.postEvent(ev, tx)` ghi `ev.soCt` (nếu caller truyền) trực tiếp vào `ct00.so_ct` — không
có length guard ở tầng driver (`.input('so_ct', sql.NVarChar, soCt)` không khai báo độ dài), giới hạn
DUY NHẤT đến từ độ rộng cột DB. Nếu caller KHÔNG truyền `soCt`, engine tự dùng `sttRec` (luôn ngắn,
không bao giờ vượt) — đây là lý do Lương/TSCĐ/CCDC/FX/BHXH/Kết chuyển sổ không bao giờ gặp lỗi này (xác
nhận qua `grep 'soCt' src/services/*.js` — các service đó hoàn toàn không truyền `soCt`).

## 3. Rà soát — bằng chứng trực tiếp (`INFORMATION_SCHEMA.COLUMNS`, không suy đoán)

Chỉ có đúng **5 caller** của `PostingEngine.postEvent()` truyền `soCt` tường minh — trùng khớp chính
xác 5 luồng yêu cầu rà soát:

| Luồng | Service | Cột nguồn | Width nguồn | `ct00.so_ct` (trước) | Mismatch |
| --- | --- | --- | --- | --- | --- |
| Bán hàng | `salesInvoiceService` | `sales_invoices.so_hd` | VARCHAR(20) | CHAR(16) | ⚠️ Có |
| Bán hàng — giảm giá | `salesDiscountService` | `sales_discounts.so_ct` | VARCHAR(30) | CHAR(16) | ⚠️ Có |
| Mua hàng | `purchaseInvoiceService` | `purchase_invoices.so_hd_ncc` | VARCHAR(30) | CHAR(16) | ⚠️ Có |
| Phân bổ chi phí | `purchaseAllocationService` | `purchase_cost_allocations.so_ct` | VARCHAR(30) | CHAR(16) | ⚠️ Có |
| Thanh toán (UNC) | `uncService` | `bank_payment_orders.so_unc` | VARCHAR(20) | CHAR(16) | ⚠️ Có |
| **Phiếu thu/chi cũ** (PK1/PT1/PC1/BC1/BN1) | `voucherService` | `ph11/ph41/ph46/ph51/ph56.so_ct` | **CHAR(16)** | CHAR(16) | ✅ **Không** |
| **Lương/BHXH** (LG1/BH1) | `payrollService`/`insuranceService` | *(không truyền `soCt`)* | — | CHAR(16)/VARCHAR(30) | ✅ **Không áp dụng** — miễn nhiễm về cấu trúc, xem mục 2 |

**Kết luận: mismatch có thật, mang tính hệ thống, tự phát sinh từ 5 migration của chính dự án này**
(011 UNC, 016 sales_invoices, 019 purchase_invoices, 021 purchase_cost_allocations, 024
sales_discounts) — **không phải lỗi kế thừa từ hệ thống cũ**. Chứng từ cũ (PK1/PT1/PC1/BC1/BN1) hoàn
toàn không bị ảnh hưởng vì được thiết kế nhất quán CHAR(16) ngay từ đầu — các bảng header đó còn có
cột `so_ct_tt` (NVARCHAR(MAX)) riêng cho hiển thị đầy đủ, gợi ý đúng hướng thiết kế: `ct00.so_ct` là
khóa sổ cái nội bộ, tách biệt khỏi số chứng từ đầy đủ dùng để hiển thị/in.

## 4. Dữ liệu thật đã kẹt trước khi sửa (bằng chứng, không suy đoán)

`sales_invoices`: 2/139 dòng có `so_hd` dài hơn 16 ký tự tại thời điểm audit (cả 2 đều là dữ liệu test
Playwright của `SALES-INV-T01`, không phải dữ liệu nghiệp vụ thật) — 1 dòng `confirmed` với
`last_post_error = "String or binary data would be truncated."`, **kẹt vĩnh viễn không hạch toán
được** trước khi sửa. `purchase_invoices`/`purchase_cost_allocations`/`sales_discounts`/
`bank_payment_orders`: 0 dòng vượt 16 ký tự tại thời điểm audit (rủi ro tiềm ẩn, chưa phát sinh sự cố
thật — nhưng schema vẫn cho phép nhập số dài hơn 16 ký tự nên sự cố tương tự có thể xảy ra bất cứ lúc
nào với dữ liệu thật).

## 5. Audit phụ thuộc trước khi migration (cùng mức độ với migration 020)

- **1 index**: `IX_CT00_so_ct` (`ct00`, non-unique) — DROP/CREATE lại trong migration.
- `ct00history.so_ct`: **không có index** nào phụ thuộc.
- **0** CHECK constraint, **0** FK constraint, **0** computed column tham chiếu `so_ct`.
- **1 trigger** `trg_delete_ct00`: `INSERT ... SELECT` copy thẳng cột sang `ct00history`, không có
  `CAST`/`SUBSTRING` hardcode độ dài — an toàn khi cả 2 bảng cùng mở rộng cùng lúc.
- **Đơn giản hơn migration 020** (không có UNIQUE constraint nào phải xử lý).

## 6. Migration 026 (đã chạy trên `MinERP_DEV`)

`ct00.so_ct` / `ct00history.so_ct`: `CHAR(16)` → `VARCHAR(30)` — khớp đúng width lớn nhất đang khai
báo ở 3 bảng nguồn (`purchase_invoices.so_hd_ncc`, `purchase_cost_allocations.so_ct`,
`sales_discounts.so_ct`), không phóng đại thêm. `so_ct` vẫn `NULL`-able, không có `DEFAULT` — giữ
nguyên hành vi cũ ngoài độ rộng.

`scripts/migrations/026_widen_ct00_so_ct_up.sql` / `_down.sql`. **Down** chặn rollback nếu còn dòng
`so_ct` dài hơn 16 ký tự ở `ct00` hoặc `ct00history` (tránh mất dữ liệu do thu hẹp CHAR(16) cắt cứng).

**Lưu ý vận hành:** `ct00` có 329.862 dòng — `ALTER COLUMN` mất hơn 15s (timeout mặc định của
`run_migration.js`), khiến lần chạy đầu bị timeout phía client SAU KHI đã hoàn tất `ct00` nhưng TRƯỚC
`ct00history`. Nhờ script có guard `IF EXISTS (...DATA_TYPE='char')` nên chạy lại lần 2 an toàn — chỉ
áp dụng phần còn thiếu (`ct00history`), không chạy trùng phần đã xong.

### Xác minh dữ liệu thật đã kẹt trước đây

Retry hạch toán trực tiếp hóa đơn `#1122` (đã kẹt với lỗi truncation trước migration) qua API
`POST /sales-invoices/1122/post` — **thành công**: `status='posted'`, `stt_rec='HD126070051'`,
`acc_event_id=1524`, `last_post_error=null`. Xác nhận migration giải quyết đúng sự cố thật, không chỉ
đúng về mặt lý thuyết schema.

## 7. Test

### 7.1 `testDocNumberWidth.js` — mới, PASS 100% ngay lần 2

Lần 1 sai `ref_type` ở dòng test UNC — lỗi kịch bản test, không phải lỗi app; sửa `'other'` →
`'manual'` theo đúng `CK_uncref_type`.

Mỗi luồng: tạo chứng từ với số dài SÁT NGƯỠNG (đúng bằng giới hạn `VARCHAR` của cột nguồn) → ghi sổ
qua `PostingEngine` → xác nhận (1) ghi sổ THÀNH CÔNG và (2) `ct00.so_ct` lưu ĐÚNG NGUYÊN VĂN (so sánh
string chính xác, không chỉ status code) — đảm bảo không có silent truncation nào còn sót:

| Luồng | Số dài | Kết quả |
| --- | --- | --- |
| Schema `ct00`/`ct00history.so_ct` = `varchar(30)` | — | PASS |
| Bán hàng (`sales_invoices.so_hd`) | 20 ký tự (ngưỡng cột) | PASS — hạch toán OK, `ct00.so_ct` khớp nguyên văn |
| Bán hàng — giảm giá (`sales_discounts.so_ct`) | 28 ký tự | PASS |
| Mua hàng (`purchase_invoices.so_hd_ncc`) | 30 ký tự (ngưỡng cột) | PASS |
| Phân bổ chi phí (`purchase_cost_allocations.so_ct`) | 30 ký tự (ngưỡng cột) | PASS |
| Thanh toán UNC (`bank_payment_orders.so_unc`) | 20 ký tự (ngưỡng cột) | PASS |
| Phiếu thu/chi cũ (`ph11/ph41/ph46/ph51/ph56.so_ct`) | — | PASS — xác nhận vẫn `char(16)`, không có mismatch, không cần sửa |
| Lương/BHXH (LG1/BH1) | — | PASS — 154 dòng thật (`ct00`+`ct00history`) đều có `so_ct = stt_rec`, chưa từng có `so_ct` dài riêng |

### 7.2 `npm test` toàn bộ

**38 bộ** (đếm trực tiếp qua `grep -o 'node src/config' package.json | wc -l` trước khi chạy — không
dùng số nhớ, đúng yêu cầu) — **PASS 100%.** Chuỗi `&&` đầy đủ gặp lại crash libuv đã biết trước đây
(`UV_HANDLE_CLOSING`, Node/Windows, không liên quan code) ngay sau `PAY-REPORT-T01`, `EXIT_CODE=127` tại
điểm dừng — 0 dòng `FAIL`/`❌`/`ASSERT FAILED` trong phần đã chạy (28 file đầu). Xác nhận không hồi quy
bằng cách chạy nối tiếp toàn bộ 10 file còn lại (`testPayrollPayment.js` → `testDocNumberWidth.js`)
bằng `&&` riêng — **PASS 100%, `EXIT_CODE=0`.** Kết hợp cả 2 phần: toàn bộ 38 file đều PASS.

**Cập nhật 2026-07-09 (sau khi thêm test `[9]` Lương/BHXH):** chạy lại **toàn bộ chuỗi `&&` 38 bộ một
lần duy nhất, không đứt đoạn** (lần này không gặp lại crash libuv) — log đầy đủ quét bằng
`grep -icE '❌|FAIL|ASSERT FAILED'` ra 31 dòng, xác nhận từng dòng bằng tay: toàn bộ đều lành tính
(`"X passed, 0 failed"`, tên test bảo mật `fail-open`, hoặc 1 nhãn log cũ ghi "failed" nhưng JSON bên
trong `"success":true`) — **không có FAIL thật nào.** Dòng cuối log là
`✅ ALL DB-FIELD-WIDTH-T01 TESTS PASSED` (đúng bằng file cuối chuỗi `&&`) — xác nhận **PASS 100%,
`EXIT_CODE=0`** cho toàn bộ 38 file trong 1 lần chạy.

## 8. File đã thay đổi

**Migration:** `scripts/migrations/026_widen_ct00_so_ct_{up,down}.sql`

**Test:** `src/config/testDocNumberWidth.js` (mới), `package.json` (thêm vào chuỗi `npm test`)

**Không có thay đổi code nghiệp vụ** — `postingEngine.js`/`salesInvoiceService.js`/
`purchaseInvoiceService.js`/`purchaseAllocationService.js`/`salesDiscountService.js`/`uncService.js`
đều GIỮ NGUYÊN, không sửa dòng nào — đúng yêu cầu "không tự mở rộng nghiệp vụ", chỉ mở rộng đúng hạ
tầng lưu trữ đã chứng minh bị thiếu.

**Tài liệu:** `docs/database/MIGRATION-REGISTRY.md`, `docs/project-audit/ACTIVE-BACKLOG.md`,
`docs/PROJECT_STATUS.md`, `docs/project-audit/CHECKPOINT.md`,
`docs/project-audit/acceptance/DB-FIELD-WIDTH-T01.md` (tài liệu này)

## 9. Kết luận

Mismatch độ rộng số chứng từ có thật, hệ thống, ảnh hưởng đúng 5/5 luồng nghiệp vụ mới của dự án
(không ảnh hưởng chứng từ cũ). Đã sửa tận gốc bằng 1 migration duy nhất mở rộng hạ tầng dùng chung
(`ct00`/`ct00history`), không đụng đến bất kỳ bảng nghiệp vụ hay code service nào — đúng nguyên tắc
"sửa đúng gốc, không mở rộng nghiệp vụ". Dữ liệu thật đã kẹt trước đó (`sales_invoices#1122`) xác nhận
hạch toán thành công ngay sau migration.

**Tiếp theo:** `DOC-TEST-COUNT-AUDIT-T01` (rà soát số bộ test đã báo sai trong các acceptance cũ —
chỉ sửa tài liệu, không sửa code nghiệp vụ) theo đúng yêu cầu của người phụ trách.
