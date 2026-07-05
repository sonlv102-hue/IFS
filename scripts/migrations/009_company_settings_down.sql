-- ============================================================
-- Migration 009 DOWN — Gỡ bảng company_settings
-- CẢNH BÁO: xóa toàn bộ thiết lập doanh nghiệp (18 khóa).
-- Chỉ chạy khi rollback có chủ đích. Backup trước khi chạy:
--   SELECT * INTO company_settings_backup_009 FROM company_settings;
-- ============================================================

IF OBJECT_ID('dbo.company_settings', 'U') IS NOT NULL
BEGIN
  DROP TABLE dbo.company_settings;
  PRINT 'Migration 009 DOWN hoàn tất — đã gỡ company_settings.';
END
ELSE
  PRINT 'company_settings không tồn tại — bỏ qua.';
