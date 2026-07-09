-- ============================================================
-- Migration 024 DOWN — Gỡ SALE-DISC-T01
-- Chặn nếu còn chứng từ giảm giá đã POSTED — phải hủy ghi sổ trước.
-- Backup trước khi chạy:
--   SELECT * INTO sales_discounts_backup_024 FROM sales_discounts;
--   SELECT * INTO sales_discount_lines_backup_024 FROM sales_discount_lines;
-- ============================================================

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF OBJECT_ID('dbo.sales_discounts', 'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM dbo.sales_discounts WHERE status = 'posted')
BEGIN
  RAISERROR (N'Không thể rollback 024: còn chứng từ giảm giá ở trạng thái posted. Hủy ghi sổ (reverse) toàn bộ trước.', 16, 1);
  RETURN;
END;

IF OBJECT_ID('dbo.sales_discount_lines', 'U') IS NOT NULL DROP TABLE dbo.sales_discount_lines;
IF OBJECT_ID('dbo.sales_discounts', 'U') IS NOT NULL DROP TABLE dbo.sales_discounts;

DELETE FROM posting_rules WHERE event_code = 'SALES_DISCOUNT_POST';
DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code IN ('sales_discount.view', 'sales_discount.manage'));
DELETE FROM permissions WHERE code IN ('sales_discount.view', 'sales_discount.manage');

PRINT 'Migration 024 DOWN hoàn tất.';
