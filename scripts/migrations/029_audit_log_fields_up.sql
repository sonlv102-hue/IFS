-- ============================================================
-- Migration 029 UP — IFS-G1-AUDIT-LOG-T01
-- Thêm 2 cột vào audit_logs: user_agent (thiết bị/trình duyệt thực hiện thao tác) và
-- note (ghi chú ngữ cảnh, vd lý do hủy) — đáp ứng yêu cầu audit log đầy đủ ngữ cảnh thao tác.
-- Idempotent — kiểm tra tồn tại cột trước khi ADD.
-- ============================================================

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.audit_logs') AND name = 'user_agent')
BEGIN
  ALTER TABLE audit_logs ADD user_agent NVARCHAR(500) NULL;
END;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.audit_logs') AND name = 'note')
BEGIN
  ALTER TABLE audit_logs ADD note NVARCHAR(500) NULL;
END;

PRINT 'Migration 029 UP hoàn tất.';
