-- ============================================================
-- Migration 013 DOWN — Gỡ cột kiểm toán unposted_by/unpost_reason khỏi ct00history
-- ============================================================

IF EXISTS (
  SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_NAME = 'ct00history' AND COLUMN_NAME = 'unpost_reason'
)
BEGIN
  ALTER TABLE dbo.ct00history DROP COLUMN unpost_reason;
  PRINT 'Đã gỡ ct00history.unpost_reason.';
END
ELSE
  PRINT 'ct00history.unpost_reason không tồn tại — bỏ qua.';

IF EXISTS (
  SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_NAME = 'ct00history' AND COLUMN_NAME = 'unposted_by'
)
BEGIN
  ALTER TABLE dbo.ct00history DROP COLUMN unposted_by;
  PRINT 'Đã gỡ ct00history.unposted_by.';
END
ELSE
  PRINT 'ct00history.unposted_by không tồn tại — bỏ qua.';

PRINT 'Migration 013 DOWN hoàn tất.';
