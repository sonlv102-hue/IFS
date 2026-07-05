-- ============================================================
-- Migration 012 UP — Sửa lỗi lõi hạch toán (03-accounting-core-audit.md)
--
-- Lỗi 4: Thiếu ràng buộc chống ghi sổ trùng một sự kiện kế toán.
--   Dùng FILTERED UNIQUE INDEX (không phải UNIQUE constraint thường) vì
--   thiết kế hiện tại cho phép nhiều dòng acc_events cùng (source_module,
--   source_ref) theo thời gian — mỗi lần post/reverse/re-post tạo dòng mới,
--   dòng cũ chuyển status='0' (đã hoàn tác) chứ không xóa. Ràng buộc UNIQUE
--   thường sẽ chặn nhầm việc ghi sổ lại sau khi đã hoàn tác. Filtered index
--   CHỈ áp dụng UNIQUE cho các dòng đang active (status='2') — đúng ý định
--   gốc: "không được có 2 sự kiện ĐANG HIỆU LỰC cho cùng một chứng từ nguồn".
--
-- Idempotent. Kiểm tra sau khi chạy:
--   SELECT name FROM sys.indexes WHERE object_id=OBJECT_ID('acc_events')
--     AND name = 'UX_acc_events_active_source';
-- ============================================================

SET QUOTED_IDENTIFIER ON;

IF NOT EXISTS (
  SELECT 1 FROM sys.indexes
  WHERE object_id = OBJECT_ID('dbo.acc_events') AND name = 'UX_acc_events_active_source'
)
BEGIN
  CREATE UNIQUE INDEX UX_acc_events_active_source
    ON dbo.acc_events (source_module, source_ref)
    WHERE status = '2';
  PRINT 'Đã tạo filtered unique index UX_acc_events_active_source.';
END
ELSE
  PRINT 'UX_acc_events_active_source đã tồn tại — bỏ qua.';

-- Lỗi 8: FX Revalue chưa hỗ trợ ghi sổ tự động — thêm posting rule để Posting
-- Engine kiểm soát tài khoản khi ghi sổ chênh lệch tỷ giá cuối kỳ. Mỗi dòng
-- chênh lệch tự quyết định Nợ/Có là TK phát sinh ngoại tệ (có thể thuộc bất kỳ
-- nhóm tài sản/nợ phải trả nào có số dư ngoại tệ — xem computeFxPositions,
-- không giới hạn theo danh sách prefix cố định) hay TK chi tiết chênh lệch tỷ
-- giá chưa thực hiện 5157 (lãi) / 6357 (lỗ) — không dùng TK tổng hợp 515/635.
DECLARE @fxPrefixes VARCHAR(200) = '1112,1122,1132,131,331,136,138,141,211,242';
DECLARE @fxDr VARCHAR(200) = @fxPrefixes + ',6357';
DECLARE @fxCr VARCHAR(200) = @fxPrefixes + ',5157';

IF NOT EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'FX_REVALUE')
BEGIN
  INSERT INTO posting_rules (event_code, description, dr_prefixes, cr_prefixes, effective_from, status)
  VALUES ('FX_REVALUE', N'Đánh giá lại số dư ngoại tệ cuối kỳ (lãi/lỗ tỷ giá)', @fxDr, @fxCr, '2020-01-01', '1');
  PRINT 'Đã thêm posting rule FX_REVALUE.';
END
ELSE
BEGIN
  UPDATE posting_rules SET dr_prefixes = @fxDr, cr_prefixes = @fxCr
  WHERE event_code = 'FX_REVALUE' AND (dr_prefixes <> @fxDr OR cr_prefixes <> @fxCr);
  PRINT 'Đã cập nhật posting rule FX_REVALUE (nếu cần).';
END;

PRINT 'Migration 012 UP hoàn tất.';
