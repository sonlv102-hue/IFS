# Biên bản Nghiệm thu — BK-STMT-T01 + BK-RECON-T01: UI nhập sao kê & đối chiếu ngân hàng

Ngày nghiệm thu: 2026-07-07
Kết quả: **✅ DONE**

---

## 1. Thông tin Ticket

| Thuộc tính | Giá trị |
| --- | --- |
| Mã ticket | BK-STMT-T01 (nhập sao kê) + BK-RECON-T01 (đối chiếu) |
| Phạm vi | UI cho 2 menu `bank-statement-import`/`bank-reconcile` — backend (migration 014/015, `bankStmtController.js`/`bankReconController.js`) đã có từ trước |
| Migration | Không (đã chạy 014/015 từ đợt trước) |
| API | Dùng nguyên API đã có — **phát hiện và sửa 1 lỗi thật trong `bankReconController.js`** (mục 3) |

---

## 2. UI đã xây dựng

- **`loadBankStmtView()`** (`bank-statement-import`): danh sách sao kê theo tài khoản NH (lọc), mỗi
  dòng hiện ngân hàng/TK, khoảng ngày, số dòng, số dòng đã khớp, dư đầu/cuối kỳ, trạng thái
  (Nháp/Đã xác nhận), nút "Chi tiết" và "Xác nhận" (chỉ hiện với quyền `bank.edit`).
- **`openBankStmtImportModal()`**: modal nhập sao kê — chọn TK ngân hàng, khoảng ngày, dư đầu/cuối kỳ,
  và ô dán dữ liệu từ Excel (TAB-separated, theo đúng quy ước `openImportModalGeneric` đã dùng cho
  Nhân viên/CCDC/TSCĐ — dự án không có upload file thật, dán bảng là quy ước nhất quán toàn hệ thống).
- **`openBankStmtLinesModal()`**: xem chi tiết từng dòng giao dịch của 1 sao kê + trạng thái đối chiếu.
- **`loadBankReconView()`** (`bank-reconcile`): chọn 1 sao kê, hiện báo cáo tổng hợp (tổng dòng/đã
  khớp/khớp 1 phần/chưa khớp/số tiền chưa khớp) + bảng từng dòng với nút "Gợi ý khớp" (chỉ hiện với
  quyền `bank.edit`, ẩn khi dòng đã `matched`) và hiện link đã khớp kèm nút "Bỏ khớp".
- **`openReconSuggestModal()`**: gọi `GET /bank/recon/suggest`, liệt kê ứng viên (chứng từ BC1/BN1 đã
  ghi sổ hoặc UNC đã thanh toán) trong khoảng ±3 ngày/±5% số tiền, chọn 1 → gọi `POST /bank/recon/link`.
- Thêm `canManageBank()` (kiểm tra quyền `bank.edit`) — các nút thay đổi dữ liệu (nhập sao kê, xác
  nhận, gợi ý khớp, bỏ khớp) chỉ hiện cho người có quyền chỉnh sửa, người chỉ có `bank.view` xem được
  danh sách/chi tiết nhưng không thao tác — nhất quán với quy ước `canManagePayroll()`/`canManageAssets()`.

## 3. Lỗi thật phát hiện và đã sửa (không phải chỉ thiếu UI)

Khi viết test API thật cho luồng gợi ý khớp, `GET /api/v1/bank/recon/suggest` trả về **500 Internal
Server Error** ngay từ lần gọi đầu tiên: `"Operand data type date is invalid for subtract operator."`

**Nguyên nhân:** `suggestMatches()` (`src/controllers/bankReconController.js`) tính "điểm giữa khoảng
ngày" ngay trong câu `ORDER BY` bằng biểu thức `@fromDt + (@toDt - @fromDt) / 2` — SQL Server không
cho phép cộng/trừ trực tiếp 2 tham số kiểu `date`. Lỗi này tồn tại **từ khi endpoint được viết** (đợt
`ee4a6cc`, trước phiên này) và **chưa từng được gọi thử bằng API thật** cho tới bây giờ — giải thích
vì sao "backend BK-RECON-T01 DONE" trong tài liệu trước đó là đánh giá lạc quan quá mức: có route,
có code, nhưng chưa từng chạy được.

**Đã sửa:** tính điểm giữa (chính là `txn_date` của dòng sao kê, vì khoảng tìm luôn là ±3 ngày quanh
đó) ở JavaScript, truyền vào như 1 tham số `@midDt` riêng, đổi `ORDER BY` sang
`DATEDIFF(day, e.ngay_ct, @midDt)` — áp dụng cho cả 2 câu truy vấn (tìm chứng từ BC1/BN1 và tìm UNC).

**Phát hiện phụ (đã tận dụng, không phải bug):** migration 015 đã thêm sẵn cột
`bank_statement_lines.recon_link_id` nhưng chưa từng được ghi (dead column) — thiết kế thật đang dùng
là bảng n-n `bank_recon_links` (hỗ trợ khớp nhiều phần/nhiều chứng từ cho 1 dòng). Để UI hiện được nút
"Bỏ khớp", đã bổ sung **read-only** vào `getBankStatementLines()`: JOIN thêm `bank_recon_links` để trả
về mảng `links` cho mỗi dòng (không đổi schema, không đổi hành vi ghi dữ liệu).

## 4. Test đã chạy (API thật, không mock)

`src/config/testBankStmtRecon.js` (24 test case, mới):

| Case | Nội dung | Kết quả |
| --- | --- | --- |
| 0 | Tạo 1 UNC trạng thái `paid` làm ứng viên khớp thật | ✅ |
| 1 | Import sao kê; import 2 dòng giống hệt nhau trong 1 lần → chỉ nhận 1, bỏ qua 1 trùng (đúng tiêu chí nghiệm thu BK-STMT-T01 "import 2 lần cùng file → không tạo trùng") | ✅ |
| 2 | Danh sách + chi tiết dòng đúng hợp đồng UI dùng (`links` field) | ✅ |
| 3 | Xác nhận sao kê draft→confirmed; xác nhận lần 2 bị từ chối | ✅ |
| 4 | Gợi ý khớp tìm thấy đúng UNC vừa tạo (xác nhận bug đã sửa) | ✅ |
| 5 | Khớp thủ công → `recon_status=matched`, `links[0]` đúng | ✅ |
| 6 | Báo cáo đối chiếu tổng hợp đúng số liệu | ✅ |
| 7 | Bỏ khớp → quay về `unmatched` | ✅ |

```
node src/config/testBankStmtRecon.js → 24/24 PASS
npm test (toàn bộ 23 bộ)             → PASS, exit code 0
```

> [!NOTE]
> Đính chính DOC-TEST-COUNT-AUDIT-T01 (2026-07-09): số gốc ghi nhầm "24 bộ", số thật git-verified qua
> commit `6ecf31f` = 23.

## 5. Giới hạn kiểm thử đợt này

Playwright không có sẵn trong môi trường thực hiện đợt này (như NAV-T01/T02) — chưa xác nhận bằng
click thật qua trình duyệt (chỉ xác nhận API + `node --check` cú pháp). Do 2 màn hình mới hoàn toàn
dựa trên API đã kiểm chứng đầy đủ ở mục 4, rủi ro còn lại chủ yếu ở phần trình bày/CSS, không phải
logic nghiệp vụ.

## 6. Files đã thay đổi

| File | Nội dung |
| --- | --- |
| `public/app.js` | `loadBankStmtView()`, `openBankStmtImportModal()`, `openBankStmtLinesModal()`, `loadBankReconView()`, `openReconSuggestModal()`, `canManageBank()`, badge helpers; wire dispatch trong `renderViewContent()` |
| `public/navigationConfig.js` | `FEATURE_REGISTRY['bank-statement-import'/'bank-reconcile']` = `done` |
| `src/controllers/bankStmtController.js` | `getBankStatementLines()`: thêm `links` (read-only, JOIN `bank_recon_links`) |
| `src/controllers/bankReconController.js` | **Sửa bug thật**: bỏ phép tính ngày không hợp lệ trong SQL, tính ở JS |
| `src/config/testBankStmtRecon.js` | Mới — 24 test case |
| `src/config/testNavigationRegistry.js` | Thêm `bank-statement-import`/`bank-reconcile` vào `KNOWN_VIEWS` |
| `package.json` | Thêm `testBankStmtRecon.js` vào `npm test` |
| `docs/project-audit/ACTIVE-BACKLOG.md` | Đóng BK-STMT-T01, BK-RECON-T01 |
| `docs/project-audit/CHECKPOINT.md` | Thêm checkpoint mới |
