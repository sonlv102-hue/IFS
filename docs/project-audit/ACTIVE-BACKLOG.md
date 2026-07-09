# ACTIVE BACKLOG — MiniERP

**Ngày tạo:** 2026-07-05
**Chỉ chứa:** ticket chưa DONE. Ticket đã nghiệm thu → xem `08-acceptance-results.md`.
**Cập nhật:** mỗi khi ticket chuyển trạng thái.

---

> [!NOTE]
> Thứ tự ưu tiên: (1) lỗi dữ liệu/hạch toán → (2) test lõi thiếu → (3) UAT prerequisite
> → (4) dependency của ticket khác → (5) báo cáo bắt buộc → (6) UI tiện ích.

---

## 🔴 P0 — Chặn triển khai

*Không còn ticket P0 mở — `IFS-P0-1` đã DONE, xem mục P3/narrative bên dưới.*

### IFS-P0-1 — Khóa kỳ kế toán (đã DONE — xem `IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01`)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | IFS-P0-1 → `IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01` |
| **Ưu tiên** | P0 |
| **Trạng thái** | ✅ DONE (2026-07-09) |
| **Đính chính phạm vi** | Phát hiện gốc (audit `IFS-TT99-AUDIT-T01`) liệt PK1/PT1/PC1/BC1/BN1/`bankService.js`/`closingEntryService.js` đều thiếu — SAI MỘT PHẦN, do chỉ grep `src/services/` bỏ sót tầng controller. Đọc lại `voucherController.js` xác nhận PK1/PT1/PC1/BC1/BN1 **đã được bảo vệ đầy đủ từ trước** (cả 5 thao tác). `bankService.js` không cần khóa kỳ (CRUD danh mục, không phải chứng từ). `closingEntryService.js` đã có guard riêng tương đương. **Phạm vi thật chỉ có UNC (tạo/sửa/xóa)** |
| **Đã sửa** | `src/services/uncService.js` (thêm `assertPeriodOpen` cho create/update/delete, đồng bộ post/unpost sang cùng hàm), `src/controllers/uncController.js` (helper `bad()` truyền đúng `status`/`code`) |
| **Test** | `testPeriodLockEnforcement.js` (mới, 23/23 PASS) — gọi thẳng API, chứng minh cả 6 loại chứng từ (PK1/PT1/PC1/BC1/BN1/UNC) đều chặn đúng khi kỳ khóa, không bypass được |
| **Bằng chứng** | [acceptance/IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01.md), đính chính tại [ifs-tt99-status-audit.md](file:///f:/MiniERP/docs/project-audit/ifs-tt99-status-audit.md) mục 4.1 |

---

## 🟠 P1 — Phải sửa trước PRODUCTION READY

### IFS-G1-UI-PERMISSION-VISIBILITY-T01 — UI chưa lọc nút theo quyền của user

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | IFS-G1-UI-PERMISSION-VISIBILITY-T01 |
| **Ưu tiên** | P1 |
| **Trạng thái** | 🔵 TODO — ghi backlog theo yêu cầu người phụ trách khi nghiệm thu `IFS-G1-ACTION-PERMISSION-T01` (2026-07-09) |
| **Phạm vi** | `renderVouchersTable()`/`viewVoucherDetails()` (`public/app.js`) hiện chỉ ẩn/hiện nút Duyệt/Hủy/Ghi sổ theo **trạng thái** chứng từ, không theo **quyền** của user đang đăng nhập — user không có `cash.approve` vẫn thấy nút "Duyệt", bấm vào mới nhận lỗi 403 (backend đúng, trải nghiệm chưa tốt) |
| **Yêu cầu** | UI chỉ hiển thị nút phù hợp với quyền của user; không có quyền thì ẩn hoặc disable nút; backend vẫn là lớp bảo vệ cuối cùng — không được chỉ dựa vào UI để kiểm soát quyền |
| **Không chặn** | `IFS-G1-ACTION-PERMISSION-T01` đã Accepted — backend/API permission đã đạt đủ, đây là cải thiện UX, làm sau theo đúng thứ tự Giai đoạn 1 (không chen ngang trước `IFS-G1-AUDIT-LOG-T01`/`IFS-G1-EXPORT-PRINT-FOUNDATION-T01`) |
| **Bằng chứng** | `docs/project-audit/acceptance/IFS-G1-ACTION-PERMISSION-T01.md` |

---

### AUTH-T02 — Không có scope theo ma_dvcs/chi nhánh trong mô hình phân quyền

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | AUTH-T02 |
| **Ưu tiên** | P1 |
| **Trạng thái** | 🟡 CHỜ DUYỆT — đã trình 3 phương án, chưa code |
| **Phạm vi** | JWT payload (`src/controllers/authController.js`) và toàn bộ `role_permissions` hiện là quyền toàn cục — không có `ma_dvcs`. User có `cash.view` xem được phiếu thu/chi của MỌI đơn vị, không riêng đơn vị được giao |
| **Phụ thuộc** | Định hướng đa chi nhánh (`docs/architecture/lo_trinh_erp_detmay.md`) — hiện MinERP_DEV chỉ có 1 chi nhánh hoạt động (CTY) |
| **Migration** | Có khả năng cần (tuỳ phương án) — phải trình phương án + migration + rollback trước khi làm |
| **Độ phức tạp** | L — ảnh hưởng rộng toàn bộ API đọc dữ liệu theo chứng từ/tài sản/lương |
| **Quyết định** | [2026-07-07_auth-t02-branch-scope-decision.md](file:///f:/MiniERP/docs/decisions/2026-07-07_auth-t02-branch-scope-decision.md) — 3 phương án (A: bảng ánh xạ user↔chi nhánh + enforce đầy đủ; B: chỉ default_branch, chưa enforce đọc; C: hoãn có chủ đích tới khi có chi nhánh thứ 2 thật). Khuyến nghị: **Phương án C** hiện tại, quay lại chọn A khi có ≥2 chi nhánh hoạt động thật |
| **Bằng chứng** | `docs/project-audit/acceptance/AUTH-T01-PERMISSION-FAIL-CLOSED.md` mục 4 (AUTH-T02), `SECURITY-PERMISSION-MATRIX.md` mục 4 |
| **Decision memo (2026-07-07)** | [2026-07-07_auth-t02-t03-decision-memo.md](file:///f:/MiniERP/docs/decisions/2026-07-07_auth-t02-t03-decision-memo.md) — bổ sung đầy đủ tác động người dùng/bảo mật/code/migration/rollback cho cả 3 phương án A/B/C. Khuyến nghị không đổi: **Phương án C** |

---

**INFRA-T01 và ACC-P1-T03 đã DONE** — `package.json` `npm test` hiện chạy 20 bộ (gồm `testP0Fixes.js`); audit trail unpost đã có qua migration 013. Đã xóa khỏi backlog.

---

**BK-T04 đã DONE** (2026-07-06) — biên bản [BK-T04.md](file:///f:/MiniERP/docs/project-audit/acceptance/BK-T04.md), 2 file test chạy lại xác nhận PASS (16 bước lifecycle + 24/24 edge case, không regression). Đã xóa khỏi backlog.

---

**BK-STMT-T01 và BK-RECON-T01 đã DONE** (2026-07-07) — xây UI nhập sao kê (`loadBankStmtView`,
`openBankStmtImportModal`, `openBankStmtLinesModal`) và đối chiếu (`loadBankReconView`,
`openReconSuggestModal`). **Phát hiện + sửa 1 lỗi thật**: `GET /bank/recon/suggest` trả 500
("Operand data type date is invalid for subtract operator") ngay từ lần gọi đầu tiên — endpoint viết
từ đợt trước nhưng chưa từng được gọi thử bằng API thật. Đã sửa (`bankReconController.js`, tính điểm
giữa khoảng ngày ở JS thay vì SQL). Bổ sung read-only `links` vào `getBankStatementLines()` để UI
hiện được nút "Bỏ khớp" (JOIN `bank_recon_links`, không đổi schema). Test:
`testBankStmtRecon.js` (24/24 PASS). Biên bản:
[BK-STMT-RECON-UI.md](file:///f:/MiniERP/docs/project-audit/acceptance/BK-STMT-RECON-UI.md). Đã xóa
khỏi backlog.

---

**SALES-INV-T01 đã DONE** (2026-07-07) — phạm vi tối thiểu được người phụ trách dự án phê duyệt trực
tiếp như một ngoại lệ có kiểm soát đối với BLOCKED Giai đoạn 4 (xem
`docs/decisions/2026-07-07_sales-invoice-minimal-scope.md`): hóa đơn bán hàng header-only (không SO/
giao hàng/tồn kho/giá vốn), vòng đời draft→confirmed→posted, hạch toán qua PostingEngine (event
`SALES_INV_POST`, mã ct `HD1`, Nợ 131/Có 511+3331). Migration 016. Test:
`testSalesInvoice.js` (21/21 PASS) + `npm test` toàn bộ 24 bộ PASS (đính chính DOC-TEST-COUNT-AUDIT-T01, gốc ghi nhầm 25). `FEATURE_REGISTRY['ar-invoice']`
= `partial` (chưa kiểm chứng bằng Playwright). Biên bản:
[SALES-INV-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/SALES-INV-T01.md). Đã xóa khỏi
backlog TODO.

---

**RPT-B05-T01 đã DONE** (2026-07-07) — Thuyết minh BCTC B09-DN (TT99/2025, 9 phần thật trích nguyên văn
từ `TT99/tmbctc-theo-tt99.docx`, không phải 12 phần TT200/2014 như mô tả gốc — đã đính chính theo đúng
khung pháp lý hiện hành TT99). Migration 017 (`report_disclosure_sections`/`report_disclosure_entries`,
permission `reports.manage`). Bảng phụ tự động "Tăng giảm TSCĐ" tính từ `fa_assets`/`fa_movements` có
sẵn. Test: `testReportDisclosures.js` (15/15 PASS). Biên bản:
[RPT-B05-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/RPT-B05-T01.md). Đã xóa khỏi backlog.

---

**RPT-SoCN-T01 và RPT-SoCN-T02 đã DONE** — `GET /api/v1/reports/ar-ap-ledger?tk=131|331` + `loadArApLedgerView()` wire cho cả hai. Đã xóa khỏi backlog.

---

**PAY-ADJ-T01 đã DONE** (2026-07-07) — điều tra xác nhận lỗi validate trước đây **không phải bug**:
toàn bộ nhân viên mẫu trong MinERP_DEV có `status='0'` tại thời điểm test trước, `createAdjustment()`
từ chối đúng theo nghiệp vụ. Test với nhân viên `status='1'` xác nhận luồng CRUD hoạt động đúng
đầu-cuối (`testPayrollAdjustment.js`, 14/14 PASS). `FEATURE_REGISTRY['payroll-adjustment']` nâng lên
`done`. Biên bản: [PAY-ADJ-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/PAY-ADJ-T01.md).
Đã xóa khỏi backlog.
| **Độ phức tạp** | S (điều tra + sửa lỗi validate) |

---

**PAY-SLIP-T01 đã DONE** (2026-07-09) — API (`/api/v1/payroll/slips*`) + UI (`loadPaySlipView`, modal
xem + in) đã có sẵn từ trước, không cần thay đổi schema/code nghiệp vụ. Việc còn thiếu là **dữ liệu
thật**: tạo 1 nhân viên + bảng công + tính 1 kỳ lương qua `computeRun()` (chỉ tính, không cần duyệt/ghi
sổ — đúng phạm vi hẹp của ticket, không lặp lại luồng approve/post/pay đã có ở `PAY-PAYMENT-T01`), rồi
xác nhận `listSlips()`/`getSlipDetail()` trả đúng dữ liệu. Viết mới `testPayrollSlip.js` (27/27 PASS —
trước đây phiếu lương chưa có test tự động riêng dù đã có 3 test khác cho lương). Kiểm chứng UI thật
(Playwright): danh sách đúng số liệu, modal chi tiết đúng `LUONG_TG`/`PC_CD`/THỰC LĨNH, không hiện mục
KHẤU TRỪ thừa khi không có khấu trừ, nút "In phiếu" mở đúng popup — PASS, 0 lỗi console. Dọn dẹp theo
đúng quy ước đã có (đưa nhân viên test về `status='0'`, giữ nguyên `pr_runs` làm bằng chứng). Phát hiện
thêm (không thuộc phạm vi, không tự sửa): `hr_attendance_adjustments`/`TAM_UNG` hiện chưa được
`computeRun()` đọc tới — component khấu trừ tạm ứng không bao giờ sinh dòng thực tế qua luồng hiện tại.
`FEATURE_REGISTRY['payroll-slip']` nâng lên `done`. Biên bản:
[PAY-SLIP-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/PAY-SLIP-T01.md).

---

**SALES-INV-T01 — bổ sung kiểm chứng Playwright đã DONE** (2026-07-09) — API/UI đã DONE từ 2026-07-07,
ticket này chỉ đóng nốt phần "chưa kiểm chứng bằng trình duyệt thật" còn treo. Phạm vi hẹp theo đúng yêu
cầu: không mở nghiệp vụ mới, không đổi schema nếu không thật sự bắt buộc. Kiểm chứng đầy đủ: danh sách
(129 hóa đơn có sẵn) + filter theo trạng thái + phân trang + tạo hóa đơn mới qua form thật (KH + 3 TK
đều tìm qua async search-select) + sửa khi draft + xem chi tiết (đủ TK Nợ/Có, mã bút toán, đúng số liệu
tiền hàng/thuế/tổng) + xác nhận → tự động hạch toán → badge đổi đúng → hết nút Sửa sau khi posted. 0 lỗi
console, 0 API lỗi.

**Phát hiện + sửa 1 lỗi ứng dụng thật:** nút "Đóng" trong nội dung MỌI modal (6 vị trí trong
`public/app.js`, gồm cả `ar-discount`/`ar-quote` tự viết trong 2 ticket trước) dùng
`onclick="closeModal()"` — hàm này chỉ tồn tại trong closure cục bộ, không phải `window.closeModal`,
nên bấm nút ném `ReferenceError` và modal không đóng được (chỉ nút X góc trên còn hoạt động). Sửa tận
gốc bằng 1 dòng `window.closeModal = closeModal;`, áp dụng cho toàn bộ 6 vị trí cùng lúc.

**Phát hiện khác, ghi nhận không sửa** (đúng yêu cầu không đổi schema nếu không bắt buộc):
`ct00.so_ct CHAR(16)` hẹp hơn `sales_invoices.so_hd VARCHAR(20)` — số hóa đơn dài 17-20 ký tự tạo được
nhưng hạch toán thất bại với lỗi SQL thô. Cùng lớp vấn đề với `ma_ct` đã gặp ở `PUR-INV-MIN-T01`
(migration 020) nhưng chưa đủ mức độ cấp thiết để mở migration mới trong ticket phạm vi hẹp này.

`FEATURE_REGISTRY['ar-invoice']` nâng lên `done`. `testNavT04ViewLoaders.js` đổi ví dụ minh họa "còn
partial" từ `ar-invoice` sang `exception-center` (vẫn đúng còn partial). Biên bản:
[SALES-INV-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/SALES-INV-T01.md) (đã cập nhật).

---

**DB-FIELD-WIDTH-T01 đã DONE** (2026-07-09) — rà soát độ rộng số chứng từ giữa bảng nghiệp vụ và `ct00`,
mở từ phát hiện phụ của `SALES-INV-T01`. Rà soát đủ 5 luồng theo yêu cầu (mua hàng/bán hàng/phân bổ chi
phí/phiếu thu-chi/thanh toán) qua `INFORMATION_SCHEMA.COLUMNS` trực tiếp — xác nhận mismatch có thật ở
5/6 nguồn tự phát sinh từ chính 5 migration của dự án này (`sales_invoices.so_hd` VARCHAR(20),
`sales_discounts.so_ct`/`purchase_invoices.so_hd_ncc`/`purchase_cost_allocations.so_ct` VARCHAR(30),
`bank_payment_orders.so_unc` VARCHAR(20), đều vượt `ct00.so_ct CHAR(16)` cũ) — chứng từ cũ PK1/PT1/PC1/
BC1/BN1 KHÔNG bị ảnh hưởng (`ph11/ph41/ph46/ph51/ph56.so_ct` vốn đã `CHAR(16)` khớp sẵn từ thiết kế
gốc). Migration 026: `ct00`/`ct00history.so_ct` `CHAR(16)`→`VARCHAR(30)` (khớp width lớn nhất đang khai
báo, không phóng đại) — audit phụ thuộc đơn giản hơn migration 020 (chỉ 1 index, không có UNIQUE
constraint). Không sửa bất kỳ dòng code nghiệp vụ nào — đúng yêu cầu "không tự mở rộng nghiệp vụ".

Xác nhận dữ liệu thật đã kẹt trước migration (hóa đơn test `#1122`, lỗi "String or binary data would
be truncated") hạch toán thành công ngay sau migration — không chỉ đúng lý thuyết schema. Test mới
`testDocNumberWidth.js` — PASS 100% cho cả 5 luồng với số chứng từ dài SÁT NGƯỠNG cột nguồn (20-30 ký
tự), xác nhận `ct00.so_ct` lưu đúng nguyên văn không bị cắt bớt, cộng thêm xác nhận chứng từ cũ vẫn
`CHAR(16)` không cần sửa. `npm test` 38 bộ (đếm trực tiếp) — PASS 100%. Biên bản:
[DB-FIELD-WIDTH-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/DB-FIELD-WIDTH-T01.md).

**Tiếp theo theo đúng yêu cầu người phụ trách:** `DOC-TEST-COUNT-AUDIT-T01` — rà soát lại số bộ test đã
báo trong các acceptance cũ (chỉ sửa tài liệu, không sửa code nghiệp vụ). Xem mục P3 bên dưới.

**Cập nhật 2026-07-09 (sau `DOC-TEST-COUNT-AUDIT-T01`):** bổ sung tường minh luồng Lương/BHXH (LG1/BH1)
vào bảng rà soát — trước đó kết luận "miễn nhiễm vì không truyền `soCt`" chỉ nằm trong phần giải thích
cơ chế, chưa có dòng riêng/test riêng. Thêm test case `[9]` trong `testDocNumberWidth.js`, dùng 158 dòng
dữ liệu LG1/BH1 thật đã có sẵn (`ct00`+`ct00history`), không tạo run lương mới. Không đổi migration,
không đổi kết luận. `npm test` 38 bộ chạy lại 1 lần liền mạch — PASS 100%, `EXIT_CODE=0`.

---

**NAV-T01 và NAV-T02 đã DONE** (2026-07-06) — `loadPayrollView(mode)`/`loadInsuranceView(mode)` đã
tổng quát hoá theo `mode` (`PAYROLL_MODE_OVERRIDES`/`INSURANCE_MODE_OVERRIDES` trong
`navigationConfig.js`), tái sử dụng nguyên 3 section nội bộ có sẵn cho mỗi nhóm. Biên bản:
[PAYROLL-INSURANCE-NAVIGATION.md](file:///f:/MiniERP/docs/project-audit/acceptance/PAYROLL-INSURANCE-NAVIGATION.md).
**Lưu ý:** chưa kiểm chứng bằng trình duyệt thật (Playwright không có sẵn trong môi trường đợt này)
— chỉ xác nhận bằng test cấu trúc Node (68/68 PASS) + `node --check` cú pháp. Đã xóa khỏi backlog.

---

**NAV-T05 đã DONE** (2026-07-08) — thêm cơ chế "generation counter" dùng chung
(`activeViewGen`, tăng mỗi lần `renderViewContent()` được gọi) đúng như phương án gốc của
ticket đề ra, áp dụng **nhất quán cho toàn bộ 37 hàm `load*View()` async** (không sửa cục bộ
chỉ dashboard) — rà soát từng hàm, phân 2 nhóm: 19 điểm ghi `tabContent.innerHTML` sau
`await` thực sự có nguy cơ (đã thêm guard: dashboard, accounts, partners, vouchers,
trial-balance, cash-ledger, general-journal, TT200, `renderSubledgerView` dùng chung cho
TSCĐ/CCDC/Lương/BHXH, users, audit-logs, bank-accounts, bank-statement, bank-recon, UNC,
company-settings, closing-entries, và error-handler dùng chung của `VIEW_LOADERS`); phần còn
lại chỉ ghi vào phần tử con đã scope (an toàn theo kiến trúc — viết vào node đã tách khỏi
DOM là no-op) nên không cần sửa. **Phát hiện lại độc lập trong lúc kiểm chứng UI G1-06-T01**
(không phải cố tình đi tìm NAV-T05): mở form Hóa đơn bán hàng ngay sau đăng nhập rồi lưu —
dashboard đè mất danh sách, gây crash `renderTable` — xác nhận đúng cơ chế NAV-T05 đã mô tả,
không phải lỗi riêng của G1-06-T01. Test: tái hiện đúng kịch bản gốc bằng Playwright thủ công
(3/3 PASS, trước khi sửa FAIL bước 1) — không nằm trong `npm test` (dự án chỉ dùng test tầng
API), script tạm đã xóa sau khi ghi kết quả. `npm test` toàn bộ 34 bộ — không hồi quy. Biên
bản: [NAV-T05.md](file:///f:/MiniERP/docs/project-audit/acceptance/NAV-T05.md). Đã xóa khỏi
backlog.

---

**NAV-T06 đã DONE** (2026-07-07, chỉ phần TSCĐ) — thêm 2 ô nhập giá bán/chi phí thanh lý vào
`openMovementModal()`, chỉ hiện khi `mv-type=DISPOSAL` và đang ở màn hình TSCĐ. **Đính chính phát hiện
quan trọng:** mô tả gốc của ticket (CCDC cũng có cột tương đương) **sai** — xác minh trực tiếp schema
xác nhận `tool_movements` không có `disposal_proceeds`/`disposal_cost` và `ToolService.writeOff()`
không dùng 2 field này, khác `fa_movements`/`FixedAssetService.dispose()`. Vì vậy **chỉ sửa `fa-disposal`**
(`partial`→`done`); `tool-disposal` giữ `partial` vì thiếu ở tầng dữ liệu, cần ticket/migration riêng
nếu muốn bổ sung cho CCDC (ngoài phạm vi ticket này — không tự ý thêm cột DB chưa có đề xuất/duyệt).
Test: `testNavT06FaDisposal.js` (5/5 PASS). Biên bản:
[NAV-T06-FA-DISPOSAL-FIELDS.md](file:///f:/MiniERP/docs/project-audit/acceptance/NAV-T06-FA-DISPOSAL-FIELDS.md).
Đã xóa khỏi backlog.

---

## 🟡 P2 — Cần trước PRODUCTION READY

### ACC-PAGINATION-TIEBREAK-T01 — Phân trang `getVouchers()` không ổn định tuyệt đối khi có dòng trùng ngày+số chứng từ

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | ACC-PAGINATION-TIEBREAK-T01 |
| **Ưu tiên** | P2 |
| **Trạng thái** | 🔵 TODO — phát hiện phụ khi nghiệm thu `IFS-G1-AUDIT-LOG-T01` (2026-07-09), không thuộc phạm vi ticket đó |
| **Phạm vi** | `getVouchers()` (`src/controllers/voucherController.js`) — `ORDER BY ngay_ct DESC, so_ct DESC` không phải khóa duy nhất tuyệt đối; khi nhiều dòng trùng cả 2 cột, SQL Server không đảm bảo thứ tự ổn định giữa các lần gọi `OFFSET/FETCH` riêng biệt — `testLimitTruncationAudit.js` phát hiện tập hợp chứng từ ghép từ nhiều trang nhỏ có thể khác tập hợp từ 1 lần tải lớn dù tổng số dòng khớp và không trùng lặp nội bộ |
| **Bằng chứng** | Xác nhận bằng `git stash` — tái hiện được trên code đã commit trước `IFS-G1-AUDIT-LOG-T01`, không phải do ticket đó gây ra. `testLimitTruncationAudit.js` mục 4-C |
| **Hướng sửa gợi ý** | Thêm `stt_rec` (khóa chính, duy nhất) làm tie-breaker cuối cùng trong `ORDER BY` |

---

### AUTH-T03 — JWT không có revocation tức thời khi khóa tài khoản

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | AUTH-T03 |
| **Ưu tiên** | P2 |
| **Trạng thái** | PARTIAL (đã giảm thiểu một phần qua `refreshMe()`, chưa triệt để) |
| **Phạm vi** | JWT stateless — `authenticateToken` chỉ verify chữ ký/hạn, không tra `users.status`. Token đã phát hành trước khi bị khóa vẫn hợp lệ tới khi hết hạn (8h). AUTH-T01 đã thêm kiểm tra status vào `refreshMe()` (gọi ở mọi lần khởi động app) — thu hẹp cửa sổ rủi ro nhưng không chặn được request khác trong cùng phiên trước lần refresh tiếp theo |
| **Phương án đầy đủ** | (a) Tra `users.status` ở `authenticateToken` cho mọi request — đổi hiệu năng (thêm 1 query DB/request); hoặc (b) bảng blacklist/revocation token — cần migration + dọn token hết hạn định kỳ |
| **Độ phức tạp** | M |
| **Bằng chứng** | `docs/project-audit/acceptance/AUTH-T01-PERMISSION-FAIL-CLOSED.md` mục 4.2 và mục 4 (AUTH-T03) |
| **Decision memo (2026-07-07)** | [2026-07-07_auth-t02-t03-decision-memo.md](file:///f:/MiniERP/docs/decisions/2026-07-07_auth-t02-t03-decision-memo.md) — so sánh đầy đủ Phương án 1 (tra DB mỗi request) vs Phương án 2 (blacklist table). Khuyến nghị: **Phương án 1** — dự án chưa có hạ tầng cron cho việc cleanup blacklist, chi phí 1 query/request không đáng kể ở quy mô hiện tại. Chờ người phụ trách quyết định |

---

**PAY-PAYMENT-T01 đã DONE** (2026-07-07) — Thanh toán lương qua PostingEngine (Nợ 334/Có 111-112, TK do
kế toán chọn). Không tạo bảng "phiếu thanh toán" riêng — thêm cột thanh toán vào `pr_runs` (migration
018) vì `pr_runs` đã là chứng từ nguồn hợp lệ. Gộp theo từng TK 334 thực tế cấu hình cho từng nhân viên
(`hr_employees.tk_334`), không giả định 1 TK 334 duy nhất. Test: `testPayrollPayment.js` (19/19 PASS).
Biên bản: [PAY-REPORT-PAYMENT-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/PAY-REPORT-PAYMENT-T01.md).
Đã xóa khỏi backlog.

---

**PAY-REPORT-T01 đã DONE** (2026-07-07) — Báo cáo tổng hợp lương/BHXH theo tháng, tính hoàn toàn từ dữ
liệu có sẵn (`pr_run_lines`/`ins_run_lines`), không tạo bảng mới. GROUP BY theo bộ phận + theo loại bảo
hiểm. Test: `testPayrollMonthlyReport.js` (14/14 PASS). Biên bản: cùng file trên. Đã xóa khỏi backlog.

---

**DB-AUDIT-T01 đã DONE** (2026-07-07) — audit thuần đọc: 89 dòng `ct00.tk` rỗng/NULL (11 chứng từ:
4 PK1 + 7 BN1, toàn bộ dữ liệu kế thừa 2024-02→2024-11, kỳ đã khóa); phát hiện phụ 28 chứng từ có
`ngay_ct IS NULL` (rủi ro rộng hơn — "biến mất" khỏi báo cáo theo kỳ dù vẫn tính vào tổng TK); `ma_kh`
sạch hoàn toàn (0 mồ côi). Không sửa dữ liệu — cần xác nhận của kế toán trưởng trước khi remediate.
Biên bản: [DB-AUDIT-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/DB-AUDIT-T01.md).
`ACC-P1-01` (FK vật lý) vẫn ⏸ DEFERRED, chờ quyết định xử lý 11 chứng từ trên. Đã xóa khỏi backlog.

---

**G1-04-T01 đã DONE** (xác nhận lại 2026-07-07 — trạng thái PARTIAL cũ đã lỗi thời, không còn việc cần
làm). Rà soát toàn bộ: `grep "token="` trên `public/app.js` + `server.js` + toàn bộ `src/controllers/`
→ 0 kết quả. Mọi popup in (`openAuthPopup`) và tải Excel (`downloadAuthFile`) đều gửi token qua header
`Authorization`, không qua query string (`public/app.js` dòng 788-820, có ghi chú rõ lý do bảo mật).
`authenticateToken` (`src/middlewares/authMiddleware.js:11-14`) chỉ đọc từ header, có comment tường
minh "token trong URL bị lộ qua history/log". Đã xóa khỏi backlog.

---

## 🔵 P3 — Tiện ích / cải tiến

**DOC-TEST-COUNT-AUDIT-T01 đã DONE** (2026-07-09) — rà soát số bộ `npm test` đã báo sai trong các
acceptance/checkpoint cũ. Chỉ sửa tài liệu, không sửa `package.json`/code/test, không đổi kết luận
PASS/FAIL hay trạng thái DONE của bất kỳ ticket nào.

**Phương pháp:** `package.json` chỉ được commit tại vài thời điểm rời rạc (mọi ticket giữa các lần
commit đó là uncommitted, gộp chung) — không thể `git show` từng ticket riêng lẻ như dự tính ban đầu.
Thay vào đó: (1) lấy **6 mốc git-verified chắc chắn** bằng `git show <commit>:package.json` (`68f2529`=18,
`dd124aa`=19, `caf2a00`=21, `c471a0e`=22, `6ecf31f`=23, cộng thời điểm hiện tại đếm trực tiếp=38); (2)
với các ticket nằm GIỮA 2 mốc git, xác định chính xác **tên file test mới** ticket đó thêm (đọc trực
tiếp mục "File đã thay đổi" của từng acceptance doc — sự kiện có thể kiểm chứng, không suy đoán) rồi
cộng dồn từng bước 1; (3) đối chiếu kết quả với **3 điểm tự xác nhận độc lập** đã đếm trực tiếp trong
phiên này (36/37/38 cho SALE-QUOTE-T01/PAY-SLIP-T01/DB-FIELD-WIDTH-T01) — khớp tuyệt đối cả 3, xác nhận
phương pháp đúng.

**Kết quả:** lỗi lệch có thật, xuất hiện từ checkpoint 16 (AUTH-T01) trở đi, tăng dần theo từng lần ghi
chép không đếm lại (không phải 1 lần lệch +5 cố định) — từ +1 ở các checkpoint đầu, tăng lên +5 ở
`PUR-INV-MIN-T01`/`PUR-ALLOC-T01`/`SALE-DISC-T01`. Đã sửa **~35 vị trí trong 11 file**
(`CHECKPOINT.md` checkpoint 16-35, `PUR-INV-MIN-T01.md`, `PUR-ALLOC-T01.md`, `SALE-DISC-T01.md`,
`AUDIT-LIMIT-T01.md`, `AUTOMATION-BATCH-AB.md`, `BK-STMT-RECON-UI.md`, `G1-06-T01.md`, `G1-06-T02.md`,
`PAY-REPORT-PAYMENT-T01.md`, `RPT-B05-T01.md`, `SALES-INV-T01.md`, `AUTH-T01-PERMISSION-FAIL-CLOSED.md`,
`PAYROLL-INSURANCE-NAVIGATION.md`, `07-implementation-plan.md`, `11-blueprint-granular-status.md`,
`ACTIVE-BACKLOG.md`, `PROJECT_STATUS.md`). Mỗi chỗ sửa giữ nguyên số cũ trong ngoặc kèm ghi chú "đính
chính DOC-TEST-COUNT-AUDIT-T01" — không xóa lịch sử, chỉ bổ sung số đúng đối chiếu được.

**Giới hạn đã công bố rõ:** KHÔNG rà soát ngược trước checkpoint 16 (trước `AUTH-T01`) — các số liệu ở
đó (~10-18 bộ) nằm ngoài chuỗi mốc git-verified đã thiết lập trong ticket này; nếu cần, phải mở ticket
riêng kiểm tra thêm ~7 commit cũ hơn (`4b31265`, `f1f021d`, `38e2098`, `a2a1b8f`, `e557617`, `d39638c`,
`e84af6d`).

---

## 🟣 IFS-TT99-AUDIT-T01 — Giai đoạn 0 DONE, chờ quyết định Giai đoạn 1-6

Người phụ trách chỉ đạo đánh giá lại toàn bộ hệ thống theo Thông tư 99/2025/TT-BTC, dừng sửa vặt từng
màn — nhiều menu báo "Sắp có" (ví dụ `/cash/cash-reconcile`) là vấn đề phạm vi triển khai, không phải
lỗi UI đơn lẻ. Yêu cầu: rà soát 9 nhóm (Menu/API/DB/Hạch toán/Sổ chi tiết/Báo cáo/Phân quyền/Xuất-in/
Test), định nghĩa "hoàn thành" 10 tiêu chí, kế hoạch 6 giai đoạn.

**Giai đoạn 0 (audit + dọn menu) đã DONE (2026-07-09):**

- **Dữ liệu thật**: 250 menu (không phải 247 — 3 mục mới sau 2026-07-06), 72 `done` + 4 `partial` + 174
  `todo` (69.6%) = **30.4% dùng được**. Quỹ tiền mặt đúng 23% như người phụ trách nêu. 3 phân hệ 0%: Chi
  phí-giá vốn, Thuế, Ngân sách & QTTC (51 menu).
- **Sửa nguyên nhân gốc "Sắp có"**: `SHOW_DEVELOPMENT_FEATURES` (`public/navigationConfig.js`) đổi mặc
  định `true`→`false` — 174 menu `todo` nay ẩn hẳn khỏi sidebar; 4 menu `partial` (có nội dung thật)
  không bị ẩn, tự nhãn "Đang hoàn thiện". Xác nhận Playwright thật: 0 badge "Sắp có" còn lại, 0 console
  error. `testNavT04ViewLoaders.js` cập nhật khớp hành vi mới, 32/32 PASS.
- **5 khoảng trống hạ tầng dùng chung** phát hiện qua kiểm tra chéo (không audit lặp từng module): khóa
  kỳ kế toán không thực thi ở `voucherService.js`/`closingEntryService.js`/`bankService.js` (ghi
  `IFS-P0-1` ở mục P0 phía trên), xuất Excel/PDF chỉ 2/72 mục, in chỉ 5 chứng từ cũ + UNC + phiếu lương,
  vòng đời 5 trạng thái chỉ có ở UNC, phân quyền chi tiết theo hành động chỉ có ở `jv`.
- Regenerate `NAVIGATION-MATRIX.md` (lỗi thời từ 2026-07-06). Biên bản đầy đủ:
  [ifs-tt99-status-audit.md](file:///f:/MiniERP/docs/project-audit/ifs-tt99-status-audit.md) — bảng 16
  phân hệ, rubric 10 tiêu chí, P0/P1/P2, kế hoạch Giai đoạn 1-6 hiệu chỉnh theo thực trạng.

**Cập nhật 2026-07-09 — người phụ trách đã chốt toàn bộ quyết định:** Ưu tiên 0 = sửa `IFS-P0-1`
trước tất cả (✅ DONE, xem trên); Giai đoạn 1 = lõi kế toán dùng chung (khóa kỳ ✅, vòng đời 5
trạng thái, phân quyền chi tiết theo hành động, audit log tập trung — còn lại); Giai đoạn 2 =
gộp Quỹ tiền mặt + Ngân hàng (ưu tiên sớm, dùng hằng ngày); Giai đoạn 3 = Công nợ AR/AP; Giai
đoạn 4 = Mua/Bán/Kho/Giá vốn; Giai đoạn 5 = Báo cáo; Giai đoạn 6 = Thuế (đưa vào roadmap, làm
sau khi mua/bán/tiền/công nợ ổn định) + Ngân sách&QTTC (đưa vào roadmap, không ưu tiên trước lõi
— chỉ cần chuẩn bị sẵn dimension). Tạm ứng/Hoàn ứng: làm phạm vi cơ bản (đề nghị/chi/theo dõi
công nợ NV/hoàn ứng/thu-chi thêm/báo cáo số dư) ở giai đoạn đầu, hoãn phần phức tạp (công tác
phí, hạn mức theo chức danh, duyệt nhiều cấp, mobile claim). Export/in/phân quyền/audit log: làm
tập trung 1 lần ở hạ tầng dùng chung, không rải rác từng module.

**Ticket tiếp theo đã chốt:** `IFS-G1-VOUCHER-LIFECYCLE-T01` (vòng đời 5 trạng thái) →
`IFS-G1-ACTION-PERMISSION-T01` (phân quyền chi tiết) → `IFS-G1-AUDIT-LOG-T01` (audit log tập
trung) → `IFS-G1-EXPORT-PRINT-FOUNDATION-T01` (hạ tầng export/in dùng chung) →
`IFS-G2-CASH-BANK-REAL-WORKFLOW-T01` (Giai đoạn 2). Tiêu chí nghiệm thu từ nay theo 9 mục người
phụ trách nêu (đúng nghiệp vụ kế toán, không phá khóa kỳ, không lệch sổ chi tiết/sổ cái, không
ghi sổ sai kỳ, không sửa trực tiếp chứng từ đã ghi sổ, có phân quyền hành động, có audit log, có
in/xuất được, có test đối chiếu số liệu thật) — không còn chỉ "menu hiện được"/"test pass".

**Khoản nợ kỹ thuật Giai đoạn 1 (phát hiện từ `IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01` bổ sung
2026-07-09):** guard khóa kỳ (`assertPeriodOpen()`) của PK1/PT1/PC1/BC1/BN1 hiện đặt ở tầng
**controller** (`voucherController.js`), khác với UNC/kết chuyển/10 service khác đã đúng hướng đặt
ở **service**. Rủi ro tiềm ẩn (chưa xảy ra thật, đã grep xác nhận chưa có chỗ nào gọi tắt): nếu
sau này có code nội bộ import thẳng `VoucherService.postVoucher()`/`unpostVoucher()` bỏ qua
controller, sẽ bypass được khóa kỳ. Cần chuyển guard xuống `VoucherService` trước khi đóng Giai
đoạn 1 — controller chỉ nên nhận request/trả response, service mới là nơi bảo vệ nghiệp vụ (đúng
quan điểm người phụ trách nêu). Xem
[acceptance/IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01.md)
mục 10.

---

## 🟣 IFS-G1-VOUCHER-LIFECYCLE-T01 đã DONE (2026-07-09)

Phê duyệt A2 (giữ `status CHAR(1)`, thêm `1`=Chờ duyệt/`3`=Đã duyệt/`4`=Đã hủy) + B (cấu hình
bắt buộc duyệt theo `ma_ct`, default công ty, tái dùng `company_settings`) + C (Nháp xóa vật lý
chỉ khi đủ 4 điều kiện — chưa gửi duyệt/chưa ghi sổ/không bút toán/không bị tham chiếu — không
đủ thì chuyển "Đã hủy").

**Migration 027** (đã chạy): CHECK constraint mới trên 5 bảng `ph11/ph41/ph46/ph51/ph56.status`;
seed `require_approval_default='false'`. Khảo sát trước khi chạy đính chính con số "20 file dùng
status='0'/'2'" từ ticket trước — chỉ 2 file thật (`voucherController.js`/`voucherService.js`),
18 còn lại là bảng khác dùng chung quy ước (`ct00`/`acc_events`/`fa_dep_schedules`/`ins_runs`/
`pr_runs`/`dmtk.tk_status`).

**Đã sửa:** `src/constants/voucherStatus.js` (mới), `voucherService.js` (`resolveRequireApproval()`),
`voucherController.js` (3 handler mới submit/approve/return-to-draft, `deleteVoucher` áp 4 điều
kiện, `postVoucher`/`batchPostVouchers` theo `canPost()`), `server.js` (3 route, dùng đúng
vocabulary quyền có sẵn — không thêm action lạ, tránh lặp lỗ hổng fail-open kiểu AUTH-T01),
`app.js`/`style.css` (hiện đúng nút/badge theo 5 trạng thái).

**Test:** `testVoucherLifecycle.js` (mới, 37/37 PASS, đủ 12 tiêu chí × 2 chế độ, gọi thẳng API),
cộng UI smoke test (script tạm, 5/5 PASS). 2 test cũ (`testStability.js`,
`testAccountingCoreFixes.js`) sửa cleanup dùng SQL trực tiếp — giả định cũ "xóa=xóa vật lý hẳn"
nay sai vì chứng từ đã từng ghi sổ chuyển "Đã hủy" thay vì mất hẳn (đúng Quyết định C, không
phải lỗi mới). `npm test` 40 bộ — PASS 100%, chạy liền mạch, `EXIT_CODE=0`. Biên bản:
[acceptance/IFS-G1-VOUCHER-LIFECYCLE-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/IFS-G1-VOUCHER-LIFECYCLE-T01.md).

**Nợ kỹ thuật cộng dồn Giai đoạn 1** (chưa xử lý, để dồn 1 lần trước khi đóng Giai đoạn 1): guard
khóa kỳ + guard vòng đời của PK1/PT1/PC1/BC1/BN1 đều đang ở tầng controller, nên chuyển xuống
`VoucherService` cùng lúc.

**Tiếp theo theo đúng thứ tự đã chốt:** `IFS-G1-ACTION-PERMISSION-T01` (phân quyền chi tiết theo
hành động).

---

## 🟣 IFS-G1-ACTION-PERMISSION-T01 đã DONE (2026-07-09)

Khảo sát phát hiện `jv.update` là quyền "chết" (có trong DB từ trước, route PUT dùng chung
`jv.create`, chưa từng được kiểm tra) và nhóm `cash`/`bank` chỉ có `view`/`create` — mọi hành
động khác dùng chung `create`, nghĩa là sau ticket vòng đời trước, ai tạo được phiếu cũng tự
duyệt/tự hủy được, không phân tách nhiệm vụ (khác PK1 vốn đã có `jv.approve`/`jv.cancel` riêng).

Xác nhận qua `AskUserQuestion`: gán `approve`/`cancel` mặc định chỉ cho Kế toán trưởng + Quản
trị hệ thống (mirror `jv`); Kế toán viên chỉ nhận `update`/`delete`; Thủ quỹ không đổi.

**Migration 028** (đã chạy): seed 8 permission mới (`cash`/`bank` × `update/delete/approve/
cancel`) + gán ngay cho role trong cùng migration (tránh khóa nhầm quyền đang dùng khi deploy).

**Đã sửa:** `authMiddleware.js` (`requireVoucherPermission()` mirror đủ 6 action cho cả 3 nhóm
jv/cash/bank, thêm action `update` tách khỏi `write`), `server.js` (route PUT đổi
`'write'`→`'update'`). Không đổi UI (nút vốn chỉ lọc theo trạng thái, không theo quyền).

**Test:** `testActionPermission.js` (mới, 24/24 PASS — ma trận role×action + kịch bản thu
hồi/khôi phục `jv.update` thật qua SQL). `npm test` 41 bộ — PASS 100%, `EXIT_CODE=0`. Biên bản:
[acceptance/IFS-G1-ACTION-PERMISSION-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/IFS-G1-ACTION-PERMISSION-T01.md).

**Phản hồi người phụ trách (2026-07-09): Accepted, kèm 2 điều kiện ghi backlog** (không chặn
ticket, backend/API permission đã đạt đủ):

1. **`IFS-G1-UI-PERMISSION-VISIBILITY-T01` (P1, mới)** — UI hiện đang chỉ ẩn/hiện nút theo trạng
   thái chứng từ, không theo quyền của user. Người phụ trách yêu cầu: UI chỉ hiển thị nút phù hợp
   với quyền của user (ẩn/disable nếu không có quyền), backend vẫn là lớp bảo vệ cuối cùng, không
   được chỉ dựa vào UI để kiểm soát quyền. Chưa cần làm ngay trong Giai đoạn 1, nhưng phải có
   trong backlog.
2. **Roadmap kiểm soát nội bộ nâng cao** (chưa bắt buộc, ghi nhận cho vòng sau) — người tạo chứng
   từ không được tự duyệt chứng từ do mình tạo (hiện mới tách theo role, chưa theo từng chứng từ
   cụ thể); người duyệt không nên là người ghi sổ nếu bật kiểm soát chặt; admin override phải có
   audit log rõ ràng; nếu cho phép tự duyệt (doanh nghiệp nhỏ) thì phải là cấu hình, không
   hard-code.

**Tiếp theo theo đúng thứ tự đã chốt:** `IFS-G1-AUDIT-LOG-T01` (audit log tập trung).

---

## 🟣 IFS-G1-AUDIT-LOG-T01 đã DONE (2026-07-09)

Khảo sát đính chính giả định gốc của ticket ("audit log rải rác, cần xây service dùng chung") —
thực tế `logAudit()` (`src/utils/logger.js`) đã là 1 service tập trung, dùng ở ~20 controller,
10.349 dòng log thật. Xác nhận qua `AskUserQuestion`: thêm cột `user_agent`+`note` (migration 029);
mở rộng `logAudit()` hiện có (thêm 2 tham số tùy chọn) thay vì viết lại ~100 chỗ gọi sang
`auditLogService.record({...})`.

**3 lỗ hổng thật đã sửa:** (1) `postVoucher`/`unpostVoucher`/`batchPostVouchers` hard-code
old_values status sai (luôn `'0'`/`'2'`, sai khi ghi sổ từ "Đã duyệt") — nay dùng `header.status`
thật; (2) UNC không log old_values (luôn `null`) — `uncService.js` trả kèm dữ liệu cũ đã tự fetch
sẵn cho controller dùng; (3) `updateVoucher`/`deleteVoucher` trước đây chỉ SELECT 3-4 cột
(status/user_id/ngay_ct) làm old_values — đổi sang `SELECT *` để log đủ số tiền/diễn giải thật,
không chỉ trạng thái.

**Test:** `testAuditLog.js` (mới, 39/39 PASS) — đối chiếu trực tiếp `audit_logs` cho đủ vòng đời
PK1 (create/update/submit/approve/return-to-draft/post/unpost/cancel) + UNC, xác nhận không ghi
log khi bị chặn quyền (403) hoặc lỗi nghiệp vụ (400). `npm test` 42 bộ — PASS 100%. Biên bản:
[acceptance/IFS-G1-AUDIT-LOG-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/IFS-G1-AUDIT-LOG-T01.md).

**Phát hiện phụ, ghi ticket mới `ACC-PAGINATION-TIEBREAK-T01` (P2, không thuộc phạm vi ticket
này):** `testLimitTruncationAudit.js` phát hiện `getVouchers()` (`ORDER BY ngay_ct DESC, so_ct
DESC`) không đảm bảo thứ tự ổn định tuyệt đối khi nhiều dòng trùng cả 2 cột — phân trang qua
nhiều lần gọi API riêng biệt có thể trả tập hợp khác 1 lần tải lớn dù tổng số dòng khớp và không
trùng lặp trong nội bộ mỗi lần gọi. **Đã xác minh bằng `git stash`**: lỗi có sẵn trên code đã
commit trước ticket này, không phải do `IFS-G1-AUDIT-LOG-T01` gây ra.

**Tiếp theo theo đúng thứ tự đã chốt:** `IFS-G1-EXPORT-PRINT-FOUNDATION-T01` (hạ tầng export/in
dùng chung).

---

**G1-06-T01 đã DONE** (2026-07-07) — Component `createAsyncSearchSelect()` dùng chung (tìm kiếm phía
server, debounce, chống race condition, bàn phím, loading/rỗng/lỗi quyền). Áp dụng cho: Hóa đơn bán
hàng (KH + 3 TK), Điều chỉnh công (nhân viên, chỉ NV đang làm), UNC (đối tác — **sửa 1 lỗi thật**: preload
cũ `/partners?limit=500` bỏ sót 73% trong 1869 KH thật, nay tìm kiếm server không giới hạn). Thêm
`search` cho `GET /api/v1/bank-accounts` (trước đây chỉ có status/branch). Test:
`testG106SearchableDropdown.js` (14/14 PASS). Biên bản:
[G1-06-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/G1-06-T01.md).
**Còn lại (ghi ticket mới G1-06-T02, P3):** form chứng từ PK1/PT1/PC1/BC1/BN1 (bảng dòng động, rủi ro
hồi quy cao — không sửa vội) và TK Nợ/TK ngân hàng trong UNC (đã hoạt động đúng qua client-filter, chỉ
là chưa nhất quán, không phải lỗi). Hàng hóa/Dự án/Hợp đồng: `NOT_IN_SCOPE` — không tồn tại module/dữ
liệu nào trong MiniERP hiện tại. Đã xóa khỏi backlog TODO.

---

### BLUEPRINT-MUA — Blueprint phân hệ Mua hàng

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | BLUEPRINT-MUA |
| **Ưu tiên** | P2 |
| **Trạng thái** | 🔴 BLOCKED (chờ khảo sát nghiệp vụ) — **chỉ áp dụng cho PO/GRN/Trả hàng NCC**, xem phân loại chi tiết bên dưới |
| **Phạm vi** | Tài liệu luồng chứng từ (PR→PO→GRN→Invoice); trạng thái; bảng DB; hạch toán từng bước; báo cáo |
| **Ghi chú** | Không viết code trước khi Blueprint ký duyệt. Trạng thái BLOCKED chung này KHÔNG còn là mô tả đầy đủ — xem `docs/project-audit/11-blueprint-granular-status.md` mục 1 cho phân loại theo từng chức năng con (một số đã `READY_TO_IMPLEMENT`/DONE, một số chỉ `NEEDS_CLARIFICATION`) |

---

### BLUEPRINT-BAN — Blueprint phân hệ Bán hàng

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | BLUEPRINT-BAN |
| **Ưu tiên** | P2 |
| **Trạng thái** | 🔴 BLOCKED — **chỉ áp dụng cho SO/Delivery/Xuất kho/giá vốn/Trả hàng**, xem phân loại chi tiết bên dưới |
| **Phạm vi** | SO→Delivery→Invoice→AR; giá vốn FIFO/AVG; hạch toán |
| **Ghi chú** | Xem `docs/project-audit/11-blueprint-granular-status.md` mục 2 cho phân loại theo từng chức năng con |

---

### Quyết định nghiệp vụ 2026-07-08 — đóng NEEDS_CLARIFICATION cho 5 chức năng Mua/Bán hàng

Người phụ trách nghiệp vụ đã trả lời đầy đủ `SALES-PURCHASE-CLARIFICATION.md` — xem toàn văn quyết định
tại [2026-07-08_sales-purchase-scope-decision.md](file:///f:/MiniERP/docs/decisions/2026-07-08_sales-purchase-scope-decision.md).
4 mục chuyển `READY_FOR_IMPLEMENTATION` (ticket kỹ thuật bên dưới, theo đúng thứ tự ưu tiên đã chốt), 1
mục (Đề nghị mua hàng) chuyển `DEFERRED_BY_BUSINESS_DECISION` — không còn mục nào `NEEDS_CLARIFICATION`.

**Nguyên tắc kỹ thuật bắt buộc cho cả 4 ticket** (đầy đủ tại quyết định mục 7 — không lặp lại trong từng
ticket): không sửa/xóa chứng từ `POSTED`; mọi ghi sổ/đảo bút toán qua `PostingEngine` trong transaction;
idempotent, chống double-post; không ghi sổ vào kỳ khóa; có audit log; không preload danh mục bằng limit
cứng (đúng bài học `AUDIT-LIMIT-T01`); tìm kiếm/lọc/phân trang ở server; báo cáo dùng tổng số backend;
migration có rollback; không tự sửa dữ liệu legacy; test bắt buộc: vượt 1 trang phân trang, ghi sổ lặp,
đảo + ghi sổ lại, kỳ khóa, đối chiếu sổ chi tiết ↔ sổ cái.

---

### PUR-INV-MIN-T01 — Hóa đơn mua hàng (phạm vi tối thiểu) ✅ DONE (2026-07-08)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | PUR-INV-MIN-T01 |
| **Ưu tiên** | P2 — thứ tự triển khai #1/4 |
| **Trạng thái** | ✅ DONE — backend + UI đầy đủ, test PASS, kiểm chứng UI thật (Playwright) PASS |
| **Phạm vi** | Header (NCC, số HĐ NCC, ngày HĐ, ngày hạch toán, hạn TT, loại tiền/tỷ giá, kho nhận, dự án/BP) + dòng chi tiết (`STOCK`/`EXPENSE_SERVICE`, SL, đơn giá, thuế suất, tiền thuế, TK hàng/chi phí, TK công nợ). Mã chứng từ `HDM1`. Trạng thái `DRAFT→CONFIRMED→POSTED→REVERSED` (+`CANCELLED` khi chưa ghi sổ; **`REVERSED` là trạng thái TERMINAL — khác `sales_invoices`, không quay lại `CONFIRMED`, không cho ghi sổ lại, sửa sau ghi sổ phải lập chứng từ mới**) |
| **Phiếu nhập / tồn kho** | Đã xác nhận qua `AskUserQuestion`: dòng `STOCK` sinh đúng 1 `goods_receipts`/`goods_receipt_lines` + cộng dồn `inventory_balances` (CƠ BẢN — chỉ số lượng, không FIFO/AVCO/giá vốn, không xuất kho — chờ Blueprint Kho). Hủy ghi sổ trừ lại đúng số lượng đã cộng; phiếu nhập KHÔNG bị xóa (bằng chứng lịch sử, cùng nguyên tắc `ct00`/`ct00history`) |
| **Phụ thuộc** | Không phụ thuộc ticket khác. `PUR-ALLOC-T01` phụ thuộc ngược lại vào ticket này — **nay đã sẵn sàng bắt đầu** |
| **Phát sinh ngoài phạm vi ban đầu** | Test phát hiện `ct00`/`acc_events`.`ma_ct` là CHAR(3)/VARCHAR(3) cứng toàn hệ thống — mã `HDM1` (4 ký tự) không ghi được. Người phụ trách dự án chọn mở rộng cột (migration 020: `ma_ct`→VARCHAR(10), `stt_rec`→VARCHAR(20) trên cả `ct00`/`ct00history`/`acc_events`) thay vì rút ngắn mã. Kèm sửa bug `postingEngine.js:nextSttRec()` (cắt chuỗi hardcode giả định ma_ct luôn 3 ký tự). Xem `acceptance/PUR-INV-MIN-T01.md` |
| **Tiêu chí nghiệm thu** | Tạo/sửa/hủy hóa đơn ở `DRAFT`; `CONFIRMED` không đổi sổ cái; `POSTED` phát sinh đúng bút toán qua `PostingEngine`, không sửa được sau khi `POSTED`; dòng `STOCK` tạo đúng 1 phiếu nhập liên kết (không tạo trùng) + cộng đúng tồn kho; dòng `EXPENSE_SERVICE` không đụng kho/phiếu nhập; chặn ghi sổ vào kỳ khóa; test đảo (`REVERSED`, terminal — không cho ghi sổ/xác nhận/hủy ghi sổ/hủy lại) + trừ lại đúng tồn kho; test ghi sổ lặp bị chặn (idempotent); đối chiếu sổ chi tiết (`ct00`) ↔ từng TK cân đối; phân trang >1 trang — **tất cả 31 kịch bản PASS, `npm test` 33 bộ không hồi quy** (đính chính DOC-TEST-COUNT-AUDIT-T01, gốc ghi nhầm 38) |
| **Quyết định tham chiếu** | `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 2 |
| **Biên bản nghiệm thu** | [PUR-INV-MIN-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/PUR-INV-MIN-T01.md) |

---

### PUR-ALLOC-T01 — Phân bổ chi phí mua hàng ✅ DONE (2026-07-08)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | PUR-ALLOC-T01 |
| **Ưu tiên** | P2 — thứ tự triển khai #2/4 |
| **Trạng thái** | ✅ DONE — backend + UI đầy đủ, cả 3 trường hợp R/Q/S, test PASS, kiểm chứng UI thật PASS |
| **Phạm vi** | Phân bổ chi phí Nhóm 1 (cộng vào giá hàng nhập: vận chuyển, bốc xếp, bảo hiểm, kiểm định...) đến từng phiếu nhập/lô/mặt hàng — theo tiêu thức giá trị hàng nhập (mặc định), số lượng, khối lượng, thể tích, hoặc thủ công. Mã chứng từ `PBCTMH1`. Trạng thái `DRAFT→CALCULATED→POSTED→REVERSED` (REVERSED terminal, cùng nguyên tắc `HDM1`) |
| **3 trường hợp R/Q/S** | Đã xác nhận qua quyết định bổ sung: **bắt buộc đầy đủ cả 3** — còn nguyên (100% vào 156-nhóm), bán một phần (chia theo R/Q giữa 156-nhóm và 632), bán hết (100% vào 632). `S` (đã tiêu thụ) đọc từ ledger `inventory_issue_allocations`, không bao giờ ước lượng từ `inventory_balances` gộp |
| **source_mode** | Chỉ hỗ trợ `DIRECT` (chi phí CHƯA ghi sổ ở đâu khác — khóa cứng bằng CHECK constraint DB). `REALLOCATION` (chi phí đã ghi ở TK chờ phân bổ/trung gian như 242/154) là ticket sau — phát hiện qua review, sửa trước khi triển khai để tránh ghi trùng công nợ/tiền |
| **Ledger truy vết** | Bảng mới `inventory_issue_allocations` (chuyển động `ISSUE_SALE`/`ISSUE_INTERNAL`/`TRANSFER`/`RETURN`/`REVERSAL`) — `goods_receipt_lines.so_luong_da_xuat` chỉ còn là CACHE, luôn đối chiếu với ledger, chặn ghi sổ nếu lệch. KHÔNG PHẢI tính năng Xuất kho đầy đủ (vẫn `BLOCKED`, chờ khảo sát NPL) — cơ chế tối thiểu phục vụ riêng ticket này |
| **Phụ thuộc** | `PUR-INV-MIN-T01` (đã DONE) |
| **Tiêu chí nghiệm thu** | Tổng tiền phân bổ luôn bằng đúng tổng chi phí gốc (làm tròn dồn về dòng cuối); không phân bổ vượt tổng chi phí; không phân bổ cho phiếu nhập thuộc hóa đơn đã đảo; chạy lại tính toán không tạo bản ghi trùng; ghi sổ idempotent; đảo chứng từ hoàn nguyên đúng phần đã điều chỉnh (không đụng tồn kho vật lý); chặn kỳ khóa; DIRECT ghi đúng 1 TK Có (331/111/112); cache lệch ledger bị chặn — **tất cả 31 kịch bản PASS, `npm test` 34 bộ không hồi quy** (đính chính DOC-TEST-COUNT-AUDIT-T01, gốc ghi nhầm 39) |
| **Quyết định tham chiếu** | `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 5 + quyết định xác nhận/chỉnh sửa 2026-07-08 |
| **Biên bản nghiệm thu** | [PUR-ALLOC-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/PUR-ALLOC-T01.md) |

---

### SALE-DISC-T01 — Giảm giá sau bán

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | SALE-DISC-T01 |
| **Ưu tiên** | P2 — thứ tự triển khai #3/4 |
| **Trạng thái** | ✅ DONE (2026-07-09) — backend + UI đầy đủ, test PASS, kiểm chứng UI thật PASS |
| **Phạm vi** | Hóa đơn `sales_invoices` chưa `posted`: sửa trực tiếp qua `updateInvoice()` có sẵn (không cần chứng từ riêng). Hóa đơn đã `posted`: chứng từ điều chỉnh riêng `sales_discounts`/`sales_discount_lines` (mã `GGHB1`), liên kết hóa đơn gốc theo từng dòng, KHÔNG sửa/mở khóa hóa đơn gốc, KHÔNG xóa bút toán gốc. Thuế suất gốc lưu theo TỪNG DÒNG (kế toán xác nhận, không tự suy đoán). Hạch toán: Nợ 511 + Nợ 3331 / Có 131,111,112. Trạng thái `DRAFT→CONFIRMED→POSTED→REVERSED` (REVERSED terminal, cùng nguyên tắc `HDM1`/`PBCTMH1`) |
| **Giá trị còn có thể giảm** | Tính ĐỘNG từ `SUM(sales_discount_lines` của các `sales_discounts` đã `POSTED)` — không thêm cột lũy kế vào `sales_invoices` (giữ đúng "không sửa trực tiếp hóa đơn gốc"). Chứng từ `REVERSED` không tính vào lũy kế (đã xác nhận qua test) |
| **Phụ thuộc** | Không (độc lập với `PUR-INV-MIN-T01`/`PUR-ALLOC-T01`) |
| **Tiêu chí nghiệm thu** | Hóa đơn gốc `posted` không bị sửa bởi thao tác giảm giá (xác nhận `ct00` bút toán gốc không đổi, kể cả sau khi hủy ghi sổ chứng từ giảm giá); bút toán điều chỉnh mới cân đối, đúng TK theo quyết định; chặn giảm giá hóa đơn chưa `posted`; chặn giảm vượt giá trị còn lại (tính lũy kế đúng qua nhiều lần giảm, kể cả sau khi 1 chứng từ bị đảo); 1 chứng từ giảm giá cho nhiều hóa đơn khác nhau; thuế suất gốc lưu đúng theo dòng; chặn kỳ khóa — **tất cả 24 kịch bản PASS, `npm test` 35 bộ không hồi quy** (đính chính DOC-TEST-COUNT-AUDIT-T01, gốc ghi nhầm 40) |
| **Quyết định tham chiếu** | `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 4 |
| **Biên bản nghiệm thu** | [SALE-DISC-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/SALE-DISC-T01.md) |

---

### SALE-QUOTE-T01 — Báo giá bán hàng

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | SALE-QUOTE-T01 |
| **Ưu tiên** | P3 — thứ tự triển khai #4/4 |
| **Trạng thái** | ✅ DONE (2026-07-09) — backend + UI đầy đủ, test PASS, kiểm chứng UI thật PASS |
| **Phạm vi** | Bảng độc lập mới `sales_quotes`/`sales_quote_lines`, có dòng chi tiết (mã hàng — trường TỰ DO vì chưa có master data hàng hóa, cho phép NULL —, tên hàng/dịch vụ bắt buộc, ĐVT, SL, đơn giá, chiết khấu, thuế suất **tham khảo**, thành tiền server tính, ghi chú). `ma_kh` bắt buộc tồn tại trong `dmkh` (nhất quán các chứng từ khác). Trạng thái `DRAFT→SENT→ACCEPTED/REJECTED/EXPIRED→CONVERTED`. **Không hạch toán** — không `PostingEngine`/`posting_rules`/`dmct`, không đụng `ct00` |
| **Vòng đời (2 quy tắc tự đặt ra)** | (1) Chỉ sửa/xóa được khi còn `DRAFT` — `SENT` coi như đã phát hành. (2) `ACCEPTED`/`REJECTED`/`EXPIRED` là TERMINAL CHÉO NHAU — không tự chuyển qua lại, sai thì lập báo giá mới |
| **Chuyển đổi** | `CONVERTED` chỉ từ `ACCEPTED`, chỉ 1 lần (`converted_invoice_id` khóa trùng). Tái dùng `salesInvoiceService.createInvoice()` có sẵn (patch thêm tham số tùy chọn `externalTx` để atomic với việc khóa chuyển đổi trùng) — tạo `sales_invoices` **draft** mới (snapshot, không liên kết động), không thêm cột nào vào `sales_invoices` đã duyệt trước đó |
| **Phụ thuộc** | Không |
| **Tiêu chí nghiệm thu** | CRUD chỉ ở `DRAFT`; chuyển trạng thái đúng vòng đời (kể cả chặn lateral giữa accepted/rejected/expired); 0 bút toán phát sinh trong toàn bộ vòng đời (xác nhận trực tiếp: 0 dòng `posting_rules`, 0 dòng `acc_events.source_module='SALES_QUOTE'`); chặn chuyển đổi trùng, không tạo hóa đơn thừa; snapshot xác nhận không liên kết động; `is_overdue` tính đúng; không bị chặn bởi kỳ khóa (không hạch toán); phân trang/tìm kiếm/permission — **tất cả 28 kịch bản PASS, `npm test` 36 bộ không hồi quy** |
| **Quyết định tham chiếu** | `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 3 |
| **Biên bản nghiệm thu** | [SALE-QUOTE-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/SALE-QUOTE-T01.md) |

---

### PUR-REQ — Đề nghị mua hàng (hoãn triển khai)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | PUR-REQ |
| **Trạng thái** | ⏸️ DEFERRED_BY_BUSINESS_DECISION — không triển khai giai đoạn hiện tại |
| **Quyết định tham chiếu** | `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 1 — nếu triển khai sau này: 1 cấp duyệt, không hạch toán, không đổi tồn kho, `DRAFT→SUBMITTED→APPROVED/REJECTED→CONVERTED/CANCELLED` |

---

### BLUEPRINT-KHO — Blueprint phân hệ Kho

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | BLUEPRINT-KHO |
| **Ưu tiên** | P2 |
| **Trạng thái** | 🔴 BLOCKED |
| **Phụ thuộc** | Cần chốt phương pháp tính giá xuất kho (FIFO/AVCO/Đích danh) trước khi thiết kế |

---

### BLUEPRINT-SX — Blueprint phân hệ Sản xuất/Giá thành

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | BLUEPRINT-SX |
| **Ưu tiên** | P3 |
| **Trạng thái** | 🔴 BLOCKED |
| **Phụ thuộc** | BLUEPRINT-KHO phải xong trước |

---

**G1-06-T02 đã DONE** (2026-07-08, phạm vi thu hẹp có chủ đích) — audit lại trước khi code
phát hiện `.row-kh`/`v-head-kh` (đối tác) dùng preload `/api/v1/partners?limit=200`, trong
khi `dmkh` có 1869 dòng — **bỏ sót 89% đối tác**, nặng hơn cả lỗi UNC đã sửa ở G1-06-T01
(73%). Đã sửa: xóa preload, đổi sang `createAsyncSearchSelect()` cho cả header (PT1/PC1/BC1/
BN1) và dòng chi tiết động (cả 5 loại chứng từ, sinh id duy nhất theo `rowSeq` cho mỗi dòng).
**Không đổi** `.row-tk`/`v-head-tk` (TK kế toán) và 2 trường TK trong UNC — xác nhận không có
lỗi giới hạn dòng, đổi thêm chỉ tăng rủi ro hồi quy trên form dùng nhiều nhất hệ thống mà
không sửa được gì. **Lỗi phát sinh trong lúc code, đã tự phát hiện qua `npm test`**: JOIN
`dmkh` ban đầu viết vô điều kiện cho mọi loại chứng từ ở header, làm `testStability.js` FAIL
(PK1 GET trả 500) — `ph11` (header PK1) không có cột `ma_kh` (đúng bản chất PK1 không có đối
tác cố định ở header); sửa JOIN header chỉ áp dụng khi `type !== 'PK1'`. Test:
`testG106T02.js` mới (9/9 PASS) + kiểm chứng UI thật bằng Playwright thủ công (11/11 PASS).
`npm test` 35 bộ — không hồi quy. Biên bản:
[G1-06-T02.md](file:///f:/MiniERP/docs/project-audit/acceptance/G1-06-T02.md). Đã xóa khỏi
backlog.

---

**AUDIT-LIMIT-T01 đã DONE** (2026-07-08) — sau khi phát hiện cùng lớp lỗi "preload limit cứng
rồi lọc client" 2 lần liên tiếp (UNC ở G1-06-T01, form chứng từ ở G1-06-T02), chủ động rà
soát toàn bộ `public/app.js` tìm thêm. Phát hiện 2 lỗi thật khác: (1) **Đối Chiếu & Khóa Sổ**
hiển thị "Số dòng bút toán" = độ dài mảng bị giới hạn `limit=100` thay vì tổng số thật (kỳ
2026 có 2944 dòng, hiển thị tối đa 100 — sai ~29 lần, ngay trước khi kế toán quyết định khóa
sổ; quyết định "Sẵn sàng khóa sổ" tính từ API khác không bị ảnh hưởng, chỉ dòng thông tin
hiển thị sai); (2) **Ghi sổ hàng loạt** lọc "chưa ghi sổ" ở client trên 200 dòng mới nhất
theo ngày — 2 chứng từ nháp PK1 có thật (APK10044663 - 2024, APK10011422 - 2023) từng ở vị
trí #17124/#35038 trong 41021 dòng, biến mất vĩnh viễn khỏi công cụ ghi sổ hàng loạt. Sửa:
dùng `meta.total` có sẵn từ backend cho (1); thêm tham số `excludeStatus` lọc server-side
trước OFFSET/LIMIT cho (2) — giữ đúng ngữ nghĩa cũ ("khác status 2, kể cả NULL"), không tự
suy đoán thêm về ý nghĩa dữ liệu NULL. Đã kiểm tra và loại trừ 4 chỗ preload khác (bank
statements, reversal-history, unposted/approval-pending vouchers, các view có phân trang đầy
đủ) — xác nhận không phải lỗi. Test: `testLimitTruncationAudit.js` mới (8/8 PASS) + kiểm
chứng UI thật (3/3 PASS). `npm test` 32 bộ — không hồi quy (đính chính DOC-TEST-COUNT-AUDIT-T01, gốc ghi nhầm 36). Biên bản:
[AUDIT-LIMIT-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/AUDIT-LIMIT-T01.md).

---

**PUR-INV-MIN-T01 đã DONE** (2026-07-08) — chức năng kế toán đầu tiên triển khai sau quyết định nghiệp
vụ 2026-07-08. Migration 019: `purchase_invoices`/`purchase_invoice_lines` (header + dòng `STOCK`/
`EXPENSE_SERVICE`) + `goods_receipts`/`goods_receipt_lines` (phiếu nhập tối thiểu) + `inventory_balances`
(tồn kho cơ bản — chỉ số lượng, quyết định qua `AskUserQuestion`); posting rule `PURCHASE_INV_POST`; mã
ct `HDM1`. Backend: `purchaseInvoiceService.js`/`Controller` (CRUD + confirm tự động hạch toán + post/
unpost qua `PostingEngine`, cùng mẫu tự động hóa `SALES-INV-T01`) + bổ sung `PURCHASE_INVOICE` vào
Exception Center (thiếu sót phát hiện khi viết test — sales invoice đã có, purchase invoice ban đầu
chưa). UI: menu "Hóa đơn mua hàng cần hạch toán" (`ap-invoice`, đã có sẵn khung placeholder từ trước,
nay kích hoạt), danh sách + modal tạo/sửa với bảng dòng động (thêm/xóa dòng, tính thành tiền trực tiếp,
3 dropdown tìm kiếm TK Nợ/Thuế/Có mỗi dòng + dropdown NCC/Kho ở header — cùng mẫu `createAsyncSearchSelect`
đã sửa ở G1-06-T02).

**Phát hiện quan trọng khi test (không phải bug tự tạo)**: `ma_ct='HDM1'` (4 ký tự) bị SQL Server chặn
"String or binary data would be truncated" — `ct00.ma_ct`/`acc_events.ma_ct` là CHAR(3)/VARCHAR(3) cứng
toàn hệ thống (mọi mã cũ PK1/PT1/PC1/BC1/BN1/HD1/BH1/CL1/KH1/LG1/PB1/TL1/UN1 đều đúng 3 ký tự — quy ước
ngầm chưa từng được ghi lại ở đâu). Đã trình hiện trạng + 2 phương án (rút ngắn mã vs mở rộng cột); người
phụ trách dự án chọn **mở rộng cột** (migration 020, sau khi audit xác nhận không có FK/CHECK/computed
column phụ thuộc, chỉ cần DROP/CREATE lại 2 index + 1 UNIQUE constraint và mở rộng cùng lúc `ct00history`
vì trigger `trg_delete_ct00` copy nguyên văn sang đó). Đồng thời sửa 1 bug tiềm ẩn trong
`postingEngine.js:nextSttRec()` — cắt chuỗi hardcode `slice(7)` giả định `ma_ct` luôn 3 ký tự, chưa từng
lộ ra vì trước đây không có mã nào khác 3 ký tự.

Test: `testPurchaseInvoice.js` mới (31 kịch bản theo đúng 17 nguyên tắc kỹ thuật bắt buộc của quyết định
mục 7 — validate header/dòng, tạo/sửa/hủy, đối chiếu sổ chi tiết ↔ sổ cái theo từng TK, phiếu nhập +
tồn kho tăng/giảm đúng số lượng, hóa đơn thuần dịch vụ không sinh phiếu nhập, ngoại lệ TK sai vào
Exception Center, kỳ khóa chặn tự động hạch toán, phân trang >1 trang ghép đúng, permission 403) — PASS
100%. `npm test` 33 bộ — không hồi quy (bao gồm cả các test dùng chung `postingEngine.js`/
`exceptionCenterService.js` như TSCĐ/CCDC/Lương/BHXH/UNC/Sales Invoice). [Đính chính
DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "38 bộ", số thật = 33.] Kiểm chứng UI thật bằng
Playwright: menu, danh sách, modal tạo, dropdown tìm NCC/Kho, tính thành tiền trực tiếp, thêm/xóa dòng —
PASS. Biên bản: [PUR-INV-MIN-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/PUR-INV-MIN-T01.md).

---

**PUR-ALLOC-T01 đã DONE** (2026-07-08) — chức năng thứ 2 trong hàng đợi, ngay sau `PUR-INV-MIN-T01`.
Người phụ trách dự án xác nhận rõ ràng **bắt buộc đủ cả 3 trường hợp** (còn nguyên/bán một phần/bán
hết) ngay từ bản đầu — không giới hạn ở "còn nguyên" như đề xuất ban đầu của tôi. Sau khi trình thiết
kế đầu tiên, người phụ trách phát hiện + yêu cầu sửa 2 rủi ro kỹ thuật nghiêm trọng trước khi hoàn
thiện: (1) TK Có `331/111/112` không phải whitelist cố định — chỉ đúng khi chứng từ phân bổ ĐỒNG THỜI
là nơi ghi nhận chi phí lần đầu (`source_mode=DIRECT`); nếu chi phí đã ghi ở TK chờ phân bổ khác
(`REALLOCATION`, vd 242/154) sẽ ghi trùng công nợ/tiền — bản đầu **chỉ hỗ trợ DIRECT**, khóa cứng bằng
CHECK constraint DB, REALLOCATION là ticket sau; (2) `goods_receipt_lines.so_luong_da_xuat` không được
là nguồn dữ liệu duy nhất xác định hàng đã bán — phải có ledger chi tiết chứng minh từng chuyển động
(migration 022: bảng `inventory_issue_allocations` — `ISSUE_SALE`/`ISSUE_INTERNAL`/`TRANSFER`/`RETURN`/
`REVERSAL`), cache chỉ dùng để tăng tốc và phải đối chiếu được, chặn ghi sổ nếu lệch.

**Phát hiện thêm trong lúc sửa** (tôi tự phát hiện, không có trong văn bản): `inventory_balances`
(migration 019) trước đây chỉ được cộng khi nhập kho, chưa từng bị trừ — nếu không đồng bộ cùng
ledger, đối chiếu "SUM(R theo lô) = inventory_balances" sẽ lệch ngay khi có tiêu thụ thật đầu tiên. Đã
sửa: `recordInventoryIssueAllocation()` đồng bộ cả ledger + cache + `inventory_balances` trong cùng
transaction.

**Lỗi thật phát hiện khi chạy test** (không phải suy đoán): `posting_rules.dr_prefixes` ban đầu
`156,632` (literal theo ví dụ minh họa trong văn bản) không khớp TK thật của công ty dệt-may này (TK
152 — nguyên vật liệu — chứ không phải 156 — hàng hóa) — migration 023 sửa thành `152,153,156,632`,
đồng bộ với tập TK "tồn kho" hợp lệ mà `PURCHASE_INV_POST` đã dùng.

Test: `testPurchaseAllocation.js` mới — 31 kịch bản bao phủ đủ 17 nhóm gốc + 15 case bổ sung (ledger:
nhiều lần xuất, đảo, điều chuyển, trả hàng, 1 xuất từ nhiều lô, xuất vượt tồn; cache lệch ledger bị
chặn; DIRECT ghi đúng 1 TK Có cho cả 331/111/112) — PASS 100%. `npm test` 34 bộ — không hồi quy. [Đính
chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "39 bộ", số thật = 34.] Kiểm
chứng UI thật (Playwright): menu "Phân bổ chi phí mua hàng" (kích hoạt placeholder có sẵn `inv-cost-alloc`),
danh sách, modal tạo, dropdown TK Có, tìm/thêm/xóa dòng nhập — PASS. Biên bản:
[PUR-ALLOC-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/PUR-ALLOC-T01.md).

---

**SALE-DISC-T01 đã DONE** (2026-07-09) — ticket thứ 3/4 trong hàng đợi, không phát sinh vấn đề kỹ thuật
cần trình bày thêm (khác 2 ticket trước — thiết kế ban đầu đã đúng, test PASS ngay lần chạy đầu tiên).
Hóa đơn chưa ghi sổ tiếp tục dùng cơ chế sửa trực tiếp đã có sẵn từ `SALES-INV-T01`
(`updateInvoice()`), không xây lại. Hóa đơn đã ghi sổ dùng chứng từ điều chỉnh riêng
(`sales_discounts`/`sales_discount_lines`, mã ct `GGHB1`) — "giá trị còn có thể giảm" tính ĐỘNG từ
`SUM()` các chứng từ `GGHB1` đã `POSTED`, không thêm bất kỳ cột nào vào `sales_invoices` (giữ đúng
"tuyệt đối không sửa trực tiếp hóa đơn gốc"). Thuế suất gốc lưu theo từng dòng (kế toán xác nhận, không
suy đoán ngược từ `tien_hang`/`tien_thue`) — đáp ứng đúng yêu cầu dùng thuế suất tại thời điểm bán, không
phải thuế suất hiện hành. 1 chứng từ có thể gộp nhiều dòng cho nhiều hóa đơn khác nhau (đúng yêu cầu
"nếu liên quan nhiều hóa đơn phải có bảng phân bổ đến từng hóa đơn/thuế suất").

Test: `testSalesDiscount.js` mới — 24 kịch bản (chặn giảm giá hóa đơn chưa ghi sổ; bút toán hóa đơn GỐC
xác nhận không đổi trước/sau/kể cả sau khi hủy ghi sổ chứng từ giảm giá; giới hạn lũy kế qua nhiều lần
giảm — kể cả sau khi 1 lần bị đảo không còn tính vào lũy kế; thuế suất gốc theo dòng; nhiều hóa đơn/1
chứng từ; ngoại lệ TK sai vào Exception Center; kỳ khóa; phân trang; permission) — PASS 100% ngay lần
chạy đầu. `npm test` 35 bộ — không hồi quy (gặp lại crash libuv đã biết trước đây khi chạy chuỗi đầy đủ,
xác nhận không liên quan code bằng cách chạy riêng + chạy nối tiếp phần còn lại — toàn bộ PASS). [Đính
chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "40 bộ", số thật = 35.] Kiểm
chứng UI thật (Playwright): menu mới "Giảm giá hàng bán sau ghi sổ" (`ar-discount`, nhóm AR — không có
placeholder khớp nghĩa sẵn nên thêm mới, không tái dùng `ar-adjust` quá chung chung), danh sách, modal
tạo, dropdown TK Có, tìm/thêm/xóa dòng hóa đơn, hiển thị đúng "giá trị còn có thể giảm" — PASS. Biên bản:
[SALE-DISC-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/SALE-DISC-T01.md).

---

**SALE-QUOTE-T01 đã DONE** (2026-07-09) — ticket thứ 4/4, cuối cùng trong hàng đợi. Bảng độc lập hoàn
toàn (`sales_quotes`/`sales_quote_lines`) — không `posting_rules`, không mã `dmct`, không đụng
`PostingEngine`. 2 quy tắc vòng đời tự đặt ra (không có trong văn bản quyết định, ghi rõ để đối chiếu
sau): (1) chỉ sửa/xóa được khi còn `draft` — `sent` coi như đã phát hành cho khách hàng, nhất quán tinh
thần "không sửa chứng từ đã phát hành" áp dụng xuyên suốt dự án; (2) `accepted`/`rejected`/`expired` là
TERMINAL CHÉO NHAU — không tự chuyển qua lại, sai thì lập báo giá mới. Chuyển đổi (`accepted →
converted`) tái dùng nguyên `salesInvoiceService.createInvoice()` đã có (patch thêm tham số tùy chọn
`externalTx` để atomic hóa với việc khóa `converted_invoice_id` chống chuyển đổi trùng), không viết lại
logic tạo hóa đơn, không thêm cột nào vào `sales_invoices` đã duyệt trước đó.

Test: `testSalesQuote.js` mới — 28 kịch bản (dòng không mã hàng được phép; `thanh_tien`/`tong_tien` tính
server-side, bỏ qua số client gửi; khóa sửa/xóa sau `sent`; terminal chéo nhau giữa accepted/rejected/
expired; chuyển đổi tạo hóa đơn draft mới đúng mặc định, snapshot không liên kết động, chặn chuyển đổi
trùng; xác nhận trực tiếp 0 dòng `posting_rules`/`acc_events` liên quan; `is_overdue`; kỳ khóa không ảnh
hưởng; phân trang; tìm kiếm; permission) — PASS 100% sau khi sửa 2 lỗi: (1) lỗi test — thông báo chặn
chuyển đổi trùng thực tế khác giả định ban đầu; (2) **lỗi app thật** — `is_overdue` trả `1`/`0` thay vì
`true`/`false` vì `CASE WHEN` không có kiểu tường minh, driver `mssql` không tự suy ra `BIT`, sửa bằng
`CAST(... AS BIT)`. `npm test` 36 bộ — PASS 100%, không gặp lại crash libuv lần này. Kiểm chứng UI thật
(Playwright) phát hiện thêm **1 lỗi app thật thứ 3**, không thể bắt được bằng test API thuần: bấm "Thêm
dòng" trong modal tạo báo giá làm MẤT TRẮNG dữ liệu đã gõ ở các dòng khác (`renderLines()` build lại từ
mảng trong bộ nhớ chưa đồng bộ với DOM) — sửa bằng `syncSelectedLinesFromDom()` trước mọi thao tác
thêm/xóa dòng; sau khi sửa, luồng tạo→gửi→chấp nhận→chuyển đổi chạy trọn vẹn trong trình duyệt thật,
0 lỗi console. Biên bản:
[SALE-QUOTE-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/SALE-QUOTE-T01.md).

---

## Thứ tự ưu tiên thực hiện

**Cập nhật 2026-07-08 — lần đầu tiên có hàng đợi ticket P2 sẵn sàng code ngay** (sau quyết định nghiệp
vụ cho 5 chức năng Mua/Bán hàng). Thứ tự thực hiện theo đúng quyết định đã chốt:

1. **`PUR-INV-MIN-T01`** (Hóa đơn mua hàng tối thiểu) — ✅ **DONE (2026-07-08)**. Xem
   [PUR-INV-MIN-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/PUR-INV-MIN-T01.md).
2. **`PUR-ALLOC-T01`** (Phân bổ chi phí mua hàng) — ✅ **DONE (2026-07-08)**, đủ cả 3 trường hợp
   còn nguyên/bán một phần/bán hết. Xem
   [PUR-ALLOC-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/PUR-ALLOC-T01.md).
3. **`SALE-DISC-T01`** (Giảm giá sau bán) — ✅ **DONE (2026-07-09)**. Xem
   [SALE-DISC-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/SALE-DISC-T01.md).
4. **`SALE-QUOTE-T01`** (Báo giá bán hàng) — ✅ **DONE (2026-07-09)**. Xem
   [SALE-QUOTE-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/SALE-QUOTE-T01.md).

**Cả 4/4 ticket trong hàng đợi quyết định 2026-07-08 đã DONE.** Không còn ticket P2/P3 nào sẵn sàng code
ngay trong hàng đợi này — mục còn lại của `ACTIVE-BACKLOG.md` (AR/AP bù trừ, BCLCTT gián tiếp, 33 mẫu
chứng từ TT99, thuế TNCN, Blueprint ERP dệt-may) chưa có quyết định phạm vi tương đương, cần trình
phương án mới trước khi lập ticket kỹ thuật.

`AUTH-T02` đã trình 3 phương án (`docs/decisions/2026-07-07_auth-t02-branch-scope-decision.md`, bổ sung
so sánh đầy đủ tại `docs/decisions/2026-07-07_auth-t02-t03-decision-memo.md`), đang **chờ người phụ
trách dự án chọn hướng**. `AUTH-T03` cũng đã có decision memo đầy đủ, chờ chọn. Phần còn lại của Mua/Bán
hàng (PO, GRN, SO, Xuất kho, Trả hàng...), toàn bộ Kho, toàn bộ Sản xuất vẫn `BLOCKED_BY_BUSINESS_DECISION`
chờ khảo sát NPL — xem `docs/project-audit/11-blueprint-granular-status.md`.

**Ticket mới trong đợt 2026-07-07 (đã DONE):** G1-06-T01, DB-AUDIT-T01 (đào sâu), PAY-REPORT-T01,
PAY-PAYMENT-T01. **Ticket mới trong đợt 2026-07-08 (đã DONE):** NAV-T05 (race condition tabContent),
G1-06-T02 (sửa lỗi bỏ sót 89% đối tác trong form chứng từ), AUDIT-LIMIT-T01 (rà soát chủ động, đóng đủ 3
tiêu chí sau khi tự phát hiện thêm 1 gap về phân trang), **`PUR-INV-MIN-T01`** (Hóa đơn mua hàng, phát
sinh migration 020 mở rộng `ma_ct`/`stt_rec`), **`PUR-ALLOC-T01`** (Phân bổ chi phí mua hàng, đủ 3
trường hợp R/Q/S, ledger `inventory_issue_allocations`, phát sinh migration 023 sửa `dr_prefixes`).
**Ticket mới trong đợt 2026-07-09 (đã DONE):** **`SALE-DISC-T01`** (Giảm giá hàng bán sau ghi sổ, giá
trị còn có thể giảm tính động, hóa đơn gốc không bị đụng tới), **`SALE-QUOTE-T01`** (Báo giá bán hàng,
không hạch toán, chuyển đổi tái dùng `createInvoice()` có sẵn — ticket cuối cùng trong hàng đợi 4 mục),
**`PAY-SLIP-T01`** (Phiếu lương — không thay đổi schema/code nghiệp vụ, chỉ tạo dữ liệu test thật để
xác nhận danh sách/chi tiết/in hoạt động đúng, viết bổ sung `testPayrollSlip.js` còn thiếu trước đó),
**`SALES-INV-T01` bổ sung Playwright** (đóng nốt phần "chưa kiểm chứng trình duyệt thật" còn treo từ
2026-07-07; phát hiện + sửa tận gốc lỗi `closeModal()` không thấy được từ `onclick` inline — ảnh hưởng
6 modal trong toàn app, không riêng `ar-invoice`). Đồng thời sửa 4 mục `FEATURE_REGISTRY`
(`ap-invoice`/`inv-cost-alloc`/`ar-discount`/`ar-quote`) từ `partial` lên `done` — vốn đã được kiểm
chứng Playwright PASS đầy đủ ở các ticket trước nhưng cờ trạng thái chưa được cập nhật theo (rà soát
khi người phụ trách cho phép tiếp tục hoàn thiện hệ thống), và **`DB-FIELD-WIDTH-T01`** (rà soát độ
rộng số chứng từ giữa 5 luồng nghiệp vụ và `ct00` — migration 026 mở rộng `ct00`/`ct00history.so_ct`
`CHAR(16)`→`VARCHAR(30)`, xác nhận dữ liệu thật đã kẹt trước đó hạch toán thành công ngay sau migration,
không sửa bất kỳ code nghiệp vụ nào), và **`DOC-TEST-COUNT-AUDIT-T01`** (rà soát ~35 vị trí số bộ
`npm test` báo sai trong 11 file tài liệu, checkpoint 16-35 — chỉ sửa tài liệu, không đổi kết luận
PASS/FAIL hay trạng thái DONE của bất kỳ ticket nào).
**Ticket mới đang mở (chờ quyết định):** `DB-DATE-NULL-T01` (P1 — chờ kế toán trưởng xác nhận phương án
backfill).

**Việc tiếp theo phụ thuộc quyết định của người phụ trách:**

- Nếu duyệt Phương án C (khuyến nghị) cho AUTH-T02 → không có việc code nào cần làm ngay, quay lại
  khi có chi nhánh thứ 2 thật.
- Nếu muốn triển khai luôn Phương án A/B (AUTH-T02) hoặc Phương án 1/2 (AUTH-T03) → cần lập kế hoạch
  chi tiết riêng theo đúng quy trình 8 bước CLAUDE.md §5 trước khi code.
- `DB-DATE-NULL-T01`: cần kế toán trưởng xác nhận ngày đúng cho ít nhất nhóm có tham chiếu rõ (hợp đồng
  Hohenstein, quan trắc nước thải, tờ khai hải quan) trước khi backfill có kiểm soát (Phương án A).
- Hàng đợi 4 mục Mua/Bán hàng (`docs/decisions/2026-07-08_sales-purchase-scope-decision.md`) đã DONE
  toàn bộ, cùng `PAY-SLIP-T01`, `SALES-INV-T01` bổ sung Playwright, `DB-FIELD-WIDTH-T01`, và
  `DOC-TEST-COUNT-AUDIT-T01` — **không còn ticket P2/P3 nào sẵn sàng code ngay không cần quyết định**.
  Bước tiếp theo cần quyết định phạm vi nghiệp vụ mới (vd AR/AP bù trừ, hoặc khảo sát NPL để mở khóa
  Blueprint Kho/Sản xuất), HOẶC tiếp tục rà soát các mục PARTIAL còn lại không cần quyết định mới
  (`exception-center`, `rpt-notes`, `payroll-report`, `tool-disposal` đều vẫn thiếu kiểm chứng
  Playwright), HOẶC mở rộng `DOC-TEST-COUNT-AUDIT-T01` ngược về trước checkpoint 16 nếu người phụ trách
  muốn rà soát tiếp phần chưa kiểm tra.

---

*Cập nhật: 2026-07-09 | Claude Sonnet 5.*
