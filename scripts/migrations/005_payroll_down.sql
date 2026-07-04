-- Migration 005 (DOWN): Gỡ phân hệ Chấm công - Tiền lương.
-- CẢNH BÁO: xóa toàn bộ hồ sơ nhân viên, bảng công, bảng lương đã nhập.
-- Bút toán LG1 đã ghi vào ct00 phải hoàn tác qua API trước khi rollback.

IF OBJECT_ID('pr_run_lines', 'U') IS NOT NULL DROP TABLE pr_run_lines;
IF OBJECT_ID('pr_runs', 'U') IS NOT NULL DROP TABLE pr_runs;
IF OBJECT_ID('pr_components', 'U') IS NOT NULL DROP TABLE pr_components;
IF OBJECT_ID('hr_attendance', 'U') IS NOT NULL DROP TABLE hr_attendance;
IF OBJECT_ID('hr_attendance_codes', 'U') IS NOT NULL DROP TABLE hr_attendance_codes;
IF OBJECT_ID('hr_employees', 'U') IS NOT NULL DROP TABLE hr_employees;

DELETE FROM posting_rules WHERE event_code IN ('PR_SALARY', 'PR_DEDUCT');

DELETE rp FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
WHERE p.code IN ('payroll.view', 'payroll.manage');
DELETE FROM permissions WHERE code IN ('payroll.view', 'payroll.manage');
