-- ============================================================
-- Migration 016 DOWN — Gỡ SALES-INV-T01
-- CẢNH BÁO: xóa toàn bộ hóa đơn bán hàng. Chặn nếu còn hóa đơn đã ghi sổ (posted) —
-- phải hủy ghi sổ (unpost) trước để đảm bảo sổ cái sạch.
-- Backup: SELECT * INTO sales_invoices_backup_016 FROM sales_invoices;
-- ============================================================

IF OBJECT_ID('dbo.sales_invoices', 'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM dbo.sales_invoices WHERE status = 'posted')
BEGIN
  RAISERROR (N'Không thể rollback 016: còn hóa đơn ở trạng thái posted. Hủy ghi sổ toàn bộ trước.', 16, 1);
  RETURN;
END;

IF OBJECT_ID('dbo.sales_invoices', 'U') IS NOT NULL DROP TABLE dbo.sales_invoices;
DELETE FROM posting_rules WHERE event_code = 'SALES_INV_POST';
DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code IN ('sales_invoice.view', 'sales_invoice.manage'));
DELETE FROM permissions WHERE code IN ('sales_invoice.view', 'sales_invoice.manage');
PRINT 'Migration 016 DOWN hoàn tất.';
