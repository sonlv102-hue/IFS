-- ============================================================
-- Migration 021 DOWN — Gỡ PUR-ALLOC-T01
-- Chặn nếu còn chứng từ phân bổ đã POSTED — phải hủy ghi sổ trước.
-- Backup trước khi chạy:
--   SELECT * INTO purchase_cost_allocations_backup_021 FROM purchase_cost_allocations;
--   SELECT * INTO purchase_cost_allocation_lines_backup_021 FROM purchase_cost_allocation_lines;
--   SELECT id, so_luong_da_xuat INTO goods_receipt_lines_daxuat_backup_021 FROM goods_receipt_lines;
-- ============================================================

IF OBJECT_ID('dbo.purchase_cost_allocations', 'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM dbo.purchase_cost_allocations WHERE status = 'posted')
BEGIN
  RAISERROR (N'Không thể rollback 021: còn chứng từ phân bổ chi phí ở trạng thái posted. Hủy ghi sổ (reverse) toàn bộ trước.', 16, 1);
  RETURN;
END;

IF OBJECT_ID('dbo.purchase_cost_allocation_lines', 'U') IS NOT NULL DROP TABLE dbo.purchase_cost_allocation_lines;
IF OBJECT_ID('dbo.purchase_cost_allocations', 'U') IS NOT NULL DROP TABLE dbo.purchase_cost_allocations;

DELETE FROM posting_rules WHERE event_code = 'PURCHASE_ALLOC_POST';
DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code IN ('purchase_allocation.view', 'purchase_allocation.manage'));
DELETE FROM permissions WHERE code IN ('purchase_allocation.view', 'purchase_allocation.manage');

IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='goods_receipt_lines' AND COLUMN_NAME='so_luong_da_xuat')
BEGIN
  DECLARE @dfName SYSNAME;
  DECLARE @dropDfSql NVARCHAR(400);
  SELECT @dfName = dc.name FROM sys.default_constraints dc
    JOIN sys.columns c ON c.object_id = dc.parent_object_id AND c.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID('dbo.goods_receipt_lines') AND c.name = 'so_luong_da_xuat';
  IF @dfName IS NOT NULL
  BEGIN
    SET @dropDfSql = N'ALTER TABLE dbo.goods_receipt_lines DROP CONSTRAINT ' + QUOTENAME(@dfName);
    EXEC(@dropDfSql);
  END
  IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_grl_daxuat')
    ALTER TABLE dbo.goods_receipt_lines DROP CONSTRAINT CK_grl_daxuat;
  ALTER TABLE dbo.goods_receipt_lines DROP COLUMN so_luong_da_xuat;
  PRINT 'Đã gỡ goods_receipt_lines.so_luong_da_xuat.';
END;

PRINT 'Migration 021 DOWN hoàn tất.';
