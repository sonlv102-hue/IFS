-- ============================================================
-- Migration 018 UP — PAY-PAYMENT-T01: Thanh toán lương (Nợ 334 / Có 111-112)
-- Thêm cột thanh toán vào pr_runs (không tạo bảng riêng — tái dùng run đã ghi sổ
-- làm chứng từ nguồn, giống cách UNC dùng bank_payment_orders nhưng ở đây lương
-- đã có "chứng từ nguồn" là chính pr_runs, không cần thực thể mới).
-- Kiểm tra sau: SELECT payment_status, payment_acc_event_id FROM pr_runs;
--               SELECT * FROM posting_rules WHERE event_code='PR_PAYMENT';
-- ============================================================

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.pr_runs') AND name = 'payment_status')
BEGIN
  ALTER TABLE dbo.pr_runs ADD
    payment_status      VARCHAR(12)   NOT NULL CONSTRAINT DF_prruns_paystatus DEFAULT ('unpaid'),
      -- unpaid / paid — chỉ có ý nghĩa khi status='2' (đã ghi sổ lương)
    payment_tk          VARCHAR(16)   NULL,     -- TK đã chi trả (111x tiền mặt / 112x chuyển khoản)
    payment_date         DATE          NULL,
    payment_acc_event_id INT           NULL,     -- acc_events.id của bút toán PR_PAYMENT
    paid_by              VARCHAR(64)   NULL,
    paid_at               DATETIME      NULL;
  PRINT 'Đã thêm cột thanh toán vào pr_runs.';
END
ELSE
  PRINT 'Cột thanh toán trong pr_runs đã tồn tại — bỏ qua.';

IF NOT EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'PR_PAYMENT')
BEGIN
  INSERT INTO posting_rules (event_code, description, dr_prefixes, cr_prefixes, effective_from, status)
  VALUES ('PR_PAYMENT', N'Thanh toán lương — Nợ 334 (phải trả người lao động) / Có 111 (tiền mặt) hoặc 112 (chuyển khoản)',
          '334', '111,112', '2020-01-01', '1');
  PRINT 'Đã thêm posting rule PR_PAYMENT.';
END;

PRINT 'Migration 018 UP hoàn tất.';
