-- Migration 006 (DOWN): Gỡ phân hệ BHXH và Công đoàn.
-- Bút toán BH1 đã ghi vào ct00 phải hoàn tác qua API trước khi rollback.

IF OBJECT_ID('ins_run_lines', 'U') IS NOT NULL DROP TABLE ins_run_lines;
IF OBJECT_ID('ins_runs', 'U') IS NOT NULL DROP TABLE ins_runs;
IF OBJECT_ID('ins_expense_map', 'U') IS NOT NULL DROP TABLE ins_expense_map;
IF OBJECT_ID('ins_rule_versions', 'U') IS NOT NULL DROP TABLE ins_rule_versions;

DELETE FROM posting_rules WHERE event_code IN ('INS_EMPLOYER', 'INS_EMPLOYEE');

DELETE rp FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
WHERE p.code IN ('insurance.view', 'insurance.manage');
DELETE FROM permissions WHERE code IN ('insurance.view', 'insurance.manage');
