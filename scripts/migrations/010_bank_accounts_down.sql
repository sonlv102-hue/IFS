-- ============================================================
-- Migration 010 DOWN — Gỡ BANK-MASTER
-- CẢNH BÁO: xóa danh mục TK ngân hàng. Backup trước khi chạy:
--   SELECT * INTO dm_bank_accounts_backup_010 FROM dm_bank_accounts;
-- Chặn rollback nếu UNC (migration 011) còn tham chiếu.
-- ============================================================

IF OBJECT_ID('dbo.bank_payment_orders', 'U') IS NOT NULL
BEGIN
  RAISERROR (N'Không thể rollback 010: bảng bank_payment_orders (migration 011) vẫn tồn tại. Rollback 011 trước.', 16, 1);
  RETURN;
END;

IF OBJECT_ID('dbo.dm_bank_accounts', 'U') IS NOT NULL
BEGIN
  DROP TABLE dbo.dm_bank_accounts;
  PRINT 'Đã gỡ dm_bank_accounts.';
END;

DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code = 'bank.manage');
DELETE FROM permissions WHERE code = 'bank.manage';
PRINT 'Migration 010 DOWN hoàn tất.';
