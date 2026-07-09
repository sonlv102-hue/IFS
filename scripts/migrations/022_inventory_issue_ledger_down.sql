-- ============================================================
-- Migration 022 DOWN — Gỡ source_mode + inventory_issue_allocations
-- Backup trước khi chạy:
--   SELECT * INTO inventory_issue_allocations_backup_022 FROM inventory_issue_allocations;
--   SELECT id, source_mode INTO purchase_cost_allocations_sourcemode_backup_022 FROM purchase_cost_allocations;
-- ============================================================

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF OBJECT_ID('dbo.inventory_issue_allocations', 'U') IS NOT NULL
BEGIN
  DROP TABLE dbo.inventory_issue_allocations;
  PRINT 'Đã gỡ bảng inventory_issue_allocations.';
END;

IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='purchase_cost_allocations' AND COLUMN_NAME='source_mode')
BEGIN
  IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_pca_sourcemode')
    ALTER TABLE dbo.purchase_cost_allocations DROP CONSTRAINT CK_pca_sourcemode;

  DECLARE @dfName SYSNAME;
  DECLARE @dropDfSql NVARCHAR(400);
  SELECT @dfName = dc.name FROM sys.default_constraints dc
    JOIN sys.columns c ON c.object_id = dc.parent_object_id AND c.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID('dbo.purchase_cost_allocations') AND c.name = 'source_mode';
  IF @dfName IS NOT NULL
  BEGIN
    SET @dropDfSql = N'ALTER TABLE dbo.purchase_cost_allocations DROP CONSTRAINT ' + QUOTENAME(@dfName);
    EXEC(@dropDfSql);
  END

  ALTER TABLE dbo.purchase_cost_allocations DROP COLUMN source_mode;
  PRINT 'Đã gỡ purchase_cost_allocations.source_mode.';
END;

PRINT 'Migration 022 DOWN hoàn tất.';
