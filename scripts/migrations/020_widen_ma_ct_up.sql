-- ============================================================
-- Migration 020 UP — Mở rộng ma_ct/stt_rec (ct00, ct00history, acc_events)
-- Quyết định: 2026-07-08, khi triển khai PUR-INV-MIN-T01 phát hiện ma_ct hiện tại
-- CHAR(3)/VARCHAR(3) không đủ cho mã chứng từ mới trong quyết định nghiệp vụ
-- docs/decisions/2026-07-08_sales-purchase-scope-decision.md (HDM1=4, GGHB1=5,
-- PBCTMH1=7 ký tự). Người phụ trách dự án đã chọn PHƯƠNG ÁN A (mở rộng cột) thay vì
-- đổi ngắn lại mã — xem báo cáo hiện trạng đã trình trước khi chạy migration này.
--
-- Bằng chứng đã kiểm tra trước khi viết migration (không đoán):
--   - Không có FK nào tham chiếu ct00.ma_ct/stt_rec hoặc acc_events.ma_ct/stt_rec.
--     Toàn bộ FK trỏ tới acc_events đều tham chiếu cột acc_events.id (PK), không liên
--     quan tới cột đổi ở đây.
--   - Không có CHECK constraint, computed column, hay DEFAULT constraint nào trên
--     ma_ct/stt_rec ở cả 3 bảng.
--   - Index: IX_CT00_ma_ct, IX_CT00_stt_rec (ct00, non-unique, non-filtered, 1 cột) và
--     UQ__acc_events...(tên hệ thống tự sinh, acc_events.stt_rec, UNIQUE, 1 cột) — LẦN
--     CHẠY THỬ ĐẦU TIÊN xác nhận SQL Server KHÔNG tự rebuild các index này khi ALTER
--     COLUMN (báo lỗi "failed because one or more objects access this column") — phải
--     DROP INDEX trước, ALTER COLUMN, rồi CREATE INDEX lại đúng định nghĩa cũ. Constraint
--     UNIQUE trên acc_events được đặt lại tên rõ ràng UQ_acc_events_stt_rec (tên cũ do
--     hệ thống tự sinh, không nên hardcode vì có thể khác nhau giữa các bản sao DB).
--   - Trigger trg_delete_ct00 (AFTER DELETE trên ct00) copy nguyên văn ma_ct/stt_rec
--     sang ct00history — bắt buộc phải nới ct00history cùng lúc (ct00history KHÔNG có
--     index nào trên 2 cột này, ALTER trực tiếp không lỗi).
--   - acc_events là bảng DO DỰ ÁN TỰ TẠO (migration 004b) — không phải bảng legacy.
--   - Số dòng: ct00 = 329,586; ct00history = 474,438; acc_events = 332 (thời điểm viết).
--
-- Đồng thời sửa bug postingEngine.js (nextSttRec cắt cứng slice(7) giả định ma_ct luôn
-- 3 ký tự) — xem src/services/postingEngine.js, không thuộc phạm vi migration SQL.
--
-- Idempotent (kiểm tra độ rộng hiện tại trước khi ALTER). Kiểm tra sau:
--   SELECT DATA_TYPE, CHARACTER_MAXIMUM_LENGTH FROM INFORMATION_SCHEMA.COLUMNS
--   WHERE TABLE_NAME IN ('ct00','ct00history','acc_events') AND COLUMN_NAME IN ('ma_ct','stt_rec');
--
-- Ghi chú chạy thật (2026-07-08): ADD CONSTRAINT ... UNIQUE lần đầu báo lỗi 1934
-- "SET options have incorrect settings: QUOTED_IDENTIFIER" — phải SET QUOTED_IDENTIFIER
-- ON + SET ANSI_NULLS ON trước khi tạo constraint/index (bắt buộc với mọi thao tác tạo
-- index trên SQL Server). Đã thêm 2 SET ở đầu file để idempotent nếu chạy lại trên môi
-- trường khác.
-- ============================================================

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

-- ct00.ma_ct / ct00.stt_rec — phải drop 2 index đơn giản trước, tạo lại sau
IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='ct00' AND COLUMN_NAME='ma_ct' AND CHARACTER_MAXIMUM_LENGTH < 10)
BEGIN
  IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.ct00') AND name = 'IX_CT00_ma_ct')
    DROP INDEX IX_CT00_ma_ct ON dbo.ct00;
  IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.ct00') AND name = 'IX_CT00_stt_rec')
    DROP INDEX IX_CT00_stt_rec ON dbo.ct00;

  ALTER TABLE dbo.ct00 ALTER COLUMN ma_ct VARCHAR(10) NULL;
  ALTER TABLE dbo.ct00 ALTER COLUMN stt_rec VARCHAR(20) NULL;

  CREATE NONCLUSTERED INDEX IX_CT00_ma_ct ON dbo.ct00 (ma_ct);
  CREATE NONCLUSTERED INDEX IX_CT00_stt_rec ON dbo.ct00 (stt_rec);
  PRINT 'Đã mở rộng ct00.ma_ct -> VARCHAR(10), ct00.stt_rec -> VARCHAR(20) (đã tạo lại 2 index).';
END
ELSE PRINT 'ct00.ma_ct/stt_rec đã đủ rộng — bỏ qua.';

-- ct00history — không có index trên 2 cột này, ALTER trực tiếp
IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='ct00history' AND COLUMN_NAME='ma_ct' AND CHARACTER_MAXIMUM_LENGTH < 10)
BEGIN
  ALTER TABLE dbo.ct00history ALTER COLUMN ma_ct VARCHAR(10) NULL;
  ALTER TABLE dbo.ct00history ALTER COLUMN stt_rec VARCHAR(20) NULL;
  PRINT 'Đã mở rộng ct00history.ma_ct -> VARCHAR(10), ct00history.stt_rec -> VARCHAR(20).';
END
ELSE PRINT 'ct00history.ma_ct/stt_rec đã đủ rộng — bỏ qua.';

-- acc_events.stt_rec có UNIQUE constraint (tên hệ thống tự sinh) — phải drop bằng tên
-- động (không hardcode), tạo lại với tên rõ ràng UQ_acc_events_stt_rec
IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='acc_events' AND COLUMN_NAME='ma_ct' AND CHARACTER_MAXIMUM_LENGTH < 10)
BEGIN
  DECLARE @ucName SYSNAME;
  DECLARE @dropSql NVARCHAR(400);
  SELECT @ucName = kc.name
  FROM sys.key_constraints kc
  JOIN sys.indexes i ON i.object_id = kc.parent_object_id AND i.index_id = kc.unique_index_id
  JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
  JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
  WHERE kc.parent_object_id = OBJECT_ID('dbo.acc_events') AND c.name = 'stt_rec' AND i.is_unique = 1;

  IF @ucName IS NOT NULL
  BEGIN
    SET @dropSql = N'ALTER TABLE dbo.acc_events DROP CONSTRAINT ' + QUOTENAME(@ucName);
    EXEC(@dropSql);
  END

  ALTER TABLE dbo.acc_events ALTER COLUMN ma_ct VARCHAR(10) NOT NULL;
  ALTER TABLE dbo.acc_events ALTER COLUMN stt_rec VARCHAR(20) NOT NULL;

  IF NOT EXISTS (SELECT 1 FROM sys.key_constraints WHERE parent_object_id = OBJECT_ID('dbo.acc_events') AND name = 'UQ_acc_events_stt_rec')
    ALTER TABLE dbo.acc_events ADD CONSTRAINT UQ_acc_events_stt_rec UNIQUE (stt_rec);
  PRINT 'Đã mở rộng acc_events.ma_ct -> VARCHAR(10), acc_events.stt_rec -> VARCHAR(20) (đã tạo lại UNIQUE constraint tên UQ_acc_events_stt_rec).';
END
ELSE PRINT 'acc_events.ma_ct/stt_rec đã đủ rộng — bỏ qua.';

PRINT 'Migration 020 UP hoàn tất.';
