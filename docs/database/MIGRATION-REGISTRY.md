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
| 005 | `005_payroll_up.sql` | `005_payroll_down.sql` | Tạo `pr_components`, `pr_run_headers`, `pr_run_lines`, `pr_salary_payments`, `pr_payment_lines` | Lương | ✅ Đã chạy | — |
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
| **016** | AR/AP bù trừ: `ap_ar_offset_links` | P2 |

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
