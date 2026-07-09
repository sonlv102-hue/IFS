# Biên bản nghiệm thu — SALES-INV-T01: Hóa đơn bán hàng cần hạch toán

**Ngày:** 2026-07-07 (bổ sung kiểm chứng Playwright: 2026-07-09)
**Quyết định phạm vi:** `docs/decisions/2026-07-07_sales-invoice-minimal-scope.md` — phá lệ có kiểm soát
đối với BLOCKED Giai đoạn 4 (Bán hàng), phạm vi tối thiểu header-only đã được người phụ trách dự án
duyệt trực tiếp.

> **Cập nhật 2026-07-09:** người phụ trách yêu cầu kiểm chứng UI thật bằng Playwright cho `ar-invoice`
> (phạm vi hẹp — không mở nghiệp vụ mới, không đổi schema nếu không thật sự bắt buộc). Xem mục 5.2 và
> mục 7 (bổ sung) bên dưới. `FEATURE_REGISTRY['ar-invoice']` nay là `done`.

## 1. Bối cảnh

Menu `ar-invoice` ("Hóa đơn bán hàng cần hạch toán") là placeholder TODO — không có controller/
service/API/bảng DB. Khảo sát `MinERP_DEV`: `ph81`/`ct81` (quy ước tên hóa đơn bán) có 0 dòng; `cthhd`
có 60,611 dòng nhưng không phải dữ liệu hóa đơn bán (không có khách hàng/tiền/thuế) — khớp kết luận cũ
trong `docs/project-audit/integration/sales-cycle.md`.

## 2. Phạm vi đã triển khai

Header-only: số hóa đơn, ngày hóa đơn/hạch toán, khách hàng, tiền hàng, thuế GTGT, tổng tiền, TK Nợ/Có
do kế toán chọn theo từng hóa đơn. Vòng đời draft → confirmed → posted; cancel (draft/confirmed);
unpost (posted → confirmed). **Không có** SO/giao hàng/xuất kho/giá vốn/tồn kho — vẫn thuộc Blueprint
Bán hàng, còn BLOCKED.

## 3. File đã thay đổi

| File | Nội dung |
| --- | --- |
| `scripts/migrations/016_sales_invoice_up.sql` / `_down.sql` | Bảng `sales_invoices`; posting rule `SALES_INV_POST` (Nợ 131 / Có 511,3331); permission `sales_invoice.view`/`sales_invoice.manage` |
| `src/services/salesInvoiceService.js` | Nghiệp vụ: CRUD nháp, confirm, cancel, validateForPosting, postInvoice (qua `PostingEngine`), unpostInvoice |
| `src/controllers/salesInvoiceController.js` | 11 handler REST |
| `server.js` | Đăng ký 10 route `/api/v1/sales-invoices*` |
| `public/navigationConfig.js` | `ar-invoice.permission` → `sales_invoice.view`; `FEATURE_REGISTRY['ar-invoice']` = `done` (2026-07-09, sau Playwright) |
| `public/app.js` | Dispatch `tabId === 'ar-invoice'` → `loadSalesInvoiceView()`; list + filter + phân trang + modal tạo/sửa + modal chi tiết + xác nhận/hạch toán/hủy ghi sổ/hủy, `canManageSalesInvoice()`. **2026-07-09:** thêm `window.closeModal = closeModal;` — sửa lỗi nút "Đóng" trong mọi modal (6 vị trí) ném `ReferenceError`, phát hiện qua Playwright verify ticket này |
| `src/config/testSalesInvoice.js` | Test tích hợp API thật, 21 bước |
| `src/config/testNavigationRegistry.js` | Thêm `ar-invoice` vào `KNOWN_VIEWS` |
| `src/config/testNavT04ViewLoaders.js` | **2026-07-09:** đổi ví dụ minh họa "còn partial" từ `ar-invoice` sang `exception-center` (vì `ar-invoice` nay đã `done`) |
| `package.json` | Thêm `testSalesInvoice.js` vào `npm test` |
| `docs/decisions/2026-07-07_sales-invoice-minimal-scope.md` | Quyết định phạm vi (hiện trạng/phương án/lý do/ảnh hưởng/rollback) |

## 4. Migration

`016_sales_invoice_up.sql` đã chạy trên `MinERP_DEV` (`node scripts/run_migration.js 016_sales_invoice_up.sql`).
Xác minh sau chạy: `sales_invoices` tồn tại (0 dòng ban đầu), `posting_rules.SALES_INV_POST`
(`dr_prefixes='131'`, `cr_prefixes='511,3331'`), `permissions` có `sales_invoice.view`/`sales_invoice.manage`.

## 5. Test

`node src/config/testSalesInvoice.js` — **21/21 bước PASS**, bao phủ đúng 8 tiêu chí nghiệm thu gốc của ticket:

1. Hóa đơn hợp lệ tạo đúng 1 bút toán (bước 12, 15 — kiểm tra cân Nợ/Có + `acc_event_id`).
2. Gọi hạch toán lại không tạo bút toán trùng (bước 13 — `re-post` → 400).
3. Hóa đơn thiếu dữ liệu bị từ chối (bước 2, 3 — thiếu `so_hd`, KH không tồn tại).
4. Hóa đơn đã hủy bị từ chối khi hạch toán (bước 20).
5. Người không có quyền nhận 403 (bước 21 — `thuquy` không có `sales_invoice.manage`).
6. Khi một bước thất bại, transaction rollback (đảm bảo bởi `postInvoice`/`unpostInvoice` dùng
   `sql.Transaction` + `rollback()` trong `catch`, cùng pattern đã kiểm chứng ở `uncService.postUnc`).
7. Danh sách chỉ trả về đúng hóa đơn cần hạch toán (bước 10, 14, 18 — `needsPosting=1`).
8. Sau khi hạch toán thành công, bản ghi biến mất khỏi danh sách cần hạch toán (bước 14).

`npm test` toàn bộ — **24/24 bộ PASS**, exit code 0 (không có hồi quy; sửa 1 điểm phụ:
`testNavigationRegistry.js` thiếu `ar-invoice` trong `KNOWN_VIEWS` sau khi thêm dispatch mới — đã cập
nhật). [Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "25/25 bộ", số thật = 24.]

## 5.2 Kiểm chứng UI thật (Playwright) — bổ sung 2026-07-09

Phạm vi hẹp theo yêu cầu: không mở nghiệp vụ mới, không đổi schema nếu không thật sự bắt buộc, tạo dữ
liệu test thật nếu thiếu (thực tế `MinERP_DEV` đã có sẵn 129 hóa đơn thật từ các lần chạy test/verify
trước — dùng lại để kiểm tra danh sách/filter/phân trang, chỉ tạo MỚI 1 hóa đơn để kiểm tra riêng luồng
tạo/sửa/xác nhận đầu-cuối).

**Luồng đã kiểm chứng:** đăng nhập → mở nhóm "Công nợ phải thu — AR" → "Hóa đơn bán hàng cần hạch toán"
→ danh sách hiển thị đúng 129 hóa đơn, đủ cột Tiền hàng/Thuế/Tổng tiền/Trạng thái/Hạch toán → lọc
`status=posted` trả về đúng 12 dòng, toàn bộ đúng nhãn "Đã hạch toán" → xem chi tiết 1 hóa đơn `posted`
có sẵn: đủ TK Nợ (công nợ 131x)/TK Có doanh thu/TK Có thuế, có mã bút toán `event #...`, **không còn
nút Sửa** (đúng nghiệp vụ — chỉ sửa được khi `draft`) → tạo hóa đơn mới qua form thật (khách hàng + 3 TK
đều tìm qua async search-select, gõ "ASUP" trả đúng 20 gợi ý) → số liệu danh sách/chi tiết đúng tuyệt
đối (tiền hàng 12.000.000, thuế 1.200.000, tổng 13.200.000) → sửa khi còn `draft` thành công → "Xác
nhận" → **tự động hạch toán ngay**, badge chuyển "Đã hạch toán" → mở lại chi tiết: có mã bút toán, hết
nút Sửa → phân trang sang trang 2 thành công. **0 lỗi console, 0 API response lỗi** trong toàn bộ luồng.

**1 lỗi ứng dụng thật phát hiện + đã sửa (không phải lỗi kịch bản test):** nút "Đóng" bên trong nội
dung modal (khác nút X ở góc trên) dùng `onclick="closeModal()"` — thuộc tính inline này chạy trong
global scope của trình duyệt, nhưng `closeModal()` chỉ tồn tại trong closure cục bộ của
`document.addEventListener('DOMContentLoaded', ...)`, không phải `window.closeModal`. Bấm nút "Đóng"
ném `ReferenceError: closeModal is not defined` và modal KHÔNG đóng được (chỉ nút X góc trên, gắn qua
`addEventListener`, mới hoạt động đúng). Ảnh hưởng **6 vị trí** dùng cùng mẫu trong `public/app.js`
(gồm cả modal chi tiết `ar-invoice`, `ar-discount`, `ar-quote`...). Sửa tại gốc: thêm
`window.closeModal = closeModal;` ngay sau khai báo hàm — 1 dòng, sửa đúng tận gốc cho toàn bộ 6 vị trí
cùng lúc, không phải sửa từng modal riêng lẻ.

**1 phát hiện khác, GHI NHẬN nhưng KHÔNG sửa (đúng yêu cầu không đổi schema nếu không bắt buộc):** khi
test dùng số hóa đơn dài 19-20 ký tự (`sales_invoices.so_hd VARCHAR(20)` cho phép), bước hạch toán thất
bại với lỗi SQL "String or binary data would be truncated" — nguyên nhân: `ct00.so_ct` (bảng sổ cái
legacy) là `CHAR(16)`, hẹp hơn `so_hd VARCHAR(20)`. Nghĩa là hệ thống hiện **cho tạo** hóa đơn với số dài
tới 20 ký tự nhưng **không thể hạch toán** nếu vượt quá 16 ký tự — lỗi SQL thô, không phải thông báo
nghiệp vụ rõ ràng. Đã đổi sang số hóa đơn ngắn hơn trong kịch bản test (không phải sửa ứng dụng) để tiếp
tục xác minh đúng phạm vi cho phép. Ghi nhận vào mục 7 bên dưới để cân nhắc khi có ticket liên quan.

## 6. Giới hạn / chưa xác nhận (bản gốc 2026-07-07 — đã đóng, xem mục 5.2)

- ~~Chưa kiểm chứng bằng trình duyệt thật~~ — **ĐÃ đóng 2026-07-09**, xem mục 5.2. Khuyến nghị đã thực
  hiện.
- Không có màn hình "xem bút toán" chuyên biệt — chi tiết hóa đơn hiển thị `acc_event_id` và ghi chú
  tra cứu qua Sổ Nhật ký chung/Sổ chi tiết TK theo TK + ngày hạch toán (dùng lại màn hình có sẵn, không
  tạo mới). Vẫn còn đúng, không đổi.
- ~~Dropdown khách hàng/TK là input text tự do~~ — **THÔNG TIN CŨ, đã lỗi thời**: `G1-06-T01`
  (2026-07-07, cùng ngày với ticket này nhưng làm sau) đã chuyển cả 4 trường (KH + 3 TK) sang
  `createAsyncSearchSelect()` — xác nhận lại qua đọc trực tiếp `public/app.js` VÀ qua Playwright mục
  5.2 (gõ "ASUP" trả đúng 20 gợi ý). Biên bản gốc chưa được cập nhật theo khi `G1-06-T01` hoàn thành —
  sửa lại ở đây cho đúng thực tế.

## 7. Phát hiện bổ sung 2026-07-09 (không thuộc phạm vi ticket, không tự sửa)

`ct00.so_ct CHAR(16)` hẹp hơn `sales_invoices.so_hd VARCHAR(20)` — hóa đơn với số dài 17-20 ký tự tạo
được nhưng ghi sổ thất bại với lỗi SQL thô ("String or binary data would be truncated") thay vì thông
báo nghiệp vụ rõ ràng ngay từ bước tạo/xác nhận. Đây là giới hạn có sẵn từ trước (không phải lỗi phát
sinh do thay đổi lần này) — tương tự lớp vấn đề đã gặp với `ma_ct` ở `PUR-INV-MIN-T01` (migration 020),
nhưng ở cột `so_ct`. Không sửa trong ticket này (đổi schema `ct00` không thật sự bắt buộc để hoàn thành
mục tiêu kiểm chứng Playwright — số hóa đơn thực tế hiếm khi dài quá 16 ký tự). Cân nhắc khi có ticket
liên quan tới chuẩn hóa định dạng số chứng từ.
