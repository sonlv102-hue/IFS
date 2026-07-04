-- Migration 004 (DOWN): Gỡ phân hệ TSCĐ + CCDC + Posting Engine.
-- CẢNH BÁO: xóa toàn bộ dữ liệu tài sản/CCDC đã nhập. Bút toán đã ghi vào ct00
-- (ma_ct KH1/PB1/TL1) phải được hoàn tác qua API trước khi rollback, script này
-- không tự xóa ct00.

IF OBJECT_ID('tool_movements', 'U') IS NOT NULL DROP TABLE tool_movements;
IF OBJECT_ID('tool_alloc_schedules', 'U') IS NOT NULL DROP TABLE tool_alloc_schedules;
IF OBJECT_ID('tool_items', 'U') IS NOT NULL DROP TABLE tool_items;
IF OBJECT_ID('fa_movements', 'U') IS NOT NULL DROP TABLE fa_movements;
IF OBJECT_ID('fa_dep_schedules', 'U') IS NOT NULL DROP TABLE fa_dep_schedules;
IF OBJECT_ID('fa_books', 'U') IS NOT NULL DROP TABLE fa_books;
IF OBJECT_ID('fa_assets', 'U') IS NOT NULL DROP TABLE fa_assets;
IF OBJECT_ID('acc_events', 'U') IS NOT NULL DROP TABLE acc_events;
IF OBJECT_ID('posting_rules', 'U') IS NOT NULL DROP TABLE posting_rules;

DELETE rp FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
WHERE p.code IN ('assets.view', 'assets.manage');
DELETE FROM permissions WHERE code IN ('assets.view', 'assets.manage');
