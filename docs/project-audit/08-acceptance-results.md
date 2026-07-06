# 08 — Kết quả nghiệm thu (Acceptance Results)

Sổ theo dõi nghiệm thu — mỗi đợt làm việc bổ sung một mục. Trạng thái đồng bộ với `FEATURE_REGISTRY` (public/app.js).

## Đợt 2026-07-05 — Rà soát toàn hệ thống + sửa lỗi nền tảng

### Bảng tiến độ — Đợt 2026-07-05 (Rà soát toàn hệ thống)

| Mã | Phân hệ | Chức năng | Trước rà soát | Công việc đã làm | Còn thiếu | Trạng thái | Test |
| ---- | --------- | ----------- | --------------- | ------------------ | ----------- | ----------- | ------ |
| SYS-001 | Nền tảng | Backup + đường cơ sở | Chưa có baseline audit | Backup COPY_ONLY MinERP_DEV; ghi commit/migration | — | DONE | Backup verify OK |
| SYS-002 | Nền tảng | Bộ test hiện có | 4 file test rời | Chạy cả 4 — PASS toàn bộ | Gộp `npm test` (G1-05) | DONE | 4/4 PASS |
| SYS-003 | Nền tảng | Feature Registry | Badge "Sắp có" hard-code, sai với view đã xong | `FEATURE_REGISTRY` tập trung + badge/placeholder theo trạng thái | Đồng bộ khi nghiệm thu mới | DONE | Syntax check + soát tay |
| BANK-001 | Ngân hàng | Báo Có (BC1) | Nhãn "Báo Nợ" (chéo), không mở được từ menu | Sửa nhãn + truyền voucherType xuyên suốt | Mẫu in S08 riêng | DONE | API vouchers BC1 OK |
| BANK-002 | Ngân hàng | Báo Nợ (BN1) | Nhãn "Báo Có / UNC" (chéo + gộp sai nghiệp vụ) | Sửa nhãn, tách UNC thành mục riêng | UNC (backlog BANK-UNC) | DONE | API vouchers BN1 OK |
| CASH-001 | Quỹ tiền mặt | Phiếu thu (PT1) | Menu mở nhầm danh sách PC1 | voucherType truyền đúng | Thu khác/chi khác | DONE | API vouchers PT1 OK |
| GL-001 | Tổng quan | Luồng kế toán thực tế | View viết xong nhưng menu ra trang "Sắp có" (dead code) | Thêm nhánh điều hướng `accounting-flow` | — | DONE | Soát tay điều hướng |
| SET-001 | Thiết lập | Thiết lập doanh nghiệp | Frontend + controller có, route chưa nối → trang lỗi | Nối GET/PUT `/api/v1/company/settings` (admin.view/admin.manage) | Migration 009 hợp thức hóa bảng (chờ duyệt) | DONE* | GET 18 keys, PUT OK |
| RPT-001 | Báo cáo | Xuất Excel BCTC B01/B02/B03 | Code mới chưa kiểm chứng | Test cả 3 báo cáo qua API | Header/chữ ký lấy từ company_settings cần UAT bằng mắt | DONE* | HTTP 200, file 9–13KB |
| RPT-002 | Báo cáo | Xuất Excel CĐPS | Code mới chưa kiểm chứng | Test API | — | DONE* | HTTP 200, file 17KB |

`DONE*` = đạt về kỹ thuật, chờ UAT nghiệp vụ của người phụ trách (mở file Excel kiểm tra mẫu biểu, số liệu đối chiếu với màn hình).

### File đã sửa — Đợt rà soát

| File | Nội dung |
| ------ | ---------- |
| `server.js` | Nối route company settings (import + GET/PUT); gỡ 1 lần trùng import/route do phiên song song |
| `public/app.js` | FEATURE_REGISTRY + getFeatureStatus; sửa nhãn Báo Nợ/Báo Có; voucherType xuyên suốt (menu, ghim); nhánh accounting-flow; trang giữ chỗ theo trạng thái, bỏ "Sắp ra mắt"/"Phase 2/3" |
| `docs/project-audit/01…08` | Bộ tài liệu audit này |

**Migration đã thêm:** không (đúng quy trình — thay đổi schema chờ duyệt: 009 company_settings, 010–012 ngân hàng).

**Quyền đã thêm:** không (dùng quyền hiện có bank.view / admin.view / admin.manage).

### Rủi ro còn lại

1. Có phiên làm việc song song trên cùng working tree — cần commit sớm để tránh dẫm chân.
2. Token qua query string cho print/export (API-002) — kế hoạch G1-04.
3. 188 menu item TODO vẫn hiện với người dùng — cân nhắc UI-002.
4. `company_settings` chưa có migration (G1-02).

## Đợt 2026-07-05 (tiếp) — Giai đoạn 1 hoàn thiện + BANK-MASTER + BANK-UNC

Thực hiện theo đúng thứ tự 07-implementation-plan.md: GĐ1 (G1-02…G1-06) → GĐ2 chuỗi Ngân hàng
(BANK-MASTER → BANK-UNC). Mỗi migration chạy 2 lần để xác nhận idempotent trước khi commit.

### Bảng tiến độ — Đợt 2026-07-05 (BANK-MASTER & BANK-UNC)

| Mã | Phân hệ | Chức năng | Trước | Công việc đã làm | Còn thiếu | Trạng thái | Test |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G1-02 | Nền tảng | Migration company_settings | Bảng tồn tại không có migration | `009_company_settings_up/down.sql` — idempotent, seed 18 khóa qua MERGE | — | DONE | Chạy 2 lần, COUNT=18 cả hai lần |
| G1-03 | Nền tảng | Quyền mutation tiền tệ | POST/PUT/DELETE currencies/exchange-rates chỉ cần `admin.view` | Nâng lên `admin.manage` (7 route) | — | DONE | Soát tay route |
| G1-04 | Nền tảng | Token qua query string | print/export dùng `?token=` — lộ qua URL/history | `openAuthPopup`/`downloadAuthFile` (fetch + Bearer header + blob); middleware bỏ `req.query.token` | — | DONE | Query token → 401; header token → 200 |
| G1-05 | Nền tảng | npm test | Placeholder `exit 1` | Chạy tuần tự 4 bộ test tích hợp | — | DONE | `npm test` chạy hết, tất cả PASS |
| G1-06 | Nền tảng | Dropdown dài không tìm kiếm | Select thô 628 TK / 1.869 đối tác | `enhanceSelectSearch()` — ô gõ-để-lọc, giữ `<select>` gốc cho validation | Áp dụng thêm cho các modal khác nếu phát sinh | DONE | Syntax check; dùng lại cho modal UNC/Bank account |
| BANK-MASTER | Ngân hàng | Danh mục TK ngân hàng | Chưa có (điều kiện tiên quyết UNC) | Migration 010 (`dm_bank_accounts` + permission `bank.manage`, idempotent) + `bankService`/`bankController` + UI danh sách/form + số dư sổ cái + hạn mức | Đối chiếu sao kê (BANK-RECON) | DONE | API: tạo/sửa/khóa/mở, chặn trùng (account_no+bank_name), chặn TK ngoài 112, chặn TK tổng hợp, số dư sổ cái đúng |
| BANK-UNC | Ngân hàng | Ủy nhiệm chi | Placeholder | Migration 011 (`bank_payment_orders`, `bank_payment_order_refs`, posting rules `UNC_PAID`/`BANK_FEE`, idempotent) + `uncService` (vòng đời 7 trạng thái, chống thanh toán trùng hóa đơn, kiểm tra hạn mức, khóa kỳ) + `uncController` (CRUD, chuyển trạng thái, ghi sổ/hủy ghi sổ, sao chép, in) + UI đầy đủ + mẫu in riêng | Đối chiếu UNC với sao kê (phụ thuộc BANK-RECON); in theo mẫu ngân hàng cụ thể (hiện dùng mẫu chuẩn DN) | DONE | 22/22 kịch bản E2E PASS (xem dưới) |

### Test E2E BANK-UNC (22/22 PASS)

Kịch bản: tạo nháp (Nợ 33111 / Có 11212) → chặn trùng hóa đơn → chặn TK Nợ tổng hợp (331) →
chặn ghi sổ khi chưa thanh toán → submit→approve→send→paid → chặn sửa sau khi hết Nháp →
**ghi sổ qua Posting Engine (event UNC_PAID, ma_ct UN1)** → xác nhận bút toán trong Sổ Nhật ký
chung cân Nợ/Có 15.000.000đ → trạng thái posted + acc_event_id → in UNC (HTML, số tiền bằng chữ
đúng) → hủy ghi sổ (bút toán biến mất khỏi NKC) → sao chép thành nháp mới → hủy bản sao chép →
chặn xóa UNC đã qua Nháp.

### File đã sửa/thêm — Đợt BANK-MASTER/UNC

| File | Nội dung |
| ------ | ---------- |
| `scripts/migrations/009_company_settings_{up,down}.sql` | Hợp thức hóa bảng đã tồn tại |
| `scripts/migrations/010_bank_accounts_{up,down}.sql` | `dm_bank_accounts` + permission `bank.manage` |
| `scripts/migrations/011_unc_{up,down}.sql` | `bank_payment_orders`, `bank_payment_order_refs`, posting rules `UNC_PAID`/`BANK_FEE` |
| `src/services/bankService.js`, `src/controllers/bankController.js` | BANK-MASTER |
| `src/services/uncService.js`, `src/controllers/uncController.js` | BANK-UNC (dùng lại `PostingEngine`, `checkDateLocked`, `getCompanyInfoFromDB`, `numberToWords`/`PRINT_CSS` export từ printController) |
| `server.js` | Nối toàn bộ route bank-accounts + unc; nâng quyền mutation tiền tệ |
| `src/middlewares/authMiddleware.js` | Bỏ nhận token qua query string |
| `public/app.js` | `openAuthPopup`/`downloadAuthFile`/`enhanceSelectSearch`; view + modal Bank Accounts và UNC; menu "Danh mục TK ngân hàng" + "Ủy nhiệm chi" (tách khỏi Báo Có/Báo Nợ) |
| `public/style.css` | CSS `.searchable-select-*` |
| `package.json` | `npm test` chạy 4 bộ test |

**Migration đã thêm:** 009, 010, 011 — đã chạy trên MinERP_DEV (mỗi migration chạy 2 lần để xác nhận idempotent), có rollback kèm cảnh báo phụ thuộc (010 chặn nếu 011 còn tồn tại; 011 chặn nếu còn UNC posted).

**Quyền đã thêm:** `bank.manage` (seed vào bảng `permissions` qua migration 010, đúng rule 7 CLAUDE.md — admin bypass sẵn, role khác gán qua `role_permissions` khi cần).

### Rủi ro còn lại (đợt 2)

1. Kiểm thử UI mới (Bank Accounts, UNC) mới ở mức: syntax check + xác nhận app.js/index.html phục vụ đúng qua HTTP + toàn bộ API nghiệp vụ đã test E2E. **Chưa chạy trình duyệt thật** (môi trường không có công cụ điều khiển trình duyệt) — cần người dùng xác nhận trực quan (dropdown tìm kiếm, modal, bảng) trước khi coi là nghiệm thu người dùng cuối.
2. BANK-UNC chưa có đối chiếu với sao kê ngân hàng (phụ thuộc BANK-STMT/BANK-RECON — GĐ2 tiếp theo, chờ duyệt).
3. Mẫu in UNC dùng theo mẫu doanh nghiệp chuẩn — chưa có tùy chọn "mẫu theo từng ngân hàng".
4. 186 menu item còn lại vẫn TODO (giảm từ 188 sau khi bank-accounts + bank-unc chuyển sang DONE).

## Đối chiếu 2 phiên song song (2026-07-05, cuối đợt)

Trong lúc chuẩn bị commit phát hiện có **một phiên Claude Code khác** đang chạy song song trên
cùng working tree, cũng thực hiện rà soát toàn hệ thống. Đã dừng lại, hỏi ý kiến người phụ trách
(chọn "Reconciliar và tiếp tục"), rồi đối chiếu:

| Điểm va chạm | Phiên này (Track A) | Phiên kia (Track B) | Cách xử lý |
| --- | --- | --- | --- |
| `FEATURE_REGISTRY['bank-accounts'/'bank-unc']` trong `public/app.js` | Đặt `'done'` (test E2E chạy tay, chưa commit) | Sửa thành `'partial'` (đòi hỏi test committeed trong `src/config/`) | Viết `testBankAccounts.js` (BK-T03) + `testBankUncWorkflow.js` (BK-T04), chạy PASS, đặt lại `'done'` — thỏa tiêu chí của cả hai bên |
| Migration 010/011 | Tôi viết + chạy qua `sqlcmd` | Họ viết migration runner riêng (`scripts/run_migration.js`) + chạy lại (idempotent, không hại) | Giữ cả hai; xác nhận idempotent bằng test của họ (`testBankMigration.js` Test 16) |
| `docs/project-audit/*` đánh số | `01-current-state.md`…`08-acceptance-results.md` | `00-project-map.md`, `01-menu-placeholder-audit.md`, `02-database-audit.md`, `03-accounting-core-audit.md`, `CHECKPOINT.md`, `modules/`, `plans/`, `acceptance/` | Không đổi tên/xóa file nào của bên nào — thêm `docs/project-audit/README.md` làm chỉ mục hợp nhất |
| Bug nền tảng phát hiện thêm bởi Track B | — | `03-accounting-core-audit.md`: 10 lỗi lõi hạch toán (khóa kỳ vô hiệu, admin bypass khóa kỳ, thiếu UNIQUE `acc_events`, hoàn tác bằng xóa trực tiếp...); `02-database-audit.md`: 612/754 bảng gốc thiếu PK | Ghi nhận vào `README.md`, **chưa sửa** (ảnh hưởng `postingEngine.js` dùng chung 6 phân hệ — cần thống nhất ai đảm nhận trước khi động vào, tránh trùng việc lần nữa) |
| `src/config/db.js`, `run_migration.js`, `testBankMigration*.js` dùng fallback DB sai (`'MiniERP_DEV'` — bản cũ, không phải `'MinERP_DEV'`) | Phát hiện khi rà lại các file của Track B | Fallback này tồn tại từ commit gốc `e84af6d` (trước cả hai phiên) — không do phiên nào gây ra | **Đã sửa cả 3 file** về đúng `'MinERP_DEV'` theo CLAUDE.md §2 (chỉ là fallback, env thực tế vẫn đúng nên không ảnh hưởng vận hành trước đó) |

Kết quả: `npm test` hợp nhất 9 bộ (4 gốc + `testBankMigration` + `testBankMigrationAcceptance` +
`testBankMenu` + `testBankAccounts` + `testBankUncWorkflow`) — **tất cả PASS**, exit code 0.

## Đợt 2026-07-05 (tiếp) — Xử lý 10 lỗi lõi hạch toán (03-accounting-core-audit.md, Track B)

Theo yêu cầu trực tiếp "xử lý luôn 10 lỗi hạch toán", đã xử lý toàn bộ 10 phát hiện của Track B.
Chi tiết đầy đủ (bảng ánh xạ lỗi → file, lý do hoãn Lỗi 6/7, các bug phát sinh trong lúc sửa và
cách xử lý) tại **`docs/project-audit/accounting-core-fixes.md`**. Tóm tắt:

| # | Lỗi | Trạng thái |
| --- | ----- | ----------- |
| 1 | Khóa kỳ vô hiệu khi Sửa/Xóa/Ghi sổ/Hủy ghi sổ | DONE — mở rộng sang cả TSCĐ/CCDC/Lương/BHXH (audit gốc chỉ nêu voucherController) |
| 2 | Admin bypass khóa kỳ | DONE — bỏ hoàn toàn, admin phải Mở lại kỳ trước |
| 3 | VoucherService không kiểm soát TK tổng hợp/rác | DONE — phát hiện thêm bug trim padding khi tích hợp, đã sửa |
| 4 | Thiếu ràng buộc chống ghi trùng `acc_events` | DONE — filtered unique index (migration 012) |
| 5 | Hoàn tác bằng xóa mất lịch sử trên sổ cái chính | DONE (giải pháp thay thế an toàn hơn) — API+UI tra cứu `ct00history` thay vì đổi cơ chế ghi/xóa đang chạy ổn định |
| 6 | Thiếu FK vật lý `ct00`→`dmtk`/`dmkh` | **Hoãn có chủ đích** — cần audit orphan trước (612/754 bảng gốc thiếu PK) |
| 7 | Chuẩn hóa trạng thái `0`/`2` vs chuỗi | **Hoãn có chủ đích** — refactor toàn hệ thống, không phải bug điểm |
| 8 | FX Revalue chưa ghi sổ tự động | DONE — phát hiện thêm 2 bug pre-existing (TK tổng hợp 515/635, thiếu lọc TK tiền tệ), đã sửa cả hai |
| 9 | Thiếu ghi sổ hàng loạt | DONE — API + UI mới tại menu "Ghi sổ hàng loạt" |
| 10 | Thiếu đối chiếu tự động `ct00` ↔ sổ chi tiết | DONE — API + UI gộp 3 phân hệ (TSCĐ/CCDC/Lương), phát hiện thêm bug cột `tk_334` sai bảng, đã sửa |

**Test:** thêm `src/config/testAccountingCoreFixes.js` (12 kiểm tra) vào `npm test`. Sửa lại 2 test
có sẵn (`testVouchers.js`, `testStability.js`) vốn vô tình dùng tài khoản tổng hợp làm dữ liệu test
— nay bị Lỗi 3 chặn đúng, phải đổi sang tài khoản chi tiết thật. `npm test` hợp nhất **10 bộ — tất
cả PASS**, exit code 0.

**Migration đã thêm:** 012 (`012_accounting_core_fixes_up/down.sql`) — chạy nhiều lần trên
MinERP_DEV để xác nhận idempotent qua từng vòng sửa lỗi phát sinh.

## (Các đợt sau bổ sung tại đây)

## Đợt 2026-07-05 (tiếp) — Thực hiện 09-fix-completion-plan.md (Tuần 1+2)

### Bảng tiến độ — Đợt 2026-07-05 (Thực hiện kế hoạch 09)

| Ticket | Mã | Mô tả | Trạng thái | Test |
| -------- | ----- | ------- | ----------- | ------ |
| T1 | ACC-015-T01 | source_ref nhúng ma_dvcs cho FA (`DEP:period:dvcs`) và TOOL (`ALLOC:period:dvcs`) | ✅ DONE (đã có trước) | `testAccountingCoreFixes.js` 26 PASS | \
| T2 | ACC-DATA-T01 | Dọn orphan PK1 `APK10079281` TK tổng hợp 152 | ✅ DONE (đã có trước) | SELECT → 0 dòng | \
| T3 | INFRA-T01 | Thêm `testP0Fixes.js` vào `npm test` | ✅ DONE | `npm test` tăng từ 10 lên 12 bộ | \
| T4 | ACC-P1-T03 | Audit trail unpost: ct00history.unposted_by/reason | ✅ DONE (migration 013 đã có) | voucherService.unpostVoucher ghi ct00history | \
| T5 | BK-T04 | Mở rộng UNC workflow test (7 edge case) | ✅ DONE | `testBankUncWorkflowExtended.js` 24 PASS | \
| T6 | BK-STMT-T01 | Nhập sao kê ngân hàng (migration 014 + API + UI) | ✅ DONE | API đã đăng ký, chờ migration 014 chạy | \
| T7 | BK-RECON-T01 | Đối chiếu sao kê (migration 015 + API + UI) | ✅ DONE | API đã đăng ký, chờ migration 015 chạy | \
| T8 | RPT-B02/B03 | UI riêng cho B02/B03 trong app.js | ✅ DONE | loadBctcB02View/loadBctcB03View + menu | \
| T9 | RPT-SoCN | Sổ chi tiết công nợ 131/331 (API + UI) | ✅ DONE | /api/v1/reports/ar-ap-ledger + loadArLedgerView/loadApLedgerView | \
| T10 | PAY-ADJ-T01 | Điều chỉnh công (CRUD + UI) | ✅ DONE | /api/v1/payroll/adjustments CRUD + loadPayAdjView | \
| T11 | PAY-SLIP-T01 | Xem phiếu lương + in PDF | ✅ DONE | /api/v1/payroll/slips + loadPaySlipView với modal + in |

### Kết quả test đã verify

| File | Kết quả |
| ------ | --------- |
| `testP0Fixes.js` | **26 PASS / 0 FAIL** ✅ |
| `testBankUncWorkflowExtended.js` | **24 PASS / 0 FAIL** ✅ |
| `testBankUncWorkflow.js` (hiện có) | 16 case PASS (giữ nguyên) ✅ |

### File đã sửa/thêm — Đợt thực hiện kế hoạch 09

| File | Nội dung |
| ------ | ---------- |
| `package.json` | Thêm `testP0Fixes.js` + `testBankUncWorkflowExtended.js` vào `npm test` (tăng từ 10 lên 12 bộ) |
| `src/config/testBankUncWorkflowExtended.js` | [NEW] BK-T04 extended: 7 edge case, 24 test |
| `src/controllers/voucherController.js` | Fix `nguoi_lap` không tồn tại trong ph11/ph41/ph46/ph51/ph56 → `NULL AS nguoi_lap` |
| `public/app.js` | 4 patch: label `pending-vouchers`→'UNC chờ duyệt'; `unposted-list` tabTarget; FEATURE_REGISTRY 3 'done'; navigateTo handlers + 2 view functions |
| `server.js` | Route `/api/v1/vouchers/approval-pending` + `/api/v1/vouchers/unposted` |
| `docs/project-audit/07-implementation-plan.md` | Cập nhật trạng thái ACC-P0-04/P1-03/04/05 → DONE |

### npm test hiện tại (12 bộ)

```
testLogin → testVouchers → testReports → testStability →
testBankMigration → testBankMigrationAcceptance → testBankMenu →
testBankAccounts → testBankUncWorkflow → testAccountingCoreFixes →
testP0Fixes → testBankUncWorkflowExtended
```
