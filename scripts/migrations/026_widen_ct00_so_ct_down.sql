-- ============================================================
-- Migration 026 DOWN — Hoàn nguyên ct00/ct00history.so_ct VARCHAR(30) -> CHAR(16)
-- Chặn nếu có dòng nào hiện đang dài hơn 16 ký tự — tránh mất dữ liệu do CHAR(16)
-- sẽ cắt cứng. Backup trước khi chạy:
--   SELECT * INTO ct00_backup_026 FROM ct00;
--   SELECT * INTO ct00history_backup_026 FROM ct00history;
-- ============================================================

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF EXISTS (SELECT 1 FROM dbo.ct00 WHERE LEN(RTRIM(ISNULL(so_ct, ''))) > 16)
BEGIN
  RAISERROR (N'Không thể rollback 026: ct00 còn dòng so_ct dài hơn 16 ký tự — sẽ bị cắt dữ liệu nếu thu hẹp lại CHAR(16).', 16, 1);
  RETURN;
END;
IF EXISTS (SELECT 1 FROM dbo.ct00history WHERE LEN(RTRIM(ISNULL(so_ct, ''))) > 16)
BEGIN
  RAISERROR (N'Không thể rollback 026: ct00history còn dòng so_ct dài hơn 16 ký tự — sẽ bị cắt dữ liệu nếu thu hẹp lại CHAR(16).', 16, 1);
  RETURN;
END;

IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.ct00') AND name = 'IX_CT00_so_ct')
  DROP INDEX IX_CT00_so_ct ON dbo.ct00;

ALTER TABLE dbo.ct00 ALTER COLUMN so_ct CHAR(16) NULL;
CREATE NONCLUSTERED INDEX IX_CT00_so_ct ON dbo.ct00 (so_ct);

ALTER TABLE dbo.ct00history ALTER COLUMN so_ct CHAR(16) NULL;

PRINT 'Migration 026 DOWN hoàn tất.';
