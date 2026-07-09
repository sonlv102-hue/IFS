# Biên bản nghiệm thu — PUR-INV-MIN-T01: Hóa đơn mua hàng (phạm vi tối thiểu)

**Ngày:** 2026-07-08
**Trạng thái:** ✅ DONE
**Quyết định nghiệp vụ tham chiếu:** [2026-07-08_sales-purchase-scope-decision.md](file:///f:/MiniERP/docs/decisions/2026-07-08_sales-purchase-scope-decision.md) mục 2

---

## 1. Tóm tắt

Triển khai chức năng kế toán đầu tiên trong hàng đợi 4 ticket được duyệt sau quyết định nghiệp vụ
2026-07-08 (thứ tự: PUR-INV-MIN-T01 → PUR-ALLOC-T01 → SALE-DISC-T01 → SALE-QUOTE-T01). Hóa đơn mua hàng
có dòng chi tiết (`STOCK`/`EXPENSE_SERVICE`), tự động sinh phiếu nhập tối thiểu + cộng tồn kho cơ bản cho
dòng `STOCK`, ghi sổ qua Posting Engine, mã chứng từ `HDM1`.

## 2. Hiện trạng trước khi làm

- Không có bảng nào lưu hóa đơn mua hàng, phiếu nhập kho, hay tồn kho trong toàn bộ hệ thống (xác nhận
  qua `SALES-PURCHASE-CLARIFICATION.md` mục 2 trước đó: `ph71`/`ct71` = 0 dòng).
- `dmkho` (danh mục kho) đã tồn tại sẵn trong DB gốc — 1 dòng dữ liệu thật: `K01` — "Kho công ty".
- `dmkh` (đối tác) không phân loại khách hàng/nhà cung cấp bằng cờ riêng — xác nhận `GROUP BY cc_yn,
  kh_yn` trên toàn bảng chỉ có giá trị `0`/`NULL`, không có dòng nào `=1`. Vì vậy dùng chung `dmkh` làm
  danh mục nhà cung cấp (không lọc theo `cc_yn`), cùng cách `sales_invoices` đã làm với `kh_yn`.

## 3. Thiết kế đã triển khai

### 3.1 Migration 019 — bảng nghiệp vụ

5 bảng mới: `purchase_invoices` (header), `purchase_invoice_lines` (dòng `STOCK`/`EXPENSE_SERVICE`),
`goods_receipts`/`goods_receipt_lines` (phiếu nhập tối thiểu, sinh tự động), `inventory_balances` (tồn
kho cơ bản). Posting rule `PURCHASE_INV_POST` (Nợ `152,153,156,211,241,627,641,642,622,133` / Có `331`).
Permission `purchase_invoice.view`/`purchase_invoice.manage`.

**Quyết định thiết kế qua `AskUserQuestion`** (không có trong văn bản quyết định gốc): phiếu nhập tối
thiểu có theo dõi tồn kho cơ bản (tăng số lượng khi nhập) hay chỉ là bản ghi liên kết thuần túy? Người
phụ trách dự án chọn **có theo dõi tồn kho cơ bản** — `inventory_balances` chỉ cộng dồn số lượng
(`so_luong_ton`), KHÔNG có giá vốn bình quân/FIFO/AVCO, KHÔNG có logic xuất kho (ticket Xuất kho tương
lai thuộc Blueprint Kho, hiện `BLOCKED`, sẽ là nơi đầu tiên trừ `so_luong_ton`).

**Suy luận kỹ thuật thêm** (không có trong văn bản quyết định, nhưng cần thiết): mỗi dòng hóa đơn có
`tk_thue` riêng (TK thuế GTGT đầu vào 133x) — thuế phải có TK riêng, không gộp vào TK hàng/công nợ, cùng
mẫu `tk_co_thue` của `sales_invoices`.

Vòng đời: `DRAFT → CONFIRMED → POSTED → REVERSED` (+ `CANCELLED`, chỉ từ `DRAFT`/`CONFIRMED`).
**`REVERSED` là trạng thái TERMINAL** — khác `sales_invoices` (vốn `POSTED→CONFIRMED` khi unpost, cho
phép ghi sổ lại): theo đúng quyết định "mọi sửa đổi sau ghi sổ phải đảo bút toán + lập chứng từ mới",
hủy ghi sổ đưa hóa đơn về `REVERSED` vĩnh viễn, không cho ghi sổ/xác nhận/hủy ghi sổ/hủy lại.

### 3.2 Phát hiện quan trọng: xung đột `ma_ct` 3 ký tự (Migration 020)

Khi chạy test đầu tiên, `POST /purchase-invoices/:id/post` báo lỗi SQL Server: *"String or binary data
would be truncated."* Điều tra bằng chứng (không đoán):

```
ct00.ma_ct           char(3)      -- toàn bộ mã hiện có đều đúng 3 ký tự:
acc_events.ma_ct     varchar(3)  --   PK1 PT1 PC1 BC1 BN1 HD1 BH1 CL1 KH1 LG1 PB1 TL1 UN1
ct00.stt_rec         char(11)     -- = 3 (ma_ct) + 2 (năm) + 2 (tháng) + 4 (số thứ tự)
acc_events.stt_rec   varchar(11)
```

`HDM1` (4 ký tự, theo đúng quyết định nghiệp vụ) vượt giới hạn cứng này — không ghi được vào `ct00`. Đây
là giới hạn kỹ thuật có sẵn từ trước (không phải lỗi tôi tạo ra), không ai biết khi lập quyết định nghiệp
vụ vì `GGHB1`/`PBCTMH1` (5/7 ký tự, dùng cho 2 ticket sau) cũng sẽ gặp đúng vấn đề này.

**Đã audit trước khi đề xuất** (CLAUDE.md §3 — không tự ý ALTER khi chưa có bằng chứng đầy đủ):
- Không có FK nào tham chiếu `ct00.ma_ct`/`stt_rec` hoặc `acc_events.ma_ct`/`stt_rec`. Toàn bộ FK trỏ
  tới `acc_events` đều tham chiếu `acc_events.id` (PK).
- Không có CHECK constraint, computed column, DEFAULT constraint nào trên 2 cột này ở cả 3 bảng.
- `acc_events` do dự án tự tạo (migration 004b) — không phải bảng legacy, không có SP cũ nào phụ thuộc.
- `ct00`/`ct00history` là bảng legacy nhưng đã xác nhận không có phụ thuộc chặn; trigger `trg_delete_ct00`
  copy nguyên văn `ma_ct`/`stt_rec` từ `ct00` sang `ct00history` — bắt buộc mở rộng cả 2 bảng cùng lúc.

**Đã trình 2 phương án cho người phụ trách dự án** (rút ngắn mã còn 3 ký tự — rủi ro thấp, lệch chữ so
với quyết định gốc — vs mở rộng cột — rủi ro cao hơn trên bảng lõi nhất hệ thống, giữ đúng chữ quyết
định). **Đã chọn: mở rộng cột.**

Migration 020: `ct00`/`ct00history`.`ma_ct` CHAR(3)→VARCHAR(10), `.stt_rec` CHAR(11)→VARCHAR(20);
`acc_events` cùng độ rộng (giữ `NOT NULL`). Phải `DROP INDEX`/`CREATE INDEX` lại `IX_CT00_ma_ct`/
`IX_CT00_stt_rec` và DROP/ADD lại UNIQUE constraint trên `acc_events.stt_rec` (đặt tên rõ ràng
`UQ_acc_events_stt_rec` thay tên hệ thống tự sinh) — `ALTER COLUMN` không tự rebuild index kèm theo,
SQL Server báo lỗi "one or more objects access this column" nếu không drop trước. Gặp thêm 1 lỗi
`QUOTED_IDENTIFIER` khi tạo lại UNIQUE constraint bằng dynamic SQL — đã thêm `SET QUOTED_IDENTIFIER ON`/
`SET ANSI_NULLS ON` đầu file.

**Bug tiềm ẩn phát hiện + sửa cùng lúc**: `postingEngine.js:nextSttRec()` cắt chuỗi đọc số thứ tự bằng
`slice(7)` hardcode (giả định `ma_ct` luôn 3 ký tự: 3+2+2=7). Với `ma_ct` dài hơn, cắt sai vị trí sẽ đọc
sai số thứ tự — bug chưa từng lộ ra vì trước đây không có mã nào khác 3 ký tự. Sửa thành
`slice(prefix.length)` — tương thích ngược 100% với mọi mã 3 ký tự hiện có (không đổi hành vi).

### 3.3 Backend

`purchaseInvoiceService.js`/`purchaseInvoiceController.js` — cùng mẫu `salesInvoiceService.js`
(`assertValidPayload`, CRUD, `confirmInvoice` tự động hạch toán ngay nếu hợp lệ, `validateForPosting`,
`postInvoice`, `unpostInvoice`), mở rộng thêm: xử lý N dòng chi tiết (tính lại `tien_hang`/`tien_thue`/
`tong_tien` server-side từ tổng các dòng, không tin số liệu client gửi lên), sinh `goods_receipts`/
`goods_receipt_lines` + cộng `inventory_balances` cho dòng `STOCK` trong CÙNG transaction với bút toán
Posting Engine (tất cả hoặc không gì cả).

**Bổ sung phát hiện khi viết test**: `PURCHASE_INVOICE` chưa có trong Exception Center
(`exceptionCenterService.js`) — hóa đơn bán hàng lỗi tự động hạch toán đã hiện ở đây từ trước, hóa đơn
mua hàng thì chưa, sẽ vô hình với kế toán nếu không thêm. Đã thêm `purchaseInvoiceExceptions()` cùng mẫu
`salesInvoiceExceptions()`.

### 3.4 UI

Kích hoạt menu có sẵn "Hóa đơn mua hàng cần hạch toán" (`ap-invoice`, trước đây chỉ là placeholder
`reports.view`, nay đổi permission `purchase_invoice.view` và có view loader thật). Danh sách + bộ lọc +
phân trang (cùng mẫu `sales_invoices`); modal tạo/sửa có bảng dòng động (thêm/xóa dòng, chọn loại
STOCK/EXPENSE_SERVICE, tính thành tiền trực tiếp theo SL×đơn giá, 3 dropdown tìm kiếm TK Nợ/Thuế/Có mỗi
dòng); dropdown tìm NCC (header) và Kho (header, chỉ bắt buộc nếu có dòng STOCK) — dùng
`createAsyncSearchSelect()` đã sửa lỗi ở G1-06-T02, không preload danh mục.

## 4. Bằng chứng kiểm thử

### 4.1 `testPurchaseInvoice.js` — 31 kịch bản, PASS 100%

Theo đúng 17 nguyên tắc kỹ thuật bắt buộc (quyết định mục 7):

| # | Kịch bản | Kết quả |
| --- | --- | --- |
| 2–7 | Validate header/dòng thiếu (số HĐ, NCC không tồn tại, STOCK thiếu mã hàng, STOCK thiếu kho, kho không tồn tại, thuế thiếu TK thuế) | PASS — đều 400 |
| 8–11 | Tạo nháp, chặn trùng (NCC, số HĐ), chặn ghi sổ sớm, tổng tiền tính đúng server-side | PASS |
| 12 | Tự động hạch toán khi xác nhận (auto-post) | PASS |
| 13 | Đối chiếu sổ chi tiết (`ct00`) ↔ từng TK — cân đối Nợ/Có, khớp đúng số tiền từng TK (kể cả 2 dòng cùng gộp vào 1 TK thuế) | PASS |
| 14–15 | Phiếu nhập sinh đúng 1 lần (chỉ dòng STOCK); tồn kho cộng đúng +100 | PASS |
| 16–20 | Chặn sửa/xác nhận/ghi sổ trùng sau `POSTED`; không tăng tồn kho khi re-post bị chặn; không hiện trong needs-posting; chặn hủy khi chưa unpost | PASS |
| 21–25 | Hủy ghi sổ → `REVERSED`; tồn kho trừ lại đúng về baseline; `ct00` rỗng; phiếu nhập CÒN NGUYÊN; `REVERSED` là terminal (chặn post/confirm/unpost/cancel lại) | PASS |
| 26 | Hóa đơn thuần `EXPENSE_SERVICE` — không sinh phiếu nhập | PASS |
| 27–28 | Ngoại lệ TK sai → dừng ở `confirmed` + `postError`, không cộng tồn kho (rollback toàn bộ); xuất hiện đúng ở Exception Center | PASS |
| 29 | Kỳ khóa chặn tự động hạch toán (khóa/mở kỳ 2026-12 tạm thời, không đụng kỳ khác đang dùng) | PASS |
| 30 | Phân trang: 7 hóa đơn, ghép nhiều trang nhỏ (limit=3) = đúng 1 lần tải lớn, không trùng/thiếu | PASS |
| 31 | Permission 403 cho user không có `purchase_invoice.manage` | PASS |

### 4.2 `npm test` — 33 bộ, không hồi quy

Chạy toàn bộ sau khi sửa `postingEngine.js`/`exceptionCenterService.js` (dùng chung bởi TSCĐ, CCDC, Lương,
BHXH, UNC, Sales Invoice) — **0 FAIL** trên toàn bộ 33 file test (32 file cũ + `testPurchaseInvoice.js`).

> [!NOTE]
> Đính chính DOC-TEST-COUNT-AUDIT-T01 (2026-07-09): số gốc ghi nhầm "38 bộ (37 cũ + mới)", số thật
> (đối chiếu bằng git + cộng dồn ticket-theo-ticket từ baseline git-verified) = 33 (32 cũ + mới).
`testNavigationRegistry.js` yêu cầu cập nhật tay danh sách `KNOWN_VIEWS` (đã thêm `ap-invoice`).

### 4.3 Kiểm chứng UI thật (Playwright)

Đăng nhập → mở menu "Công nợ phải trả — AP" → "Hóa đơn mua hàng cần hạch toán" → tiêu đề trang đúng, nút
"Tạo hóa đơn" hiện → mở modal → 1 dòng mặc định, thêm dòng thành công → gõ "ASUP" vào ô NCC trả về 20 gợi
ý, chọn đúng set giá trị ẩn `ASUP000` → gõ "K01" vào ô Kho trả về 1 gợi ý (đúng dữ liệu thật `dmkho`) →
nhập SL=10, đơn giá=1000 vào dòng STOCK, "Thành tiền" tự tính hiển thị đúng 10.000 → xóa dòng thành công
(2→1). Không có lỗi console ngoài 1 dòng `net::ERR_CONNECTION_CLOSED` không liên quan (không lặp lại,
không ảnh hưởng bất kỳ assertion nào).

## 5. File đã thay đổi

**Migration:**
- `scripts/migrations/019_purchase_invoice_up.sql` / `_down.sql` (mới)
- `scripts/migrations/020_widen_ma_ct_up.sql` / `_down.sql` (mới)

**Backend:**
- `src/services/purchaseInvoiceService.js` (mới)
- `src/controllers/purchaseInvoiceController.js` (mới)
- `src/services/postingEngine.js` (sửa bug `nextSttRec`)
- `src/services/exceptionCenterService.js` (thêm nguồn `PURCHASE_INVOICE`)
- `server.js` (wire routes `/api/v1/purchase-invoices*`, `/api/v1/warehouses`)

**Frontend:**
- `public/app.js` (UI danh sách/modal hóa đơn mua hàng, dispatch `ap-invoice`)
- `public/navigationConfig.js` (permission `ap-invoice` → `purchase_invoice.view`, `FEATURE_REGISTRY`)

**Test:**
- `src/config/testPurchaseInvoice.js` (mới, 31 kịch bản)
- `src/config/testNavigationRegistry.js` (thêm `ap-invoice` vào `KNOWN_VIEWS`)
- `package.json` (thêm vào chain `test`)

**Tài liệu:**
- `docs/database/MIGRATION-REGISTRY.md` (đăng ký migration 019, 020)
- `docs/project-audit/ACTIVE-BACKLOG.md` (đóng ticket PUR-INV-MIN-T01)
- `docs/project-audit/acceptance/PUR-INV-MIN-T01.md` (tài liệu này)

## 6. Kết luận

PUR-INV-MIN-T01 hoàn thành đầy đủ theo phạm vi quyết định nghiệp vụ 2026-07-08 mục 2. Phát sinh 1 thay
đổi kỹ thuật ngoài phạm vi ban đầu (mở rộng `ma_ct`/`stt_rec`, migration 020) — đã trình bày hiện trạng,
2 phương án, chờ và nhận được quyết định của người phụ trách dự án trước khi thực hiện, đúng quy trình
CLAUDE.md §5. `PUR-ALLOC-T01` (ticket kế tiếp) nay sẵn sàng bắt đầu — phụ thuộc phiếu nhập đã có, và
không còn vướng giới hạn `ma_ct` (migration 020 đã giải quyết chung cho cả `GGHB1`/`PBCTMH1`).
