-- ============================================================
-- Migration 012 DOWN — Gỡ filtered unique index UX_acc_events_active_source
-- ============================================================

IF EXISTS (
  SELECT 1 FROM sys.indexes
  WHERE object_id = OBJECT_ID('dbo.acc_events') AND name = 'UX_acc_events_active_source'
)
BEGIN
  DROP INDEX UX_acc_events_active_source ON dbo.acc_events;
  PRINT 'Đã gỡ UX_acc_events_active_source.';
END
ELSE
  PRINT 'UX_acc_events_active_source không tồn tại — bỏ qua.';

DELETE FROM posting_rules WHERE event_code = 'FX_REVALUE';

PRINT 'Migration 012 DOWN hoàn tất.';
