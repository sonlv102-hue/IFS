# MIGRATION REGISTRY — MiniERP

**Nguồn sự thật:** file thực tế trong `scripts/migrations/`
**Ngày đồng bộ:** 2026-07-06
**DB:** `MinERP_DEV` (MSSQL)

---

> [!IMPORTANT]
> Không đổi tên hoặc số migration đã áp dụng. Mọi cột "Mục đích thực tế" phản ánh nội dung
> file SQL/JS thực tế, không phải kế hoạch ban đầu.

---

## Bảng registry đầy đủ

| # | File UP | File DOWN | Mục đích thực tế | Module | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- |
| 001 | `001_tt99_reporting_up.sql` | `001_tt99_reporting_down.sql` | Tạo bảng `report_templates` + cấu hình BCTC TT99 | BCTC | ✅ Đã chạy | — |
| 002 | `002_seed_tt99_templates.js` | — | Seed dữ liệu mẫu TT99 (B01/B02/B03 + CĐPS + NKC + sổ TK) | BCTC | ✅ Đã chạy | Không có DOWN |
| 003a | `003_add_admin_manage.js` | — | Thêm permission `admin.manage` vào role admin | Auth | ✅ Đã chạy | Không có DOWN |
| 003b | `003_create_currency_tables.js` | — | Tạo `currencies`, `exchange_rates` | Tiền tệ | ✅ Đã chạy | Không có DOWN |
| 004a | `004_add_missing_permissions.js` | — | Bổ sung permission còn thiếu | Auth | ✅ Đã chạy | Không có DOWN |
| 004b | `004_fa_tool_up.sql` | `004_fa_tool_down.sql` | Tạo `fixed_assets`, `fa_depreciation_runs`, `tool_items`, `tool_allocation_runs`, **`acc_events`** (bảng gốc), `posting_rules`, `period_unlock_log` | TSCĐ / CCDC / PostingEngine | ✅ Đã chạy | `acc_events` được tạo ở đây, chưa có UNIQUE |
| 005 | `005_payroll_up.sql` | `005_payroll_down.sql` | Tạo `hr_employees`, `hr_attendance_codes`, `hr_attendance`, `pr_components`, `pr_runs`, `pr_run_lines` | Lương | ✅ Đã chạy | Đính chính 2026-07-07: mô tả cũ ghi nhầm `pr_run_headers`/`pr_salary_payments`/`pr_payment_lines` — 3 bảng này **không tồn tại** trong migration thật (xác nhận qua `sys.columns` + đọc trực tiếp file .sql khi làm PAY-PAYMENT-T01). Tên bảng header thật là `pr_runs`; thanh toán lương dùng cột thêm vào `pr_runs` ở migration 018, không phải bảng riêng |
| 006 | `006_insurance_up.sql` | `006_insurance_down.sql` | Tạo `ins_rule_versions`, `ins_run_headers`, `ins_run_lines`, `ins_expense_map`, `union_run_headers`, `union_run_lines` | BHXH / Công đoàn | ✅ Đã chạy | — |
| 007 | `007_seed_interim_templates.js` | — | Seed template đóng sổ tạm (621/622/627 → 154) | Kết chuyển | ✅ Đã chạy | Không có DOWN |
| 008 | `008_create_accounting_periods.js` | — | Tạo `accounting_periods`, `period_unlock_log`; seed kỳ kế toán | Kỳ kế toán | ✅ Đã chạy | Không có DOWN |
| 009 | `009_company_settings_up.sql` | `009_company_settings_down.sql` | Hợp thức hóa `company_settings` (tạo nếu chưa có + seed 18 key mặc định) | Cấu hình DN | ✅ Đã chạy | Idempotent — bảng đã tồn tại trước migration |
| 010 | `010_bank_accounts_up.sql` | `010_bank_accounts_down.sql` | Tạo `dm_bank_accounts` — danh mục TK ngân hàng doanh nghiệp | BANK-MASTER | ✅ Đã chạy | BK-T01 DONE |
| 011 | `011_unc_up.sql` | `011_unc_down.sql` | Tạo `bank_payment_orders`, `bank_payment_order_refs`; seed posting rules `UNC_PAID`, `BANK_FEE` | BANK-UNC | ✅ Đã chạy | UNC 6 trạng thái DONE |
| 012 | `012_accounting_core_fixes_up.sql` | `012_accounting_core_fixes_down.sql` | ① Filtered UNIQUE index `UX_acc_events_active_source` trên `acc_events(source_module, source_ref) WHERE status='2'` ② Seed posting rule `FX_REVALUE` | PostingEngine / FX | ✅ Đã chạy | **Không phải BANK-RECON** — xem lịch sử mâu thuẫn bên dưới |
| 013 | `013_ct00history_audit_up.sql` | `013_ct00history_audit_down.sql` | Thêm cột `ct00history.unposted_by`/`unpost_reason` — audit trail khi hủy ghi sổ | PostingEngine | ✅ Đã chạy (2026-07-06) | ACC-P1-T03 DONE |
| 014 | `014_bank_stmt_up.sql` | `014_bank_stmt_down.sql` | Tạo `bank_statements`, `bank_statement_lines` (+ `UX_stmt_line_hash` chống trùng), `bank_import_profiles`; seed permission `bank.edit` | BANK-STMT | ✅ Đã chạy (2026-07-06) | BK-STMT-T01 DONE (2026-07-07) — xem `acceptance/BK-STMT-RECON-UI.md` |
| 015 | `015_bank_recon_up.sql` | `015_bank_recon_down.sql` | Tạo `bank_recon_links` (n-n sao kê ↔ chứng từ) | BANK-RECON | ✅ Đã chạy (2026-07-06) | BK-RECON-T01 DONE (2026-07-07) — xem `acceptance/BK-STMT-RECON-UI.md` |
| 016 | `016_sales_invoice_up.sql` | `016_sales_invoice_down.sql` | Tạo `sales_invoices` (header-only); seed posting rule `SALES_INV_POST`; seed permission `sales_invoice.view`/`sales_invoice.manage` | SALES-INV-T01 | ✅ Đã chạy (2026-07-07) | Phạm vi tối thiểu đã duyệt — `docs/decisions/2026-07-07_sales-invoice-minimal-scope.md`. Mã ct `HD1` tái dùng từ danh mục `dmct` legacy (chưa từng phát sinh) |
| 017 | `017_report_disclosures_up.sql` | `017_report_disclosures_down.sql` | Tạo `report_disclosure_sections`, `report_disclosure_entries`; seed permission `reports.manage`. Seed nội dung riêng: `017_seed_report_disclosures.js` (9 phần chuẩn B09-DN, trích nguyên văn TT99/2025) | RPT-B05-T01 | ✅ Đã chạy (2026-07-07) | Không dùng lại `report_templates`/`report_lines` vì B05 là văn bản tự soạn, không phải công thức số học |
| 018 | `018_payroll_payment_up.sql` | `018_payroll_payment_down.sql` | Thêm cột thanh toán vào `pr_runs` (`payment_status/payment_tk/payment_date/payment_acc_event_id/paid_by/paid_at`); seed posting rule `PR_PAYMENT` (Nợ 334/Có 111,112) | PAY-PAYMENT-T01 | ✅ Đã chạy (2026-07-07) | Không tạo bảng "phiếu thanh toán" riêng — `pr_runs` đã là chứng từ nguồn hợp lệ |
| 019 | `019_purchase_invoice_up.sql` | `019_purchase_invoice_down.sql` | Tạo `purchase_invoices` (header) + `purchase_invoice_lines` (dòng STOCK/EXPENSE_SERVICE) + `goods_receipts`/`goods_receipt_lines` (phiếu nhập tối thiểu) + `inventory_balances` (tồn kho cơ bản, chỉ số lượng — không FIFO/AVCO/xuất kho); seed posting rule `PURCHASE_INV_POST` (Nợ 152/153/156/211/241/627/641/642/622/133 / Có 331); seed permission `purchase_invoice.view`/`purchase_invoice.manage` | PUR-INV-MIN-T01 | ✅ Đã chạy (2026-07-08) | Phạm vi theo quyết định `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 2. Mã ct mới `HDM1` (không dùng `PN1`/`PNC` legacy — xác nhận `dmct` không có FK/code nào đọc). `tk_thue` trên `purchase_invoice_lines` là suy luận kỹ thuật thêm ngoài văn bản quyết định (thuế cần TK riêng, cùng mẫu `tk_co_thue` của `sales_invoices`) |
| 020 | `020_widen_ma_ct_up.sql` | `020_widen_ma_ct_down.sql` | Mở rộng `ma_ct`/`stt_rec`: `ct00`/`ct00history` CHAR(3)→VARCHAR(10) và CHAR(11)→VARCHAR(20); `acc_events` VARCHAR(3)→VARCHAR(10) và VARCHAR(11)→VARCHAR(20) (NOT NULL giữ nguyên) | ACC-CORE (phát sinh từ PUR-INV-MIN-T01) | ✅ Đã chạy (2026-07-08) | Phát hiện khi test PUR-INV-MIN-T01: `ma_ct='HDM1'` (4 ký tự) bị truncate — cột vốn CHAR(3) toàn hệ thống (mọi mã cũ PK1/PT1/PC1/BC1/BN1/HD1/BH1/CL1/KH1/LG1/PB1/TL1/UN1 đều đúng 3 ký tự). Đã audit FK/CHECK/computed-column (không có phụ thuộc); `acc_events` do dự án tự tạo (migration 004b), `ct00`/`ct00history` là bảng legacy nhưng không có phụ thuộc chặn. Người phụ trách dự án chọn PHƯƠNG ÁN A (mở rộng cột) thay vì rút ngắn mã. Phải DROP/CREATE lại `IX_CT00_ma_ct`/`IX_CT00_stt_rec` và UNIQUE constraint trên `acc_events.stt_rec` (đặt tên rõ ràng `UQ_acc_events_stt_rec`) vì ALTER COLUMN không tự rebuild index. Kèm sửa bug `postingEngine.js:nextSttRec()` — cắt chuỗi hardcode `slice(7)` giả định ma_ct luôn 3 ký tự, đổi thành `slice(prefix.length)` |
| 021 | `021_purchase_cost_allocation_up.sql` | `021_purchase_cost_allocation_down.sql` | Tạo `purchase_cost_allocations` (header) + `purchase_cost_allocation_lines` (mỗi dòng = 1 `goods_receipt_line` được phân bổ, snapshot Q/R/S + tỷ lệ + tách phần 156/632); thêm `goods_receipt_lines.so_luong_da_xuat` (truy vết tiêu thụ theo lô — cơ chế tối thiểu bắt buộc theo quyết định, mặc định 0 vì chưa có Xuất kho); seed posting rule `PURCHASE_ALLOC_POST` (Nợ 156,632 / Có 331,111,112); seed permission `purchase_allocation.view`/`purchase_allocation.manage` | PUR-ALLOC-T01 | ✅ Đã chạy (2026-07-08) | Phạm vi theo `docs/decisions/2026-07-08_pur-alloc-scope-confirmation.md` — bắt buộc đủ 3 trường hợp (còn nguyên/bán một phần/bán hết), không giới hạn bản đầu. `cr_prefixes` 331,111,112 là suy luận kỹ thuật (không có trong văn bản, TK Có do kế toán chọn tùy chứng từ chi phí gốc). Gặp 2 lỗi cú pháp SQL Server khi viết: (1) tách ADD COLUMN + ALTER...ADD CONSTRAINT thành 2 statement riêng trong cùng batch → "Invalid column name" (deferred name resolution); (2) CHECK constraint so sánh 2 cột viết dạng inline theo cột → lỗi 8141 "Column CHECK constraint references another column" — phải viết dạng table-constraint (có dấu phẩy) trong CÙNG 1 câu `ALTER TABLE ADD` |
| 022 | `022_inventory_issue_ledger_up.sql` | `022_inventory_issue_ledger_down.sql` | Thêm `purchase_cost_allocations.source_mode` (CHECK khóa cứng `= 'DIRECT'` — REALLOCATION là ticket sau); tạo `inventory_issue_allocations` (ledger chi tiết từng chuyển động tiêu thụ/đảo/trả lại theo `goods_receipt_line_id` — nguồn dữ liệu CHUẨN cho R/Q/S, `so_luong_da_xuat` chỉ còn là cache đối chiếu) | PUR-ALLOC-T01 (sửa theo quyết định chỉnh sửa 2026-07-08) | ✅ Đã chạy (2026-07-08) | Người phụ trách dự án yêu cầu sửa 2 điểm sau khi review thiết kế ban đầu: (1) TK Có 331/111/112 chỉ đúng khi chứng từ phân bổ ĐỒNG THỜI là nơi ghi nhận chi phí lần đầu (`DIRECT`) — nếu chi phí đã ghi ở TK chờ phân bổ khác (`REALLOCATION`, vd 242/154) thì sẽ ghi trùng công nợ/tiền; bản đầu CHỈ hỗ trợ `DIRECT`, chặn cứng ở DB. (2) `so_luong_da_xuat` (migration 021) không được là nguồn duy nhất xác định hàng đã bán — phải có ledger chi tiết chứng minh từng chuyển động, cache chỉ dùng để tăng tốc và phải đối chiếu được |
| 023 | `023_fix_alloc_posting_rule_up.sql` | `023_fix_alloc_posting_rule_down.sql` | Sửa `posting_rules.dr_prefixes` của `PURCHASE_ALLOC_POST`: `156,632` → `152,153,156,632` | PUR-ALLOC-T01 | ✅ Đã chạy (2026-07-08) | Phát hiện khi chạy test thật: `156` trong văn bản quyết định là ví dụ minh họa ("Nợ 156: phần hàng còn tồn"), không phải TK thật của công ty — dòng STOCK của `PUR-INV-MIN-T01` dùng TK 152 (nguyên vật liệu, công ty dệt may) chứ không phải 156 (hàng hóa). Đồng bộ với tập TK "tồn kho" hợp lệ mà `PURCHASE_INV_POST` (migration 004b/019) đã dùng cho dòng STOCK (`152,153,156,...`) |
| 024 | `024_sales_discount_up.sql` | `024_sales_discount_down.sql` | Tạo `sales_discounts` (header) + `sales_discount_lines` (mỗi dòng = 1 lần giảm giá cho 1 `sales_invoice_id` + 1 mức thuế suất gốc — hỗ trợ 1 chứng từ điều chỉnh nhiều hóa đơn); seed posting rule `SALES_DISCOUNT_POST` (Nợ 511,3331 / Có 131,111,112); seed permission `sales_discount.view`/`sales_discount.manage` | SALE-DISC-T01 | ✅ Đã chạy (2026-07-08) | Phạm vi theo `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 4. Chỉ áp dụng hóa đơn ĐÃ `posted` (hóa đơn `draft` sửa trực tiếp qua `updateInvoice()` có sẵn). "Giá trị còn có thể giảm" tính ĐỘNG từ `SUM(sales_discount_lines)` các chứng từ đã `posted` — không thêm cột lũy kế vào `sales_invoices` (giữ đúng "không sửa trực tiếp hóa đơn gốc") |
| 025 | `025_sales_quote_up.sql` | `025_sales_quote_down.sql` | Tạo `sales_quotes` (header, `converted_invoice_id` FK → `sales_invoices`) + `sales_quote_lines` (theo từng dòng hàng hóa/dịch vụ, `ma_hang` tự do — không FK, cho phép NULL); **KHÔNG** seed `posting_rules`/mã `dmct` — báo giá không hạch toán | SALE-QUOTE-T01 | ✅ Đã chạy (2026-07-09) | Phạm vi theo `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 3. Bảng độc lập hoàn toàn với Posting Engine (đúng "Ảnh hưởng kỹ thuật" của quyết định). Chuyển đổi (`accepted → converted`) tái dùng `salesInvoiceService.createInvoice()` có sẵn (patch thêm tham số `externalTx` tùy chọn để atomic với `UPDATE sales_quotes SET converted_invoice_id=...`) thay vì viết lại logic tạo hóa đơn — không thêm cột nào vào `sales_invoices` đã duyệt trước đó |
| 026 | `026_widen_ct00_so_ct_up.sql` | `026_widen_ct00_so_ct_down.sql` | Mở rộng `ct00.so_ct`/`ct00history.so_ct`: `CHAR(16)` → `VARCHAR(30)` | DB-FIELD-WIDTH-T01 | ✅ Đã chạy (2026-07-09) | Phát hiện phụ từ `SALES-INV-T01` Playwright verify: `sales_invoices.so_hd VARCHAR(20)` vượt `ct00.so_ct CHAR(16)` cũ, gây lỗi hạch toán "String or binary data would be truncated". Rà soát đủ 5 luồng (mua/bán/phân bổ chi phí/phiếu thu-chi/thanh toán) xác nhận mismatch có thật ở 5/6 nguồn (`sales_invoices.so_hd` VARCHAR(20), `sales_discounts.so_ct`/`purchase_invoices.so_hd_ncc`/`purchase_cost_allocations.so_ct` VARCHAR(30), `bank_payment_orders.so_unc` VARCHAR(20)) — chứng từ cũ PK1/PT1/PC1/BC1/BN1 KHÔNG bị ảnh hưởng (header `ph11/ph41/ph46/ph51/ph56.so_ct` vốn đã `CHAR(16)` khớp sẵn). Widen đúng 30 ký tự (width lớn nhất đang khai báo). Audit phụ thuộc: chỉ 1 index `IX_CT00_so_ct` (DROP/CREATE lại), 0 CHECK/FK/computed column, 1 trigger `trg_delete_ct00` chỉ copy cột thẳng (an toàn). `ALTER COLUMN` trên bảng 329.862 dòng vượt timeout mặc định 15s của `run_migration.js` — chạy lại lần 2 an toàn nhờ guard idempotent. Xác nhận dữ liệu thật đã kẹt trước đó (hóa đơn test `#1122`, `last_post_error` truncation) hạch toán thành công ngay sau migration. Xem `docs/project-audit/acceptance/DB-FIELD-WIDTH-T01.md` |
| 027 | `027_voucher_lifecycle_up.sql` | `027_voucher_lifecycle_down.sql` | Thêm CHECK constraint MỚI (trước đây không có) trên `ph11`/`ph41`/`ph46`/`ph51`/`ph56.status`: `IN ('0','1','2','3','4')` — giữ nguyên kiểu cột `CHAR(1)` và 2 giá trị cũ (`0`=Nháp,`2`=Đã ghi sổ), thêm `1`=Chờ duyệt/`3`=Đã duyệt/`4`=Đã hủy. Seed `company_settings` (`require_approval_default='false'`, nhóm `approval`) — không tạo bảng mới, tái dùng key-value có sẵn | IFS-G1-VOUCHER-LIFECYCLE-T01 | ✅ Đã chạy (2026-07-09) | Phát sinh từ Ưu tiên 0 (`IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01`) → Giai đoạn 1 lõi kế toán. Khảo sát trước khi chạy: 0 giá trị lạ ngoài `0`/`2`/NULL trong dữ liệu hiện có (226 dòng NULL là dữ liệu cũ trước dự án, không vi phạm CHECK `IN()` vì SQL Server coi NULL thỏa constraint); chỉ 2 file code thật đụng 5 bảng này (`voucherController.js`/`voucherService.js` — 18/20 "file" trong grep ban đầu là false positive, đụng bảng khác dùng chung quy ước `0`/`2` như `ct00`/`acc_events`/`fa_dep_schedules`/`ins_runs`/`pr_runs`/`dmtk.tk_status`). Cấu hình "bắt buộc duyệt" override theo `ma_ct` qua key `require_approval_{ma_ct}` trong `company_settings`, không có bảng riêng. Down script chặn rollback nếu còn chứng từ ở status 1/3/4. Xem `docs/project-audit/acceptance/IFS-G1-VOUCHER-LIFECYCLE-T01.md` |
| 028 | `028_action_permission_up.sql` | `028_action_permission_down.sql` | Seed 8 permission mới: `cash.update`/`cash.delete`/`cash.approve`/`cash.cancel`, `bank.update`/`bank.delete`/`bank.approve`/`bank.cancel` — mirror mô hình `jv` (6 quyền chi tiết) sang `cash`/`bank` (trước đây chỉ có `view`/`create`, mọi hành động khác dùng chung `create`). Gán ngay trong migration cho role hiện có: Kế toán trưởng + Quản trị hệ thống = đủ 8; Kế toán viên = chỉ `update`/`delete` (không `approve`/`cancel`); Thủ quỹ = không đổi | IFS-G1-ACTION-PERMISSION-T01 | ✅ Đã chạy (2026-07-09) | Phát hiện thêm: `jv.update` tồn tại trong `permissions`/`role_permissions` từ trước (`setupDb.js`) nhưng CHƯA TỪNG được `authMiddleware.js` kiểm tra — route PUT dùng chung action `'write'` → `jv.create`. Đã tách action `'update'` riêng cho cả 3 nhóm (jv/cash/bank), sửa `server.js` route PUT dùng `requireVoucherPermission('update')`. Xem `docs/project-audit/acceptance/IFS-G1-ACTION-PERMISSION-T01.md` |

**Lưu ý đánh số:** kế hoạch cũ (xem mục "Migration tiếp theo còn trống" bản trước) từng dự kiến 013=BANK-STMT/014=BANK-RECON/015=ma_dvcs fix. Thực tế triển khai: 013 dùng cho ACC-P1-T03 (audit trail, ưu tiên hơn vì đã duyệt trước), 014/015 mới là BANK-STMT/BANK-RECON. Fix `ma_dvcs` trong `source_ref` (ACC-P1-05/ACC-015-T01) được nhúng thẳng trong code (`FixedAssetService`/`ToolService`), **không cần migration DB riêng** — không dùng số 015 cho việc đó.

---

## Mâu thuẫn đã sửa

Kế hoạch `07-implementation-plan.md` cũ gán **migration 011 = BANK-STMT** và **migration 012 = BANK-RECON** — sai so với file thực tế:

| Kế hoạch cũ ghi | Thực tế | Hành động |
| --- | --- | --- |
| Migration 011 = `bank_statement_lines` (BANK-STMT) | Migration 011 = `bank_payment_orders` (UNC) | **Đã sửa** trong 07-implementation-plan.md |
| Migration 012 = `bank_recon_links` (BANK-RECON) | Migration 012 = `acc_events` UNIQUE + FX rule | **Đã sửa** trong 07-implementation-plan.md |

## Migration tiếp theo còn trống

| Số | Dùng cho | Ưu tiên |
| --- | --- | --- |
| **029** | AR/AP bù trừ: `ap_ar_offset_links` — 028=IFS-G1-ACTION-PERMISSION-T01 đã dùng | Chưa xác định — chờ quyết định phạm vi tiếp theo (`IFS-G1-AUDIT-LOG-T01` theo đúng thứ tự Giai đoạn 1 đã chốt, có thể không cần bảng mới nếu tái dùng `audit_logs` sẵn có) |

Rủi ro migration 012 (rollback `postPeriod` khi ≥ 2 chi nhánh cùng kỳ) đã được xử lý — xem ghi chú
đánh số ở bảng registry phía trên (nhúng `ma_dvcs` vào `source_ref` trong code, không cần migration).
Orphan data `ct00` (`APK10079281`) đã dọn — xem `08-acceptance-results.md`. `unpostVoucher` audit
trail đã DONE qua migration 013.

---

## Kiểm tra nhanh

```sql
-- Xác nhận migration 012 đã tạo index
SELECT name, filter_definition FROM sys.indexes
WHERE object_id = OBJECT_ID('dbo.acc_events')
  AND name = 'UX_acc_events_active_source';
-- Kết quả mong đợi: 1 dòng, filter = ([status]='2')

-- Xác nhận FX_REVALUE rule
SELECT event_code, dr_prefixes, cr_prefixes FROM posting_rules WHERE event_code = 'FX_REVALUE';

-- Rủi ro multi-branch (migration 015 cần sửa)
-- Nếu có 2 dòng acc_events cùng source_ref khác ma_dvcs mà status='2' → lỗi
SELECT source_module, source_ref, COUNT(*) AS cnt
FROM acc_events WHERE status = '2'
GROUP BY source_module, source_ref HAVING COUNT(*) > 1;
-- Kết quả mong đợi: 0 dòng (với DB 1 chi nhánh hiện tại)
```

*Cập nhật: 2026-07-06 | Người cập nhật: Claude Sonnet 5.*
