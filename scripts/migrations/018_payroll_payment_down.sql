-- ============================================================
-- Migration 018 DOWN — Gỡ PAY-PAYMENT-T01
-- CẢNH BÁO: xóa cột thanh toán khỏi pr_runs. Chặn nếu còn kỳ lương đã thanh toán
-- (payment_status='paid') — phải hủy thanh toán (unpay) toàn bộ trước.
-- Backup trước khi chạy: SELECT id, payment_status, payment_acc_event_id INTO pr_runs_payment_backup_018 FROM pr_runs;
-- ============================================================

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.pr_runs') AND name = 'payment_status')
   AND EXISTS (SELECT 1 FROM dbo.pr_runs WHERE payment_status = 'paid')
BEGIN
  RAISERROR (N'Không thể rollback 018: còn kỳ lương payment_status=paid. Hủy thanh toán toàn bộ trước.', 16, 1);
  RETURN;
END;

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.pr_runs') AND name = 'payment_status')
BEGIN
  ALTER TABLE dbo.pr_runs DROP CONSTRAINT DF_prruns_paystatus;
  ALTER TABLE dbo.pr_runs DROP COLUMN payment_status, payment_tk, payment_date, payment_acc_event_id, paid_by, paid_at;
END;
DELETE FROM posting_rules WHERE event_code = 'PR_PAYMENT';
PRINT 'Migration 018 DOWN hoàn tất.';
