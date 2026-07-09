# Biên bản nghiệm thu — SALE-QUOTE-T01: Báo giá bán hàng

**Ngày:** 2026-07-09
**Trạng thái:** ✅ DONE
**Quyết định nghiệp vụ tham chiếu:** `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 3

---

## 1. Tóm tắt

Báo giá bán hàng theo **từng dòng hàng hóa/dịch vụ** (không dùng mô hình 1 tổng giá trị chung). Cho
phép dòng KHÔNG có mã hàng (dịch vụ, hàng đặt riêng, báo giá tổng quát). **Không hạch toán** — không
`PostingEngine`/`posting_rules`/`acc_events`/mã `dmct`, bảng độc lập hoàn toàn. Đây là ticket cuối cùng
trong hàng đợi 4 mục đã duyệt (`PUR-INV-MIN-T01 → PUR-ALLOC-T01 → SALE-DISC-T01 → SALE-QUOTE-T01`) —
không phát sinh vấn đề kỹ thuật cần trình bày thêm, tương tự `SALE-DISC-T01`.

## 2. Thiết kế

### 2.1 Migration 025

`sales_quotes` (header: `so_bg`, `ngay_bg`, `ngay_het_han`, `ma_kh` bắt buộc tồn tại trong `dmkh`,
`tong_tien` server tính, `status`, `converted_invoice_id` FK → `sales_invoices`) + `sales_quote_lines`
(mỗi dòng: `ma_hang` TỰ DO — không FK, cho phép NULL; `ten_hang` bắt buộc; `dvt`/`so_luong`/`don_gia`/
`chiet_khau`/`thue_suat_tk` (thuế suất **tham khảo**, không dùng hạch toán); `thanh_tien` server tính =
`so_luong*don_gia - chiet_khau`, CHECK `chiet_khau <= so_luong*don_gia`). **Không** seed `posting_rules`
hay mã `dmct` — đúng "Ảnh hưởng kỹ thuật" của quyết định: "Không hạch toán → không cần
PostingEngine/posting_rules — bảng độc lập hoàn toàn."

### 2.2 Vòng đời — 2 quy tắc tự đặt ra (không có trong văn bản quyết định, ghi rõ để đối chiếu sau)

```text
draft → sent → accepted / rejected / expired → converted
```

1. **Chỉ sửa/xóa được khi còn `draft`.** Quyết định không nói rõ, nhưng báo giá đã gửi (`sent`) coi như
   đã "phát hành" cho khách hàng — nhất quán tinh thần "không sửa chứng từ đã phát hành" áp dụng xuyên
   suốt dự án (vd `POSTED` không sửa trực tiếp ở mọi phân hệ khác), dù báo giá không hạch toán.
2. **`accepted`/`rejected`/`expired` là TERMINAL CHÉO NHAU** — không tự chuyển qua lại (vd đã `accepted`
   thì không đánh dấu `rejected` lại được). Quyết định sai thì lập báo giá mới, không "sửa lại" lịch sử
   quyết định của khách hàng — cùng cách đọc sơ đồ trạng thái đã áp dụng ở các ticket trước (nhánh phụ
   không tự động quay lại nhánh chính).

`converted` **CHỈ** đi từ `accepted`, và **CHỈ MỘT LẦN** — `converted_invoice_id` khóa chuyển đổi trùng
(đúng quyết định: "không cho chuyển đổi trùng nhiều lần ngoài chủ ý người dùng").

### 2.3 Chuyển đổi — tái dùng `salesInvoiceService.createInvoice()`, không viết lại

Quyết định yêu cầu: "sao chép thành snapshot mới (không liên kết động); lưu liên kết nguồn để truy vết;
không cho chuyển đổi trùng nhiều lần." Thay vì viết lại logic tạo hóa đơn, `createInvoice()` (có sẵn từ
`SALES-INV-T01`) được **patch thêm 1 tham số tùy chọn `externalTx`** — khi truyền vào, câu INSERT chạy
trong transaction của caller thay vì tự mở transaction riêng. `salesQuoteService.convertToInvoice()`
dùng transaction này để atomic hóa 2 việc:

```text
BEGIN TRAN
  INSERT sales_invoices (...)                                    -- qua createInvoice(data, user, tx)
  UPDATE sales_quotes SET status='converted', converted_invoice_id=@invId
    WHERE id=@id AND status='accepted' AND converted_invoice_id IS NULL
  -- rowsAffected = 0 → throw → ROLLBACK cả 2 (không để hóa đơn mồ côi không có báo giá trỏ tới)
COMMIT
```

Hóa đơn mới tạo ở trạng thái `draft` (kế toán vẫn phải tự nhập số hóa đơn + chọn TK Nợ/Có khi chuyển đổi
— báo giá không có khái niệm tài khoản kế toán, **không suy đoán TK**). Liên kết nguồn lưu ở
`sales_quotes.converted_invoice_id` (KHÔNG thêm cột nào vào `sales_invoices` đã duyệt trước đó — giữ
nguyên schema `SALES-INV-T01`).

### 2.4 `ma_kh` bắt buộc tồn tại trong `dmkh`

Khác với `ma_hang` (dòng — tự do, vì chưa có danh mục hàng hóa), `ma_kh` (header) bắt buộc và phải tồn
tại trong `dmkh`, nhất quán với `sales_invoices`/`sales_discounts` — không phát sinh khái niệm "khách
hàng tự do" ngoài phạm vi quyết định (quyết định chỉ nêu rõ "mã hàng nếu có" là tự do, không nói gì về
khách hàng).

### 2.5 `thanh_tien`/`tong_tien` tính server-side

Không tin số client gửi — cùng nguyên tắc đã áp dụng cho `tong_giam` (`SALE-DISC-T01`) và các số tiền
phân bổ (`PUR-ALLOC-T01`). Test xác nhận: gửi `thanh_tien` sai lệch từ client bị server tính lại đúng.

## 3. Bằng chứng kiểm thử

### 3.1 `testSalesQuote.js` — 28 kịch bản, PASS 100% (sau 2 lần sửa)

| Nhóm | Kịch bản | Kết quả |
| --- | --- | --- |
| Validate | Thiếu header/dòng, thiếu tên hàng, chiết khấu vượt giá trị dòng, ngày hết hạn trước ngày báo giá, khách hàng không tồn tại | PASS |
| Dòng không mã hàng | Cho phép tạo, `ma_hang` lưu `NULL` | PASS |
| Tính server-side | `thanh_tien`/`tong_tien` tính lại đúng, bỏ qua giá trị client gửi | PASS |
| Vòng đời sửa/xóa | Chỉ sửa/xóa khi `draft`; sau `sent` bị chặn cả 2 | PASS |
| Quyết định | `accept`/`reject`/`expire` chỉ từ `sent`; **terminal chéo nhau** (đã `accepted` không `reject`/`expire` lại được, đã `rejected` không `accept` lại được) | PASS |
| Chuyển đổi | Chỉ từ `accepted`; thiếu trường bắt buộc bị chặn; thành công tạo hóa đơn `draft` mới đúng mặc định `tien_hang=tong_tien`; **snapshot không liên kết động** (sửa hóa đơn sau khi tạo không đổi báo giá gốc); **chặn chuyển đổi trùng lần 2**, không tạo hóa đơn thừa | PASS |
| Không hạch toán | 0 dòng `posting_rules` liên quan, 0 dòng `acc_events.source_module='SALES_QUOTE'` | PASS |
| Quá hạn | `is_overdue=true` khi `sent` + quá `ngay_het_han`; `is_overdue=false` khi còn hạn; filter `onlyOverdue=1` | PASS |
| Kỳ khóa | Báo giá KHÔNG hạch toán nên không bị chặn bởi kỳ khóa (tạo/gửi vẫn thành công trong kỳ đã khóa) | PASS |
| Phân trang | 7 báo giá, ghép nhiều trang nhỏ = đúng 1 lần tải lớn | PASS |
| Tìm kiếm | Theo số báo giá | PASS |
| Permission | 403 cho user không có `sales_quote.manage` | PASS |

3 lỗi phát hiện trong quá trình kiểm thử, cả 3 đã sửa và xác nhận lại PASS:

1. **Lỗi test** (không phải lỗi app): thông báo chặn chuyển đổi trùng lần 2 thực tế là "Chỉ chuyển đổi
   được báo giá ở trạng thái Đã chấp nhận. Báo giá đang 'Đã chuyển đổi'." (đi qua nhánh kiểm tra
   `status !== 'accepted'` trước, vì `status` đã đổi thành `converted` ngay khi `converted_invoice_id`
   được set — nhánh kiểm tra `converted_invoice_id` sau đó là phòng thủ, không bao giờ chạy tới trong
   luồng hiện tại) — không phải "đã được chuyển đổi trước đó" như assertion cũ giả định. Sửa lại regex
   assertion cho khớp hành vi thực tế.
2. **Lỗi app thật**: `is_overdue` trả về `1`/`0` (số) thay vì `true`/`false` (boolean) — SQL Server
   `CASE WHEN...END` không có kiểu tường minh mặc định suy ra `INT`, driver `mssql` không tự chuyển
   thành JS boolean như cột `BIT` gốc. Sửa: bọc `CAST(... AS BIT)` quanh biểu thức `CASE` ở cả
   `listQuotes()` và `getQuoteById()`.
3. **Lỗi app thật, phát hiện qua Playwright (mục 3.3)**: bấm "Thêm dòng" hoặc xóa 1 dòng trong modal
   tạo/sửa báo giá làm **MẤT TRẮNG dữ liệu đã gõ ở các dòng khác** — `renderLines()` build lại toàn bộ
   `<tr>` từ mảng `selectedLines` trong bộ nhớ, nhưng các giá trị người dùng gõ trực tiếp vào ô input
   chỉ tồn tại trên DOM, không được ghi ngược lại vào mảng cho tới lúc submit. Sửa bằng hàm
   `syncSelectedLinesFromDom()` — đồng bộ DOM → mảng ngay trước khi thêm/xóa dòng (trước
   `selectedLines.push()`/`splice()`). Lỗi này không có cách nào bắt được bằng test API thuần (test API
   gọi thẳng endpoint, không đi qua form UI) — đúng lý do quy ước dự án luôn yêu cầu kiểm chứng UI thật
   bằng Playwright, không chỉ dừng ở test API.

### 3.2 `npm test` — 36 bộ, PASS 100%, không hồi quy

Chạy trọn vẹn 1 lần, không gặp lại lỗi libuv (`UV_HANDLE_CLOSING`) đã biết trước đây ở các lần chạy
trước. `EXIT_CODE=0`, không có dòng `FAIL`/`❌`/`ASSERT FAILED` nào trong toàn bộ log.

### 3.3 Kiểm chứng UI thật (Playwright)

Đăng nhập → mở nhóm "Công nợ phải thu — AR" → "Báo giá bán hàng" → tiêu đề đúng → mở modal tạo → tìm
khách hàng "ASUP" trả về 20 kết quả, chọn thành công → điền dòng 1 (Vải kaki xanh, SL 10, đơn giá
80.000) → bấm "Thêm dòng" → điền dòng 2 KHÔNG mã hàng (Dịch vụ kiểm định, SL 1, đơn giá 200.000) → tổng
tiền hiển thị đúng 1.000.000 (xác nhận bug #3 đã sửa đúng) → Tạo thành công → danh sách hiển thị dòng
mới trạng thái Nháp → mở chi tiết → Gửi → Chấp nhận → mở modal Chuyển đổi → điền số hóa đơn + TK Nợ
131212 + TK Có 51111 (tìm kiếm async đúng) → Chuyển đổi thành công, thông báo đúng số hóa đơn mới tạo.
**0 lỗi console** trong suốt toàn bộ luồng.

## 4. File đã thay đổi

**Migration:** `scripts/migrations/025_sales_quote_{up,down}.sql`

**Backend:** `src/services/salesQuoteService.js` (mới), `src/controllers/salesQuoteController.js` (mới),
`src/services/salesInvoiceService.js` (patch `createInvoice()` nhận thêm tham số tùy chọn `externalTx`
— tương thích ngược hoàn toàn với mọi lời gọi cũ), `server.js` (routes `/api/v1/sales-quotes*`)

**Frontend:** `public/app.js` (UI danh sách/modal tạo-sửa/modal chi tiết/modal chuyển đổi), `public/navigationConfig.js` (menu mới `ar-quote`)

**Test:** `src/config/testSalesQuote.js` (mới, 28 kịch bản), `src/config/testNavigationRegistry.js`
(thêm `ar-quote`), `package.json`

**Tài liệu:** `docs/database/MIGRATION-REGISTRY.md`, `docs/project-audit/ACTIVE-BACKLOG.md`,
`docs/PROJECT_STATUS.md`, `docs/project-audit/CHECKPOINT.md`,
`docs/project-audit/11-blueprint-granular-status.md`,
`docs/project-audit/acceptance/SALE-QUOTE-T01.md` (tài liệu này)

## 5. Kết luận

`SALE-QUOTE-T01` hoàn thành đầy đủ phạm vi quyết định mục 3. Đây là ticket **cuối cùng** trong hàng đợi
4 mục đã duyệt theo quyết định `docs/decisions/2026-07-08_sales-purchase-scope-decision.md`
(`PUR-INV-MIN-T01 → PUR-ALLOC-T01 → SALE-DISC-T01 → SALE-QUOTE-T01`, nay cả 4/4 đã DONE). Các mục còn
lại trong `ACTIVE-BACKLOG.md` (AR/AP bù trừ, BCLCTT gián tiếp, 33 mẫu chứng từ TT99, thuế TNCN, Blueprint
ERP dệt-may...) chưa có quyết định phạm vi chính thức tương đương — cần trình phương án mới trước khi
lập ticket kỹ thuật tiếp theo.
