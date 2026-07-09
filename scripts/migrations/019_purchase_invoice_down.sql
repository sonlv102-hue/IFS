-- ============================================================
-- Migration 019 DOWN — Gỡ PUR-INV-MIN-T01
-- CẢNH BÁO: xóa toàn bộ hóa đơn mua hàng + phiếu nhập + tồn kho cơ bản đã ghi nhận.
-- Chặn nếu còn hóa đơn đã ghi sổ (posted) — phải hủy ghi sổ (unpost/reverse) trước.
-- Backup trước khi chạy:
--   SELECT * INTO purchase_invoices_backup_019 FROM purchase_invoices;
--   SELECT * INTO purchase_invoice_lines_backup_019 FROM purchase_invoice_lines;
--   SELECT * INTO goods_receipts_backup_019 FROM goods_receipts;
--   SELECT * INTO goods_receipt_lines_backup_019 FROM goods_receipt_lines;
--   SELECT * INTO inventory_balances_backup_019 FROM inventory_balances;
-- ============================================================

IF OBJECT_ID('dbo.purchase_invoices', 'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM dbo.purchase_invoices WHERE status = 'posted')
BEGIN
  RAISERROR (N'Không thể rollback 019: còn hóa đơn mua hàng ở trạng thái posted. Hủy ghi sổ (reverse) toàn bộ trước.', 16, 1);
  RETURN;
END;

-- Xóa theo đúng thứ tự phụ thuộc FK (con trước, cha sau)
IF OBJECT_ID('dbo.goods_receipt_lines', 'U') IS NOT NULL DROP TABLE dbo.goods_receipt_lines;
IF OBJECT_ID('dbo.goods_receipts', 'U') IS NOT NULL DROP TABLE dbo.goods_receipts;
IF OBJECT_ID('dbo.inventory_balances', 'U') IS NOT NULL DROP TABLE dbo.inventory_balances;
IF OBJECT_ID('dbo.purchase_invoice_lines', 'U') IS NOT NULL DROP TABLE dbo.purchase_invoice_lines;
IF OBJECT_ID('dbo.purchase_invoices', 'U') IS NOT NULL DROP TABLE dbo.purchase_invoices;

DELETE FROM posting_rules WHERE event_code = 'PURCHASE_INV_POST';
DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code IN ('purchase_invoice.view', 'purchase_invoice.manage'));
DELETE FROM permissions WHERE code IN ('purchase_invoice.view', 'purchase_invoice.manage');

PRINT 'Migration 019 DOWN hoàn tất.';
