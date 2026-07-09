-- ============================================================
-- Migration 024 UP — SALE-DISC-T01: Giảm giá sau bán
-- Quyết định: docs/decisions/2026-07-08_sales-purchase-scope-decision.md mục 4
--
-- Bảng mới: sales_discounts (header) + sales_discount_lines (mỗi dòng = 1 lần giảm giá cho
--           1 hóa đơn gốc cụ thể + 1 mức thuế suất — hỗ trợ "nếu liên quan nhiều hóa đơn phải
--           có bảng phân bổ đến từng hóa đơn/thuế suất": 1 chứng từ GGHB1 có thể có N dòng,
--           mỗi dòng trỏ tới 1 sales_invoice_id khác nhau).
--
-- Chỉ áp dụng cho hóa đơn ĐÃ ghi sổ (status='posted') — hóa đơn chưa ghi sổ sửa trực tiếp qua
-- salesInvoiceService.updateInvoice() đã có sẵn (chỉ cho phép khi status='draft'), không cần
-- chứng từ riêng, đúng quyết định mục 4.
--
-- thue_suat lưu trên TỪNG DÒNG là thuế suất GIAO DỊCH GỐC do kế toán xác nhận/nhập khi lập
-- chứng từ (sales_invoices không có cột thue_suat cứng — chỉ có tien_hang/tien_thue dạng số
-- tiền tổng — không tự suy đoán ngược ra tỷ lệ, đúng nguyên tắc "không dùng tỷ lệ thuế bình
-- quân"). Ví dụ nêu trong quyết định: chiết khấu hàng bán ở thời điểm thuế suất 8% dùng đúng
-- 8% dù thuế suất hiện hành đã đổi.
--
-- Posting rule: SALES_DISCOUNT_POST — Nợ 511,3331 (giảm doanh thu + giảm thuế) / Có 131,111,112
-- (giảm trừ công nợ hoặc trả lại tiền). Mã ct GGHB1. Trạng thái DRAFT→CONFIRMED→POSTED→REVERSED
-- (REVERSED là TERMINAL — không quay lại CONFIRMED, "không sửa bút toán doanh thu ban đầu" áp
-- dụng luôn cho chính bút toán điều chỉnh — sửa sau ghi sổ phải lập chứng từ giảm giá mới).
--
-- "Giá trị còn có thể giảm" (mục 4, ràng buộc bắt buộc) tính ĐỘNG từ SUM(sales_discount_lines
-- của các sales_discounts đã POSTED) theo từng sales_invoice_id — KHÔNG thêm cột lũy kế vào
-- sales_invoices (giữ đúng "tuyệt đối không sửa trực tiếp hóa đơn gốc").
--
-- Idempotent. Kiểm tra sau:
--   SELECT COUNT(*) FROM sales_discounts;
--   SELECT * FROM posting_rules WHERE event_code = 'SALES_DISCOUNT_POST';
-- ============================================================

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF OBJECT_ID('dbo.sales_discounts', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.sales_discounts (
    id                INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    so_ct             VARCHAR(30)    NULL,                 -- số chứng từ giảm giá, tự do
    ngay_ct           DATE           NOT NULL,
    ma_dvcs           VARCHAR(8)     NOT NULL CONSTRAINT DF_sd_dvcs DEFAULT ('CTY'),
    ly_do             NVARCHAR(500)  NOT NULL,              -- bắt buộc lưu lý do (ràng buộc quyết định)
    tk_co             VARCHAR(16)    NOT NULL,              -- 131 (giảm trừ công nợ) hoặc 111/112 (trả lại tiền)
    tong_giam         NUMERIC(19,4)  NOT NULL,              -- tổng giảm (Có tk_co) = SUM(lines chua_thue + thue)
    status            VARCHAR(12)    NOT NULL CONSTRAINT DF_sd_status DEFAULT ('draft'),
    last_post_error   NVARCHAR(1000) NULL,
    acc_event_id      INT            NULL,
    created_by        VARCHAR(64)    NULL,
    confirmed_by      VARCHAR(64)    NULL,
    confirmed_at      DATETIME       NULL,
    cancelled_by      VARCHAR(64)    NULL,
    cancelled_at      DATETIME       NULL,
    reversed_by       VARCHAR(64)    NULL,
    reversed_at       DATETIME       NULL,
    created_at        DATETIME       NOT NULL CONSTRAINT DF_sd_created DEFAULT (GETDATE()),
    updated_at        DATETIME       NULL,
    updated_by        VARCHAR(64)    NULL,
    CONSTRAINT CK_sd_status CHECK (status IN ('draft','confirmed','posted','cancelled','reversed')),
    CONSTRAINT CK_sd_amount CHECK (tong_giam > 0)
  );
  CREATE INDEX IX_sd_status ON dbo.sales_discounts (status);
  CREATE INDEX IX_sd_ngay_ct ON dbo.sales_discounts (ngay_ct);
  PRINT 'Đã tạo bảng sales_discounts.';
END
ELSE PRINT 'sales_discounts đã tồn tại — bỏ qua.';

IF OBJECT_ID('dbo.sales_discount_lines', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.sales_discount_lines (
    id                    INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    discount_id           INT            NOT NULL,
    sales_invoice_id      INT            NOT NULL,         -- hóa đơn gốc CỦA DÒNG NÀY (đã posted)
    dien_giai             NVARCHAR(500)  NULL,
    thue_suat             NUMERIC(5,2)   NOT NULL,          -- thuế suất giao dịch GỐC (kế toán xác nhận)
    tien_giam_chua_thue   NUMERIC(19,4)  NOT NULL,          -- giảm doanh thu chưa thuế (dòng)
    tien_giam_thue        NUMERIC(19,4)  NOT NULL CONSTRAINT DF_sdl_thue DEFAULT (0),
    tk_no_dt              VARCHAR(16)    NOT NULL,          -- TK 511x giảm doanh thu
    tk_no_thue            VARCHAR(16)    NULL,              -- TK 3331x giảm thuế — bắt buộc nếu tien_giam_thue>0
    CONSTRAINT FK_sdl_discount FOREIGN KEY (discount_id) REFERENCES dbo.sales_discounts(id),
    CONSTRAINT FK_sdl_invoice FOREIGN KEY (sales_invoice_id) REFERENCES dbo.sales_invoices(id),
    CONSTRAINT CK_sdl_amount CHECK (tien_giam_chua_thue > 0 AND tien_giam_thue >= 0 AND thue_suat >= 0),
    CONSTRAINT CK_sdl_tk_thue CHECK (tien_giam_thue = 0 OR tk_no_thue IS NOT NULL)
  );
  CREATE INDEX IX_sdl_discount ON dbo.sales_discount_lines (discount_id);
  CREATE INDEX IX_sdl_invoice ON dbo.sales_discount_lines (sales_invoice_id);
  PRINT 'Đã tạo bảng sales_discount_lines.';
END
ELSE PRINT 'sales_discount_lines đã tồn tại — bỏ qua.';

IF NOT EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'SALES_DISCOUNT_POST')
BEGIN
  INSERT INTO posting_rules (event_code, description, dr_prefixes, cr_prefixes, effective_from, status)
  VALUES ('SALES_DISCOUNT_POST', N'Giảm giá hàng bán sau ghi sổ — giảm doanh thu (511) + giảm thuế GTGT đầu ra (3331) / giảm trừ công nợ hoặc trả lại tiền (131,111,112)',
          '511,3331', '131,111,112', '2020-01-01', '1');
  PRINT 'Đã thêm posting rule SALES_DISCOUNT_POST.';
END;

IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'sales_discount.view')
BEGIN
  INSERT INTO permissions (name, code, module)
  VALUES (N'Xem giảm giá hàng bán', 'sales_discount.view', 'sales_discount');
  PRINT 'Đã thêm permission sales_discount.view.';
END;

IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'sales_discount.manage')
BEGIN
  INSERT INTO permissions (name, code, module)
  VALUES (N'Tạo/xác nhận/hạch toán/hủy giảm giá hàng bán', 'sales_discount.manage', 'sales_discount');
  PRINT 'Đã thêm permission sales_discount.manage.';
END;

PRINT 'Migration 024 UP hoàn tất.';
