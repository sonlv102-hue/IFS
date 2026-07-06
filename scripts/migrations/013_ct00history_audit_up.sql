-- ============================================================
-- Migration 013 UP — Bổ sung cột kiểm toán cho ct00history (Lỗi 5,
-- 03-accounting-core-audit.md — nghiệm thu độc lập commit 38e2098,
-- xem docs/project-audit/acceptance/COMMIT-38e2098-INDEPENDENT-REVIEW.md mục E).
--
-- Vấn đề: trigger trg_delete_ct00 chỉ ghi HOST_NAME() (tên máy chủ CSDL) và
-- date_del/time_del — không lưu được NGƯỜI DÙNG đã hủy ghi sổ (chỉ có ở
-- acc_events.reversed_by cho các phân hệ dùng Posting Engine, KHÔNG áp dụng
-- cho VoucherService.unpostVoucher dùng bởi PK1/PT1/PC1/BC1/BN1) và không có
-- nơi lưu LÝ DO hủy ghi sổ ở bất kỳ đường nào.
--
-- Giải pháp: thêm 2 cột NULLABLE vào ct00history. KHÔNG sửa trigger (trigger
-- không có ngữ cảnh người dùng ứng dụng) — ứng dụng tự UPDATE 2 cột này ngay
-- sau khi DELETE FROM ct00 (trong CÙNG transaction, khớp theo stt_rec + mốc
-- thời gian vừa ghi + chỉ ghi đè dòng còn NULL) thay vì dùng SESSION_CONTEXT
-- (rủi ro rò rỉ giữa các transaction dùng chung connection pool).
--
-- Dữ liệu cũ: giữ NULL — không backfill (không thể biết ai/tại sao đã hủy ghi
-- sổ trong lịch sử trước migration này). Không NOT NULL, không default giả.
--
-- Idempotent. Kiểm tra sau khi chạy:
--   SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
--     WHERE TABLE_NAME='ct00history' AND COLUMN_NAME IN ('unposted_by','unpost_reason');
-- ============================================================

IF NOT EXISTS (
  SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_NAME = 'ct00history' AND COLUMN_NAME = 'unposted_by'
)
BEGIN
  ALTER TABLE dbo.ct00history ADD unposted_by VARCHAR(64) NULL;
  PRINT 'Đã thêm cột ct00history.unposted_by.';
END
ELSE
  PRINT 'ct00history.unposted_by đã tồn tại — bỏ qua.';

IF NOT EXISTS (
  SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_NAME = 'ct00history' AND COLUMN_NAME = 'unpost_reason'
)
BEGIN
  ALTER TABLE dbo.ct00history ADD unpost_reason NVARCHAR(255) NULL;
  PRINT 'Đã thêm cột ct00history.unpost_reason.';
END
ELSE
  PRINT 'ct00history.unpost_reason đã tồn tại — bỏ qua.';

PRINT 'Migration 013 UP hoàn tất.';
