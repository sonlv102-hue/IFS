-- ============================================================
-- Migration 029 DOWN — Gỡ IFS-G1-AUDIT-LOG-T01
-- Xóa 2 cột user_agent/note. CẢNH BÁO: mất dữ liệu đã ghi vào 2 cột này (không mất
-- old_values/new_values/action/user_id/table_name/record_id — các cột gốc không đổi).
-- ============================================================

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.audit_logs') AND name = 'user_agent')
BEGIN
  ALTER TABLE audit_logs DROP COLUMN user_agent;
END;

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.audit_logs') AND name = 'note')
BEGIN
  ALTER TABLE audit_logs DROP COLUMN note;
END;

PRINT 'Migration 029 DOWN hoàn tất.';
