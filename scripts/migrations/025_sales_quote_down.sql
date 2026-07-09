-- ============================================================
-- Migration 025 DOWN — Gỡ SALE-QUOTE-T01
-- Chặn nếu còn báo giá đã CONVERTED (đã tạo hóa đơn thật liên kết qua FK_sq_invoice —
-- xóa bảng sẽ mất vĩnh viễn liên kết truy vết nguồn gốc của hóa đơn đó).
-- Backup trước khi chạy:
--   SELECT * INTO sales_quotes_backup_025 FROM sales_quotes;
--   SELECT * INTO sales_quote_lines_backup_025 FROM sales_quote_lines;
-- ============================================================

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF OBJECT_ID('dbo.sales_quotes', 'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM dbo.sales_quotes WHERE status = 'converted')
BEGIN
  RAISERROR (N'Không thể rollback 025: còn báo giá ở trạng thái converted (đã tạo hóa đơn liên kết). Không xóa được vì sẽ mất liên kết truy vết.', 16, 1);
  RETURN;
END;

IF OBJECT_ID('dbo.sales_quote_lines', 'U') IS NOT NULL DROP TABLE dbo.sales_quote_lines;
IF OBJECT_ID('dbo.sales_quotes', 'U') IS NOT NULL DROP TABLE dbo.sales_quotes;

DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code IN ('sales_quote.view', 'sales_quote.manage'));
DELETE FROM permissions WHERE code IN ('sales_quote.view', 'sales_quote.manage');

PRINT 'Migration 025 DOWN hoàn tất.';
