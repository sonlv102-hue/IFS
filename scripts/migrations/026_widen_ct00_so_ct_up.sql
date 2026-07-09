-- ============================================================
-- Migration 026 UP — DB-FIELD-WIDTH-T01: mở rộng ct00/ct00history.so_ct
-- Quyết định: người phụ trách dự án yêu cầu rà soát độ rộng số chứng từ giữa
-- bảng nghiệp vụ và ct00 sau khi SALES-INV-T01 phát hiện lỗi hạch toán
-- ("String or binary data would be truncated") do sales_invoices.so_hd
-- VARCHAR(20) vượt ct00.so_ct CHAR(16).
--
-- Rà soát đủ 5 luồng theo yêu cầu (mua hàng/bán hàng/phân bổ chi phí/phiếu
-- thu-chi/thanh toán) — CHỨNG MINH mismatch có thật ở 5/6 nguồn:
--   sales_invoices.so_hd            VARCHAR(20)  > ct00.so_ct CHAR(16)
--   sales_discounts.so_ct           VARCHAR(30)  > ct00.so_ct CHAR(16)
--   purchase_invoices.so_hd_ncc     VARCHAR(30)  > ct00.so_ct CHAR(16)
--   purchase_cost_allocations.so_ct VARCHAR(30)  > ct00.so_ct CHAR(16)
--   bank_payment_orders.so_unc      VARCHAR(20)  > ct00.so_ct CHAR(16)
--   ph11/ph41/ph46/ph51/ph56.so_ct  CHAR(16)     = ct00.so_ct CHAR(16)  -- KHÔNG mismatch (thiết kế gốc)
-- Widen đúng 30 ký tự — khớp width lớn nhất đang khai báo, không phóng đại.
--
-- Audit phụ thuộc trước khi đổi (bằng chứng, không suy đoán):
--   - 1 index: IX_CT00_so_ct (ct00, non-unique) — DROP/CREATE lại.
--   - ct00history.so_ct: không có index nào phụ thuộc.
--   - 0 CHECK constraint, 0 FK constraint, 0 computed column tham chiếu so_ct.
--   - 1 trigger trg_delete_ct00: chỉ INSERT...SELECT copy thẳng cột, không cast/
--     substring hardcode độ dài — an toàn khi cả 2 bảng cùng mở rộng.
--
-- Idempotent. Kiểm tra sau:
--   SELECT DATA_TYPE, CHARACTER_MAXIMUM_LENGTH FROM INFORMATION_SCHEMA.COLUMNS
--   WHERE TABLE_NAME IN ('ct00','ct00history') AND COLUMN_NAME='so_ct';
-- ============================================================

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF EXISTS (
  SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_NAME = 'ct00' AND COLUMN_NAME = 'so_ct' AND DATA_TYPE = 'char'
)
BEGIN
  IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.ct00') AND name = 'IX_CT00_so_ct')
    DROP INDEX IX_CT00_so_ct ON dbo.ct00;

  ALTER TABLE dbo.ct00 ALTER COLUMN so_ct VARCHAR(30) NULL;

  CREATE NONCLUSTERED INDEX IX_CT00_so_ct ON dbo.ct00 (so_ct);
  PRINT 'Đã mở rộng ct00.so_ct CHAR(16) -> VARCHAR(30) và tạo lại IX_CT00_so_ct.';
END
ELSE
  PRINT 'ct00.so_ct đã ở dạng VARCHAR hoặc không tồn tại — bỏ qua.';

IF EXISTS (
  SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_NAME = 'ct00history' AND COLUMN_NAME = 'so_ct' AND DATA_TYPE = 'char'
)
BEGIN
  ALTER TABLE dbo.ct00history ALTER COLUMN so_ct VARCHAR(30) NULL;
  PRINT 'Đã mở rộng ct00history.so_ct CHAR(16) -> VARCHAR(30).';
END
ELSE
  PRINT 'ct00history.so_ct đã ở dạng VARCHAR hoặc không tồn tại — bỏ qua.';

PRINT 'Migration 026 UP hoàn tất.';
