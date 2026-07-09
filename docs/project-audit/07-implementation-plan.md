# 07 — Kế hoạch hoàn thiện (Implementation Plan)

**Ngày lập:** 2026-07-05
**Ngày đồng bộ lần cuối:** 2026-07-06 (Checkpoint 17)
**Nguồn sự thật:** source code + migration registry + biên bản nghiệm thu
**Tài liệu liên quan:** [MIGRATION-REGISTRY.md](file:///f:/MiniERP/docs/database/MIGRATION-REGISTRY.md) · [ACTIVE-BACKLOG.md](file:///f:/MiniERP/docs/project-audit/ACTIVE-BACKLOG.md) · [CHECKPOINT.md](file:///f:/MiniERP/docs/project-audit/CHECKPOINT.md)

---

## Quy ước trạng thái

| Ký hiệu | Ý nghĩa |
| --- | --- |
| ✅ DONE | Triển khai + nghiệm thu đủ điều kiện |
| ⚠️ PARTIAL | Có nhưng chưa đủ điều kiện nghiệm thu |
| 📋 TODO | Chưa triển khai |
| 🔴 BLOCKED | Bị chặn bởi dependency chưa giải quyết |
| ⏸ DEFERRED | Chủ động hoãn, có lý do và biện pháp tạm thời |
| 🗑 OBSOLETE | Không còn cần thực hiện |

---

## Giai đoạn 1 — Lỗi nền tảng & hợp thức hóa

| Mã | Chức năng | Trạng thái | Migration | Test | Bằng chứng | Rủi ro còn lại |
| --- | --- | --- | --- | --- | --- | --- |
| G1-01 | Sửa BUG-001…005 (nhãn Báo Nợ/Có, voucherType, accounting-flow, company route, FEATURE_REGISTRY) | ✅ DONE | — | `testStability.js` | `accounting-core-fixes.md` | — |
| G1-02 | Migration `009_company_settings`: hợp thức hóa bảng + seed 18 key | ✅ DONE | 009 | `testStability.js` (GET /company) | Migration runner output 2026-07-05 | — |
| G1-03 | Nâng quyền mutation currencies/exchange-rates lên `admin.manage` | ✅ DONE | — | `testStability.js` | `server.js` line 229-233 | — |
| G1-04 | Bỏ token qua query string cho print/export (dùng fetch + blob) | ⚠️ PARTIAL | — | Chưa có test | Chưa có biên bản | Vẫn còn `window.open?token=` ở một số nơi trong UI |
| G1-05 | `npm test` gộp tất cả bộ test | ✅ DONE | — | `package.json` | `npm test` chạy 19 bộ, exit 0 (tính đến Checkpoint 16 — đính chính DOC-TEST-COUNT-AUDIT-T01, gốc ghi nhầm 20, số thật git-verified qua commit `dd124aa`) | — |
| G1-06 | UI-001: dropdown TK/đối tác có tìm kiếm trong modal chứng từ | 📋 TODO | — | — | — | Cần UX design trước |
| G1-07 | Kiến trúc Navigation: registry điều hướng tập trung + routing thật (URL) + active-state đúng theo item.id, toàn bộ 247 menu | ✅ DONE | — | `testNavigationRegistry.js` (10/10), Playwright thật 26/26 | `acceptance/NAVIGATION-ARCHITECTURE-FIX.md` | 12 menu (Tiền lương/BHXH) còn dùng chung view — xem NAV-T01/NAV-T02 trong ACTIVE-BACKLOG.md. Cash/Bank (NAV-T03) đã DONE 2026-07-06 — xem `acceptance/NAV-T03-VOUCHER-TYPE-MAPPING.md` |

---

## Giai đoạn 2 — Ngân hàng & tài chính cốt lõi

### 2A. BANK-MASTER — Danh mục tài khoản ngân hàng doanh nghiệp

| Mã | Chức năng | Trạng thái | Migration | Test | Bằng chứng | Rủi ro còn lại |
|---|---|---|---|---|---|---|
| BK-T01 | CRUD `dm_bank_accounts` + API + UI | ✅ DONE | 010 | 27/27 PASS (`testBankMigrationAcceptance.js`) | [BK-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/BK-T01.md) 2026-07-05 | — |

**Phụ thuộc đã giải quyết:** BK-T01 là prerequisite cho toàn bộ BANK-UNC, BANK-STMT, BANK-RECON.

---

### 2B. BANK-UNC — Ủy nhiệm chi

| Mã | Chức năng | Trạng thái | Migration | Test | Bằng chứng | Rủi ro còn lại |
| --- | --- | --- | --- | --- | --- | --- |
| BK-UNC-core | Vòng đời 6 trạng thái + API + hạch toán qua PostingEngine | ✅ DONE | 011 | `testBankUncWorkflow.js` PASS | [COMMIT-38e2098](file:///f:/MiniERP/docs/project-audit/acceptance/COMMIT-38e2098-INDEPENDENT-REVIEW.md) | Chưa có test nghiệm thu riêng cho tất cả edge case |
| BK-T04 | Test tích hợp UNC đầy đủ 6 trạng thái | ⚠️ PARTIAL | — | `testBankUncWorkflow.js` (16 case) + `testBankUncWorkflowExtended.js` (24 edge case) — cả hai PASS | Vẫn chưa có biên bản nghiệm thu `BK-T04.md` riêng dù test đã đủ | Cần lập biên bản, không phải thêm test |

**Posting rules đã seed:** `UNC_PAID`, `BANK_FEE` (migration 011).
**ma_ct:** `UN1`

---

### 2C. BANK-STMT — Nhập sao kê ngân hàng

| Mã | Chức năng | Trạng thái | Migration | Test | Bằng chứng | Rủi ro còn lại |
|---|---|---|---|---|---|---|
| BK-STMT | Import Excel/CSV sao kê; chống trùng hash; cấu hình mẫu cột per-bank | ✅ DONE | 014 | `testBankStmtRecon.js` (24/24 PASS) | `loadBankStmtView`/`openBankStmtImportModal`/`openBankStmtLinesModal` (`public/app.js`) + API đã có (`src/controllers/bankStmtController.js`) | — |

**Bảng đã tạo:** `bank_statements`, `bank_statement_lines` (+ `UX_stmt_line_hash`), `bank_import_profiles`
**Chống trùng:** hash(ngày+tham chiếu+số tiền), UNIQUE INDEX — xác nhận qua test (import 2 dòng giống hệt trong 1 lần → chỉ nhận 1)
**Xem biên bản:** `acceptance/BK-STMT-RECON-UI.md`

---

### 2D. BANK-RECON — Đối chiếu sao kê

| Mã | Chức năng | Trạng thái | Migration | Test | Bằng chứng | Rủi ro còn lại |
|---|---|---|---|---|---|---|
| BK-RECON | n-n sao kê ↔ chứng từ; gợi ý tự động; khớp tay; báo cáo chênh lệch | ✅ DONE | 015 | `testBankStmtRecon.js` (24/24 PASS) | `loadBankReconView`/`openReconSuggestModal` + API (`src/controllers/bankReconController.js`) | — |

**Bảng đã tạo:** `bank_recon_links`
**Lỗi thật đã sửa (2026-07-07):** `GET /bank/recon/suggest` trả 500 do phép tính ngày không hợp lệ trong SQL (`@fromDt + (@toDt - @fromDt) / 2` — SQL Server không cho cộng/trừ 2 tham số `date`) — tồn tại từ khi viết endpoint, chưa từng được gọi thử bằng API thật cho tới khi viết test này.
**Xem biên bản:** `acceptance/BK-STMT-RECON-UI.md`

---

### 2E. Lõi hạch toán — P0/P1 fixes

| Mã | Chức năng | Trạng thái | Migration | Test | Bằng chứng | Rủi ro còn lại |
| --- | --- | --- | --- | --- | --- | --- |
| ACC-P0-01 | Period Lock: assertPeriodOpen trong update/delete/post/unpost | ✅ DONE | — | 8/26 test trong `testP0Fixes.js` | [CORE-P0-FIX.md](file:///f:/MiniERP/docs/project-audit/acceptance/CORE-P0-FIX.md) | — |
| ACC-P0-02 | Admin không bypass Period Lock | ✅ DONE | — | 4/26 test trong `testP0Fixes.js` | [CORE-P0-FIX.md](file:///f:/MiniERP/docs/project-audit/acceptance/CORE-P0-FIX.md) | — |
| ACC-P0-03 | validateDetailAccount: TK tổng hợp + TK rác + TK inactive | ✅ DONE | — | `testP0Fixes.js` + `testAccountingCoreFixes.js` | [CORE-P0-FIX.md](file:///f:/MiniERP/docs/project-audit/acceptance/CORE-P0-FIX.md) | — |
| ACC-P0-04 | acc_events UNIQUE (source_module, source_ref) WHERE status='2' | ✅ DONE | 012 + source_ref bao gồm dvcs | `testAccountingCoreFixes.js` | [COMMIT-38e2098](file:///f:/MiniERP/docs/project-audit/acceptance/COMMIT-38e2098-INDEPENDENT-REVIEW.md) mục D | FA: `DEP:period:dvcs`, TOOL: `ALLOC:period:dvcs` — đã nhúng ma_dvcs, không còn collision |
| ACC-P1-01 | FK vật lý ct00 → dmtk/dmkh | ⏸ DEFERRED | — | — | `accounting-core-fixes.md` Lỗi 6 | Cần audit orphan data ct00 trước |
| ACC-P1-02 | Chuẩn hóa trạng thái chứng từ ('0'/'2' → enum) | ⏸ DEFERRED | — | — | `accounting-core-fixes.md` Lỗi 7 | Phạm vi refactor toàn hệ thống, rủi ro cao |
| ACC-P1-03 | unpostVoucher lưu audit trail (ai/tại sao hủy ghi sổ) | ✅ DONE | 013 (ct00history + unposted_by/reason) | `testAccountingCoreFixes.js` | Migration 013 + voucherService.unpostVoucher ghi ct00history.unposted_by/reason | — |
| ACC-P1-04 | Dọn dữ liệu hỏng: orphan PK1 `APK10079281` TK tổng hợp 152 | ✅ DONE | — | SELECT xác nhận 0 dòng | GO-LIVE-READINESS.md: unpost→delete 2026-07-05, ct00/ph11/ct11 xác nhận 0 dòng | — |
| ACC-P1-05 | acc_events UNIQUE: nhúng ma_dvcs vào source_ref FA/TOOL | ✅ DONE | Nhúng trong code — không cần migration DB | `testAccountingCoreFixes.js` | Xem ACC-P0-04 ở trên | — |

---

### 2F. AR/AP cốt lõi

| Mã | Chức năng | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| AR-sổ | Sổ chi tiết công nợ phải thu theo đối tác (131) | ✅ DONE | `GET /api/v1/reports/ar-ap-ledger` (`reportController.getArApLedger`) + UI `loadArApLedgerView('131', ...)` — xem RPT-SoCN-T01 |
| AP-sổ | Sổ chi tiết công nợ phải trả theo đối tác (331) | ✅ DONE | Cùng API/view, tham số `tk=331` — xem RPT-SoCN-T02 |
| AR-AP-bù | Bù trừ công nợ AR/AP | 📋 TODO | Cần migration 016 |
| AR-AP-tuổi | Báo cáo tuổi nợ | 📋 TODO | Có thể làm từ ct00 + dmkh, không cần migration mới |

---

## Giai đoạn 3 — Tài sản & chi phí (FA/CCDC)

| Mã | Chức năng | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| FA-khấu-hao | Khấu hao tự động theo kỳ | ✅ DONE | migration 004, `testAccountingCoreFixes.js` |
| FA-ghi-tăng | Ghi tăng TS từ mua sắm | ⚠️ PARTIAL | API có, UI cơ bản có, thiếu luồng từ PO |
| FA-nâng-cấp | Ghi nâng cấp/sửa chữa lớn TS | 📋 TODO | — |
| FA-kiểm-kê | Kiểm kê TSCĐ | 📋 TODO | — |
| FA-thẻ | In thẻ TSCĐ | 📋 TODO | — |
| FA-sổ | Sổ TSCĐ (danh sách + lịch sử) | ⚠️ PARTIAL | Trang TSCĐ có, thiếu mẫu TT99 riêng |
| CCDC-phân-bổ | Phân bổ CCDC tự động | ✅ DONE | Cùng engine FA, migration 004 |
| CCDC-ghi-tăng | Ghi tăng CCDC | ⚠️ PARTIAL | Tương tự FA |
| PP-242 | Chi phí trả trước (242) dùng engine phân bổ chung | ✅ DONE | Phân bổ tháng từ CCDC engine |
| NAV-FA-CCDC | Tách 7 màn hình TSCĐ + 8 màn hình CCDC thành route/mode riêng (sửa lỗi "nhiều menu mở cùng 1 màn hình") | ✅ DONE | 2026-07-06, xem `acceptance/FIXED-ASSETS-NAVIGATION.md`. Decision `docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md` đã **duyệt + triển khai** (Checkpoint 14) — 5/8 màn hình từng PARTIAL nay `done`. NAV-T06 (2026-07-07) đã thêm ô giá bán/chi phí thanh lý cho `fa-disposal` → `done`; `tool-disposal` vẫn PARTIAL — xác minh lại: `tool_movements` không có cột tương đương (khác `fa_movements`), là thiếu tính năng ở tầng dữ liệu, không phải chỉ thiếu UI |

---

## Giai đoạn 4 — Mua hàng / Bán hàng / Kho / Sản xuất

> [!CAUTION]
> **Đa số vẫn BLOCKED** — chưa khảo sát nghiệp vụ NPL/ngành may (bước bắt buộc theo
> `docs/decisions/2026-07-03_chon_huong_phat_trien_erp_detmay.md`, đã xác minh lại là quyết định chính
> thức, không phải giả định sai — xem `docs/project-audit/11-blueprint-granular-status.md` mục 0).
> Không được tạo schema, bảng, hay API cho các chức năng `BLOCKED_BY_BUSINESS_DECISION` trước khi có
> khảo sát/Blueprint. Lý do: suy đoán nghiệp vụ dệt-may dẫn đến thiết kế sai và phải làm lại.

**2026-07-07: đã tách trạng thái theo TỪNG chức năng con** (không còn 1 dòng BLOCKED chung cho cả
module) — xem bảng đầy đủ tại **`docs/project-audit/11-blueprint-granular-status.md`**. Tóm tắt:

| Module | Trạng thái tổng quan | Chi tiết |
| --- | --- | --- |
| Mua hàng | Hỗn hợp | Đã DONE: công nợ phải trả (báo cáo), thanh toán (UNC). `NEEDS_CLARIFICATION`: đề nghị mua, hóa đơn mua tối thiểu, phân bổ chi phí. `BLOCKED`: PO, GRN, trả hàng |
| Bán hàng | Hỗn hợp | Đã DONE: hóa đơn bán (SALES-INV-T01), công nợ phải thu, thu tiền (BC1). `NEEDS_CLARIFICATION`: báo giá, giảm giá sau bán. `BLOCKED`: SO, xuất kho, trả hàng |
| Kho | BLOCKED toàn bộ | Mọi chức năng đều cần master data NPL/khảo sát nghiệp vụ trước |
| Sản xuất | BLOCKED toàn bộ | Đặc thù ngành may rõ rệt (BOM, định mức, chuyền may, giá thành theo mã hàng) |

**Workaround vận hành:** nhập bút toán tổng hợp qua PK1 cuối kỳ (cho các phần còn BLOCKED).

> [!NOTE]
> **SALES-INV-T01 (2026-07-07) — ngoại lệ đã duyệt trực tiếp, không mở khóa toàn bộ Bán hàng.**
> Menu `ar-invoice` ("Hóa đơn bán hàng cần hạch toán") được người phụ trách dự án phê duyệt một phạm vi
> tối thiểu header-only: hóa đơn (số, ngày, KH, tiền hàng/thuế/tổng, TK do kế toán chọn), vòng đời
> draft→confirmed→posted, hạch toán qua PostingEngine (`SALES_INV_POST`, ma_ct `HD1`). **Không bao gồm**
> SO, giao hàng, xuất kho, giá vốn, tồn kho — các phần đó **vẫn BLOCKED**, chờ đúng Blueprint Bán hàng.
> Xem `docs/decisions/2026-07-07_sales-invoice-minimal-scope.md` và
> `docs/project-audit/acceptance/SALES-INV-T01.md`. Migration 016.

---

## Giai đoạn 5 — Nhân sự & lương nâng cao

| Mã | Chức năng | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| PAY-core | Tính lương, BHXH, Công đoàn, duyệt, hạch toán | ✅ DONE | migration 005-006, testAccountingCoreFixes |
| PAY-import | Import chấm công từ Excel thật | 🔴 BLOCKED | Chờ file mẫu chấm công từ phòng nhân sự |
| PAY-adj | Điều chỉnh công trên UI | ⚠️ PARTIAL | API CRUD đầy đủ (`/payroll/adjustments`) + UI (`loadPayAdjView`) đã wire; `FEATURE_REGISTRY` giữ `partial` vì tạo mới thật qua UI còn vướng lỗi validate nghiệp vụ — xem PAY-ADJ-T01 |
| PAY-slip | Phiếu lương UI + print | ⚠️ PARTIAL | API + UI (`loadPaySlipView`) đã wire; chỉ mới xác nhận được trạng thái danh sách rỗng (chưa có kỳ lương nào đã chạy để xem chi tiết thật) — xem PAY-SLIP-T01 |
| PAY-report | Báo cáo lương/BHXH tháng | 📋 TODO | — |
| PAY-payment | Thanh toán lương (Nợ 334 / Có 111/112) | 📋 TODO | Workaround: PC1/BN1 thủ công |
| TNCN | Thuế TNCN tự động (biểu lũy tiến) | 📋 TODO | Chờ file mẫu + xác nhận khoản khấu trừ |

---

## Giai đoạn 6 — Báo cáo TT99 & nghiệm thu

| Mã | Chức năng | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| RPT-B01 | Bảng CĐKT (B01-DN) | ✅ DONE | Template, API, UI, Excel |
| RPT-B02 | KQKD (B02-DN) | ✅ DONE | View riêng `loadBctcB02View()`, menu `bctc-b02`, `FEATURE_REGISTRY` = done |
| RPT-B03 | LCTT (B03-DN) | ✅ DONE | View riêng `loadBctcB03View()`, menu `bctc-b03`, `FEATURE_REGISTRY` = done |
| RPT-B05 | Thuyết minh BCTC (B05-DN) | 📋 TODO | Bắt buộc TT99 |
| RPT-CDPS | Bảng CĐPS | ✅ DONE | — |
| RPT-NKC | Nhật ký chung | ✅ DONE | — |
| RPT-SoCai | Sổ cái tài khoản | ✅ DONE | — |
| RPT-SoCT | Sổ chi tiết TK | ✅ DONE | — |
| RPT-SoCN-KH | Sổ chi tiết CN phải thu (KH) | ✅ DONE | `GET /api/v1/reports/ar-ap-ledger?tk=131` + `loadArApLedgerView` |
| RPT-SoCN-NCC | Sổ chi tiết CN phải trả (NCC) | ✅ DONE | `GET /api/v1/reports/ar-ap-ledger?tk=331` + `loadArApLedgerView` |
| RPT-Excel | Excel export Sổ cái, NKC | ⚠️ PARTIAL | Thiếu một số mẫu |
| RPT-BCGT | BCLCTT gián tiếp | 📋 TODO | — |
| UAT | UAT từng phân hệ + ký biên bản | 📋 TODO | Sau khi PILOT READY |
| HDSD | Tài liệu hướng dẫn sử dụng | 📋 TODO | — |

---

## Nguyên tắc thực thi bắt buộc (mọi ticket)

1. Đọc source/DB → trình hiện trạng → phương án → **chờ duyệt nếu đổi schema** → làm trên DEV → test → báo cáo.
2. Bút toán chỉ qua Posting Engine (`postEvent`); tài khoản lấy từ `posting_rules`.
3. Migration luôn kèm rollback + script kiểm tra trước/sau.
4. Không dùng float cho tiền; transaction khi ghi nhiều bảng; audit log đầy đủ.
5. Nghiệm thu một chức năng = cập nhật `FEATURE_REGISTRY` sang `done` (badge tự mất) + thêm dòng vào `08-acceptance-results.md`.
6. Không đổi tên/số migration đã áp dụng. Số mới bắt đầu từ **013**.
7. Blueprint phải ký trước khi viết code cho Mua/Bán/Kho/Sản xuất.
