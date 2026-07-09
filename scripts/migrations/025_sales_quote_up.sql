-- ============================================================
-- Migration 025 UP — SALE-QUOTE-T01: Báo giá bán hàng
-- Quyết định: docs/decisions/2026-07-08_sales-purchase-scope-decision.md mục 3
--
-- Bảng mới: sales_quotes (header) + sales_quote_lines (theo TỪNG dòng hàng hóa/dịch vụ,
--           KHÔNG dùng mô hình 1 tổng giá trị chung — đúng quyết định).
--
-- mã hàng (ma_hang) là trường TỰ DO (không FK) — hiện KHÔNG có bảng danh mục hàng hóa nào
-- trong hệ thống (đã xác nhận SALES-PURCHASE-CLARIFICATION.md mục 3). Cho phép dòng KHÔNG
-- có mã hàng (dịch vụ, hàng đặt riêng, báo giá tổng quát).
--
-- thue_suat_tk (thuế suất tham khảo) là chỉ dẫn, KHÔNG dùng để hạch toán — báo giá KHÔNG
-- phát sinh bút toán/đổi tồn kho/ghi doanh thu/công nợ (đúng quyết định) — do đó KHÔNG có
-- posting_rules, KHÔNG cần mã chứng từ trong dmct. Bảng độc lập hoàn toàn với Posting Engine.
--
-- thanh_tien mỗi dòng và tong_tien header đều TÍNH SERVER-SIDE (so_luong*don_gia-chiet_khau),
-- không tin số client gửi — nhất quán cách làm tong_giam của sales_discounts.
--
-- Trạng thái: draft -> sent -> accepted/rejected/expired -> converted. Chỉ sửa/xóa được khi
-- draft. accepted/rejected/expired là TERMINAL chéo nhau (không tự chuyển qua lại — sai thì
-- lập báo giá mới, nhất quán "không sửa chứng từ đã phát hành" áp dụng toàn dự án). converted
-- CHỈ đi từ accepted.
--
-- Chuyển đổi (mục 3, "Chuyển đổi chứng từ"): sao chép thành sales_invoices MỚI (snapshot,
-- KHÔNG liên kết động — tái dùng salesInvoiceService.createInvoice() có sẵn), lưu liên kết
-- nguồn qua sales_quotes.converted_invoice_id (KHÔNG thêm cột vào sales_invoices — giữ
-- nguyên schema đã duyệt của SALES-INV-T01), chặn chuyển đổi trùng bằng UPDATE có điều kiện
-- WHERE status='accepted' AND converted_invoice_id IS NULL trong cùng transaction với INSERT
-- hóa đơn (atomic — rollback cả 2 nếu 1 trong 2 thất bại).
--
-- Idempotent. Kiểm tra sau: SELECT COUNT(*) FROM sales_quotes;
--               SELECT COUNT(*) FROM sales_quote_lines;
-- ============================================================

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF OBJECT_ID('dbo.sales_quotes', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.sales_quotes (
    id                    INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    so_bg                 VARCHAR(30)    NULL,                 -- số báo giá, tự do
    ngay_bg               DATE           NOT NULL,             -- ngày lập báo giá
    ngay_het_han          DATE           NULL,                 -- ngày hết hạn hiệu lực (NULL = không đặt hạn)
    ma_dvcs               VARCHAR(8)     NOT NULL CONSTRAINT DF_sq_dvcs DEFAULT ('CTY'),
    ma_kh                 VARCHAR(16)    NOT NULL,             -- khách hàng (dmkh.ma_kh, không FK vật lý)
    dien_giai             NVARCHAR(500)  NULL,
    tong_tien             NUMERIC(19,4)  NOT NULL CONSTRAINT DF_sq_tong DEFAULT (0), -- SUM(lines.thanh_tien), server tính
    status                VARCHAR(12)    NOT NULL CONSTRAINT DF_sq_status DEFAULT ('draft'),
    converted_invoice_id  INT            NULL,                 -- sales_invoices.id sau khi chuyển đổi (chặn chuyển đổi trùng)
    created_by            VARCHAR(64)    NULL,
    sent_by               VARCHAR(64)    NULL,
    sent_at               DATETIME       NULL,
    decided_by             VARCHAR(64)    NULL,                -- người đánh dấu accepted/rejected/expired
    decided_at             DATETIME       NULL,
    converted_by          VARCHAR(64)    NULL,
    converted_at          DATETIME       NULL,
    created_at            DATETIME       NOT NULL CONSTRAINT DF_sq_created DEFAULT (GETDATE()),
    updated_at            DATETIME       NULL,
    updated_by            VARCHAR(64)    NULL,
    CONSTRAINT FK_sq_invoice FOREIGN KEY (converted_invoice_id) REFERENCES dbo.sales_invoices(id),
    CONSTRAINT CK_sq_status CHECK (status IN ('draft','sent','accepted','rejected','expired','converted')),
    CONSTRAINT CK_sq_amount CHECK (tong_tien >= 0),
    CONSTRAINT CK_sq_hethan CHECK (ngay_het_han IS NULL OR ngay_het_han >= ngay_bg)
  );
  CREATE INDEX IX_sq_status  ON dbo.sales_quotes (status);
  CREATE INDEX IX_sq_ngay_bg ON dbo.sales_quotes (ngay_bg);
  CREATE INDEX IX_sq_ma_kh   ON dbo.sales_quotes (ma_kh);
  PRINT 'Đã tạo bảng sales_quotes.';
END
ELSE PRINT 'sales_quotes đã tồn tại — bỏ qua.';

IF OBJECT_ID('dbo.sales_quote_lines', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.sales_quote_lines (
    id            INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    quote_id      INT            NOT NULL,
    ma_hang       VARCHAR(50)    NULL,                 -- mã hàng NẾU CÓ — trường tự do, không FK (chưa có danh mục hàng hóa)
    ten_hang      NVARCHAR(500)  NOT NULL,              -- tên hàng / nội dung dịch vụ
    dvt           VARCHAR(20)    NULL,                  -- đơn vị tính
    so_luong      NUMERIC(19,4)  NOT NULL CONSTRAINT DF_sql_soluong DEFAULT (1),
    don_gia       NUMERIC(19,4)  NOT NULL CONSTRAINT DF_sql_dongia DEFAULT (0),
    chiet_khau    NUMERIC(19,4)  NOT NULL CONSTRAINT DF_sql_ck DEFAULT (0),
    thue_suat_tk  NUMERIC(5,2)   NULL,                  -- thuế suất THAM KHẢO — không dùng để hạch toán
    thanh_tien    NUMERIC(19,4)  NOT NULL,              -- = so_luong*don_gia - chiet_khau, server tính
    ghi_chu       NVARCHAR(500)  NULL,
    CONSTRAINT FK_sql_quote FOREIGN KEY (quote_id) REFERENCES dbo.sales_quotes(id),
    CONSTRAINT CK_sql_soluong CHECK (so_luong > 0),
    CONSTRAINT CK_sql_dongia CHECK (don_gia >= 0),
    CONSTRAINT CK_sql_ck CHECK (chiet_khau >= 0),
    CONSTRAINT CK_sql_thanhtien CHECK (thanh_tien >= 0),
    CONSTRAINT CK_sql_thuesuat CHECK (thue_suat_tk IS NULL OR thue_suat_tk >= 0),
    CONSTRAINT CK_sql_ck_max CHECK (chiet_khau <= so_luong * don_gia)
  );
  CREATE INDEX IX_sql_quote ON dbo.sales_quote_lines (quote_id);
  PRINT 'Đã tạo bảng sales_quote_lines.';
END
ELSE PRINT 'sales_quote_lines đã tồn tại — bỏ qua.';

IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'sales_quote.view')
BEGIN
  INSERT INTO permissions (name, code, module)
  VALUES (N'Xem báo giá bán hàng', 'sales_quote.view', 'sales_quote');
  PRINT 'Đã thêm permission sales_quote.view.';
END;

IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'sales_quote.manage')
BEGIN
  INSERT INTO permissions (name, code, module)
  VALUES (N'Tạo/gửi/xác nhận/chuyển đổi báo giá bán hàng', 'sales_quote.manage', 'sales_quote');
  PRINT 'Đã thêm permission sales_quote.manage.';
END;

PRINT 'Migration 025 UP hoàn tất.';
