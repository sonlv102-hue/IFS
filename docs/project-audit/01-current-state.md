# 01 — Hiện trạng hệ thống (đường cơ sở)

Ngày lập: 2026-07-05
Người thực hiện: Claude (rà soát tự động toàn hệ thống)

## 1. Đường cơ sở source code

| Hạng mục | Giá trị |
| ---------- | --------- |
| Branch | `master` |
| Commit gốc | `f47c5b9` — Feature: Subledger modules (FA/CCDC/Payroll/Insurance) via central Posting Engine, TT99 FS engine, currency/FX, user admin |
| Thay đổi chưa commit (trước rà soát) | `public/app.js`, `server.js`, `package.json`, `package-lock.json`, `docs/PROJECT_STATUS.md`; file mới: `src/controllers/exportController.js`, `src/controllers/companyController.js`, `src/services/reportExportService.js` |
| Nội dung chưa commit | Feature "Xuất Excel BCTC/CĐPS" + "Thiết lập doanh nghiệp" đang làm dở (frontend + controller có, **route chưa nối** — đã nối trong đợt rà soát này) |

> ⚠ Ghi nhận: trong lúc rà soát có phiên làm việc khác đang sửa đồng thời `server.js` và `public/app.js` (phần Kết chuyển cuối kỳ / Company Settings). Đã phát hiện và gỡ một lần trùng import/route trong `server.js`.

## 2. Đường cơ sở database

| Hạng mục | Giá trị |
| ---------- | --------- |
| DB phát triển | `MinERP_DEV` (SQL Server, host cấu hình qua biến môi trường) |
| DB gốc (chỉ đọc) | `MinERP` |
| DB cũ KHÔNG dùng | `MiniERP`, `MiniERP_DEV` (bản cũ trùng tên gần giống) |
| Backup đường cơ sở | `F:\MiniERP\Database\MinERP_DEV_20260705_audit_baseline.bak` (COPY_ONLY, 304.438 pages ≈ 2,3 GB, backup thành công 2026-07-05) |
| Backup DB gốc sẵn có | `F:\MiniERP\Database\MinERP_20260703_copyonly.bak` |

### Migration hiện có (scripts/migrations/)

| # | File | Nội dung | Rollback |
| --- | ------ | ---------- | ---------- |
| 001 | `001_tt99_reporting_up.sql` | Khung báo cáo TT99 (report_frameworks, report_templates, report_lines, report_cashflow_rules) | `001_tt99_reporting_down.sql` |
| 002 | `002_seed_tt99_templates.js` | Seed mẫu B01/B02/B03 TT99 | re-run 001 down |
| 003 | `003_add_admin_manage.js`, `003_create_currency_tables.js` | Quyền admin.manage; currencies + exchange_rates | script tự chứa |
| 004 | `004_fa_tool_up.sql`, `004_add_missing_permissions.js` | TSCĐ + CCDC (fa_assets, fa_books, fa_dep_schedules, fa_movements, tool_items, tool_alloc_schedules, tool_movements) + posting_rules/acc_events | `004_fa_tool_down.sql` |
| 005 | `005_payroll_up.sql` | Chấm công – lương (hr_employees, hr_attendance, hr_attendance_codes, pr_components, pr_runs, pr_run_lines) | `005_payroll_down.sql` |
| 006 | `006_insurance_up.sql` | BHXH & Công đoàn (ins_rule_versions, ins_expense_map, ins_runs, ins_run_lines) | `006_insurance_down.sql` |
| 007 | `007_seed_interim_templates.js` | Seed mẫu báo cáo giữa niên độ | script tự chứa |
| 008 | `008_create_accounting_periods.js` | accounting_periods + period_unlock_log | script tự chứa |
| (chưa có file) | — | Bảng `company_settings` (18 dòng) tồn tại trong DEV **không có migration tương ứng** → cần bổ sung migration 009 hợp thức hóa | — |

## 3. Kết quả chạy test hiện có (2026-07-05)

| Bộ test | Kết quả | Ghi chú |
| --------- | --------- | --------- |
| `src/config/testLogin.js` | ✅ PASS | Login + dashboard metrics OK |
| `src/config/testVouchers.js` | ✅ PASS | CRUD + ghi sổ/hủy ghi sổ PK1 trọn vòng đời |
| `src/config/testReports.js` | ✅ PASS | CĐPS 158 TK, sổ chi tiết, NKC 1000 dòng, audit logs |
| `src/config/testStability.js` | ✅ PASS | Rollback transaction, chặn mất cân đối, two-pointer offset, 30 truy vấn song song 0 lỗi |

**Quan sát hiệu năng:** 30 truy vấn dashboard song song mất 31,1s (~1s/truy vấn) — chấp nhận được ở DEV, cần theo dõi khi dữ liệu lớn.

`package.json` **chưa có** lệnh `npm test` thật (đang là placeholder `exit 1`) — xem kế hoạch 07.

## 4. Lỗi phát hiện khi rà soát (trước khi sửa)

| Mã | Mô tả | Mức độ | Trạng thái |
| ---- | ------- | -------- | ----------- |
| BUG-001 | Menu "Báo Nợ" gắn `BC1` (báo có), menu "Báo Có / UNC" gắn `BN1` (báo nợ) — **nhãn gắn chéo loại chứng từ** | BROKEN | ✅ Đã sửa |
| BUG-002 | `navigateTo` làm mất `voucherType`: mọi menu tiền mặt mở PC1, mọi menu ngân hàng mở BN1 → **không thể mở danh sách PT1, BC1 từ menu** | BROKEN | ✅ Đã sửa |
| BUG-003 | `loadAccountingFlowView()` viết đầy đủ nhưng `navigateTo` thiếu nhánh `accounting-flow` → menu rơi vào trang "Sắp có" (dead code) | BROKEN | ✅ Đã sửa |
| BUG-004 | Frontend "Thiết lập doanh nghiệp" gọi `/api/v1/company/settings` nhưng server.js không có route (controller đã viết, chưa nối) | BROKEN | ✅ Đã sửa |
| BUG-005 | Badge "Sắp có" hard-code theo danh sách `isReal` trong `buildLeafItem` — các view đã làm xong (`setup-currency`, `fx-revalue`, `closing-entries`) vẫn hiện "Sắp có" | Sai nhãn | ✅ Đã sửa (FEATURE_REGISTRY) |
| OBS-001 | Token JWT chấp nhận qua query string (`?token=`) cho print/export — tiện popup nhưng token lộ trong URL/history | Bảo mật (thấp, nội bộ) | Ghi nhận, xử lý ở kế hoạch 07 |
| OBS-002 | Menu gộp "Báo Có / UNC" sai nghiệp vụ (2 nghiệp vụ khác nhau) | Thiết kế | ✅ Đã tách — UNC là mục riêng (đang TODO backlog BANK-UNC) |
| OBS-003 | Bảng `company_settings` không có migration | Quy trình | Chờ migration 009 |

## 5. Phạm vi hệ thống hiện tại

- Backend: Node.js + Express (ESM), mssql, JWT + RBAC; ~90 API endpoint (xem 04-api-audit.md).
- Frontend: SPA thuần (public/app.js ~5.300 dòng), sidebar 16 phân hệ / 240 menu item, dark theme.
- Database DEV: 754 bảng gốc khảo sát + 34 bảng mới của hệ thống mới (xem 03-database-audit.md).
- Chứng từ vận hành được: PK1, PT1, PC1, BC1, BN1 (tạo/sửa/xóa/ghi sổ/hủy ghi sổ/in).
- Phân hệ đã có nghiệp vụ: TSCĐ, CCDC, Lương, BHXH, Loại tiền & tỷ giá, Kỳ kế toán, Kết chuyển cuối kỳ, BCTC TT200/TT99 + xuất Excel.
