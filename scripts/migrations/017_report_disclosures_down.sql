-- ============================================================
-- Migration 017 DOWN — Gỡ RPT-B05-T01
-- CẢNH BÁO: xóa toàn bộ nội dung thuyết minh BCTC đã nhập (report_disclosure_entries).
-- Backup trước khi chạy: SELECT * INTO report_disclosure_entries_backup_017 FROM report_disclosure_entries;
--                         SELECT * INTO report_disclosure_sections_backup_017 FROM report_disclosure_sections;
-- ============================================================

IF OBJECT_ID('dbo.report_disclosure_entries', 'U') IS NOT NULL DROP TABLE dbo.report_disclosure_entries;
IF OBJECT_ID('dbo.report_disclosure_sections', 'U') IS NOT NULL DROP TABLE dbo.report_disclosure_sections;
DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code = 'reports.manage');
DELETE FROM permissions WHERE code = 'reports.manage';
PRINT 'Migration 017 DOWN hoàn tất.';
