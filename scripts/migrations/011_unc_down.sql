-- ============================================================
-- Migration 011 DOWN — Gỡ BANK-UNC
-- CẢNH BÁO: xóa toàn bộ UNC. Chặn nếu còn UNC đã ghi sổ (posted) —
-- phải hủy ghi sổ (unpost) trước để đảm bảo sổ cái sạch.
-- Backup: SELECT * INTO bank_payment_orders_backup_011 FROM bank_payment_orders;
--         SELECT * INTO bank_payment_order_refs_backup_011 FROM bank_payment_order_refs;
-- ============================================================

IF OBJECT_ID('dbo.bank_payment_orders', 'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM dbo.bank_payment_orders WHERE status = 'posted')
BEGIN
  RAISERROR (N'Không thể rollback 011: còn UNC ở trạng thái posted. Hủy ghi sổ toàn bộ trước.', 16, 1);
  RETURN;
END;

IF OBJECT_ID('dbo.bank_payment_order_refs', 'U') IS NOT NULL DROP TABLE dbo.bank_payment_order_refs;
IF OBJECT_ID('dbo.bank_payment_orders', 'U') IS NOT NULL DROP TABLE dbo.bank_payment_orders;
DELETE FROM posting_rules WHERE event_code IN ('UNC_PAID', 'BANK_FEE');
PRINT 'Migration 011 DOWN hoàn tất.';
