-- ============================================================
-- Migration 016 UP — SALES-INV-T01: Hóa đơn bán hàng cần hạch toán
-- Phạm vi tối thiểu đã duyệt: docs/decisions/2026-07-07_sales-invoice-minimal-scope.md
-- Bảng: sales_invoices (header-only, KHÔNG có SO/giao hàng/tồn kho/giá vốn — chờ Blueprint Bán hàng)
-- Posting rule: SALES_INV_POST — Nợ 131x / Có 511x + 3331x, mã chứng từ HD1 (tái dùng mã dmct sẵn có)
-- Idempotent. Kiểm tra sau: SELECT COUNT(*) FROM sales_invoices;
--               SELECT * FROM posting_rules WHERE event_code = 'SALES_INV_POST';
-- ============================================================

IF OBJECT_ID('dbo.sales_invoices', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.sales_invoices (
    id                INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    so_hd             VARCHAR(20)    NOT NULL,             -- số hóa đơn
    ngay_hd           DATE           NOT NULL,             -- ngày hóa đơn
    ngay_ct           DATE           NOT NULL,             -- ngày hạch toán
    ma_dvcs           VARCHAR(8)     NOT NULL CONSTRAINT DF_svinv_dvcs DEFAULT ('CTY'),
    ma_kh             VARCHAR(16)    NOT NULL,             -- khách hàng (dmkh.ma_kh, không FK vật lý)
    dien_giai         NVARCHAR(500)  NULL,
    tien_hang         NUMERIC(19,4)  NOT NULL,             -- tiền hàng trước thuế
    tien_thue         NUMERIC(19,4)  NOT NULL CONSTRAINT DF_svinv_thue DEFAULT (0),
    tong_tien         NUMERIC(19,4)  NOT NULL,             -- = tien_hang + tien_thue
    tk_no             VARCHAR(16)    NOT NULL,             -- TK Nợ — phải thu KH (131x, kế toán chọn)
    tk_co_dt          VARCHAR(16)    NOT NULL,             -- TK Có — doanh thu (511x, kế toán chọn)
    tk_co_thue        VARCHAR(16)    NULL,                 -- TK Có — thuế GTGT đầu ra (3331x), NULL nếu không thuế
    status            VARCHAR(12)    NOT NULL CONSTRAINT DF_svinv_status DEFAULT ('draft'),
      -- draft -> confirmed -> posted; cancelled (từ draft/confirmed); unpost: posted -> confirmed
    last_post_error   NVARCHAR(1000) NULL,                 -- lỗi hạch toán lần gần nhất (nếu có)
    acc_event_id      INT            NULL,                 -- acc_events.id khi đã ghi sổ
    created_by        VARCHAR(64)    NULL,
    confirmed_by      VARCHAR(64)    NULL,
    confirmed_at      DATETIME       NULL,
    cancelled_by      VARCHAR(64)    NULL,
    cancelled_at      DATETIME       NULL,
    created_at        DATETIME       NOT NULL CONSTRAINT DF_svinv_created DEFAULT (GETDATE()),
    updated_at        DATETIME       NULL,
    updated_by        VARCHAR(64)    NULL,
    CONSTRAINT UQ_svinv_so UNIQUE (so_hd),
    CONSTRAINT CK_svinv_status CHECK (status IN ('draft','confirmed','posted','cancelled')),
    CONSTRAINT CK_svinv_amount CHECK (tien_hang > 0 AND tien_thue >= 0 AND tong_tien > 0)
  );
  CREATE INDEX IX_svinv_status  ON dbo.sales_invoices (status);
  CREATE INDEX IX_svinv_ngay_hd ON dbo.sales_invoices (ngay_hd);
  CREATE INDEX IX_svinv_ma_kh   ON dbo.sales_invoices (ma_kh);
  PRINT 'Đã tạo bảng sales_invoices.';
END
ELSE
  PRINT 'sales_invoices đã tồn tại — bỏ qua.';

-- Posting rule (TK cấu hình được tại đây — không hard-code trong code)
IF NOT EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'SALES_INV_POST')
BEGIN
  INSERT INTO posting_rules (event_code, description, dr_prefixes, cr_prefixes, effective_from, status)
  VALUES ('SALES_INV_POST', N'Hóa đơn bán hàng — ghi nhận công nợ phải thu/doanh thu/thuế GTGT đầu ra',
          '131', '511,3331', '2020-01-01', '1');
  PRINT 'Đã thêm posting rule SALES_INV_POST.';
END;

-- Permission (admin bypass sẵn; role khác gán qua UI Quản trị vai trò)
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'sales_invoice.view')
BEGIN
  INSERT INTO permissions (name, code, module)
  VALUES (N'Xem hóa đơn bán hàng cần hạch toán', 'sales_invoice.view', 'sales_invoice');
  PRINT 'Đã thêm permission sales_invoice.view.';
END;

IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'sales_invoice.manage')
BEGIN
  INSERT INTO permissions (name, code, module)
  VALUES (N'Tạo/xác nhận/hạch toán/hủy hóa đơn bán hàng', 'sales_invoice.manage', 'sales_invoice');
  PRINT 'Đã thêm permission sales_invoice.manage.';
END;

PRINT 'Migration 016 UP hoàn tất.';
