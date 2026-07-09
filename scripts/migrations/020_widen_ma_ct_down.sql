-- ============================================================
-- Migration 020 DOWN — Thu hẹp lại ma_ct/stt_rec về CHAR(3)/CHAR(11) gốc
-- CẢNH BÁO: chỉ an toàn nếu KHÔNG có bất kỳ ma_ct nào dài hơn 3 ký tự đã phát sinh
-- dữ liệu thật (ví dụ HM1/GB1/CM1 hoặc bất kỳ mã mới nào theo
-- docs/decisions/2026-07-08_sales-purchase-scope-decision.md). Chặn rollback nếu phát
-- hiện dữ liệu như vậy — phải xử lý dữ liệu đó trước (xóa/di chuyển) rồi mới chạy lại.
-- Backup trước khi chạy:
--   SELECT * INTO ct00_backup_020 FROM ct00;
--   SELECT * INTO ct00history_backup_020 FROM ct00history;
--   SELECT * INTO acc_events_backup_020 FROM acc_events;
-- ============================================================

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF EXISTS (SELECT 1 FROM ct00 WHERE LEN(RTRIM(ma_ct)) > 3)
   OR EXISTS (SELECT 1 FROM ct00history WHERE LEN(RTRIM(ma_ct)) > 3)
   OR EXISTS (SELECT 1 FROM acc_events WHERE LEN(RTRIM(ma_ct)) > 3)
BEGIN
  RAISERROR (N'Không thể rollback 020: đã có dữ liệu với ma_ct dài hơn 3 ký tự (vd HM1/GB1/CM1). Xử lý/xóa dữ liệu đó trước khi thu hẹp lại cột.', 16, 1);
  RETURN;
END;

-- acc_events: drop UNIQUE constraint (tên đặt ở migration up: UQ_acc_events_stt_rec) trước
IF EXISTS (SELECT 1 FROM sys.key_constraints WHERE parent_object_id = OBJECT_ID('dbo.acc_events') AND name = 'UQ_acc_events_stt_rec')
  ALTER TABLE dbo.acc_events DROP CONSTRAINT UQ_acc_events_stt_rec;

ALTER TABLE dbo.acc_events ALTER COLUMN stt_rec VARCHAR(11) NOT NULL;
ALTER TABLE dbo.acc_events ALTER COLUMN ma_ct VARCHAR(3) NOT NULL;

ALTER TABLE dbo.acc_events ADD CONSTRAINT UQ_acc_events_stt_rec UNIQUE (stt_rec);

-- ct00history: không có index trên 2 cột này
ALTER TABLE dbo.ct00history ALTER COLUMN stt_rec CHAR(11) NULL;
ALTER TABLE dbo.ct00history ALTER COLUMN ma_ct CHAR(3) NULL;

-- ct00: drop 2 index đơn giản trước, tạo lại sau
IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.ct00') AND name = 'IX_CT00_ma_ct')
  DROP INDEX IX_CT00_ma_ct ON dbo.ct00;
IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.ct00') AND name = 'IX_CT00_stt_rec')
  DROP INDEX IX_CT00_stt_rec ON dbo.ct00;

ALTER TABLE dbo.ct00 ALTER COLUMN stt_rec CHAR(11) NULL;
ALTER TABLE dbo.ct00 ALTER COLUMN ma_ct CHAR(3) NULL;

CREATE NONCLUSTERED INDEX IX_CT00_ma_ct ON dbo.ct00 (ma_ct);
CREATE NONCLUSTERED INDEX IX_CT00_stt_rec ON dbo.ct00 (stt_rec);

PRINT 'Migration 020 DOWN hoàn tất — đã thu hẹp lại ma_ct/stt_rec.';
