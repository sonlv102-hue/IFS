-- ============================================================
-- Migration 019 UP — PUR-INV-MIN-T01: Hóa đơn mua hàng (phạm vi tối thiểu)
-- Quyết định nghiệp vụ: docs/decisions/2026-07-08_sales-purchase-scope-decision.md mục 2
-- Bảng: purchase_invoices (header) + purchase_invoice_lines (dòng STOCK/EXPENSE_SERVICE)
--       + goods_receipts + goods_receipt_lines (phiếu nhập tối thiểu, sinh tự động từ dòng STOCK)
--       + inventory_balances (tồn kho CƠ BẢN theo số lượng — không FIFO/AVCO, không xuất kho)
-- Posting rule: PURCHASE_INV_POST — Nợ 152/153/156/211/241/627/641/642/622/133 / Có 331,
--               mã chứng từ HDM1 (mã MỚI — không dùng PN1/PNC theo quyết định, dmct không cần
--               INSERT vì không có FK/code nào của MiniERP đọc bảng dmct — xác minh trước khi viết)
-- Idempotent. Kiểm tra sau:
--   SELECT COUNT(*) FROM purchase_invoices;
--   SELECT * FROM posting_rules WHERE event_code = 'PURCHASE_INV_POST';
--   SELECT * FROM inventory_balances;
-- ============================================================

IF OBJECT_ID('dbo.purchase_invoices', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.purchase_invoices (
    id                INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    so_hd_ncc         VARCHAR(30)    NOT NULL,             -- số hóa đơn NHÀ CUNG CẤP (không phải số tự sinh)
    ngay_hd           DATE           NOT NULL,             -- ngày hóa đơn
    ngay_ct           DATE           NOT NULL,             -- ngày hạch toán
    han_tt            DATE           NULL,                 -- hạn thanh toán
    ma_dvcs           VARCHAR(8)     NOT NULL CONSTRAINT DF_puinv_dvcs DEFAULT ('CTY'),
    ma_kh             VARCHAR(16)    NOT NULL,             -- nhà cung cấp (dmkh.ma_kh, không FK vật lý — đúng quy ước hiện tại)
    ma_nt             VARCHAR(8)     NOT NULL CONSTRAINT DF_puinv_nt DEFAULT ('VND'),
    ty_gia            NUMERIC(19,6)  NOT NULL CONSTRAINT DF_puinv_tygia DEFAULT (1),
    ma_kho            VARCHAR(16)    NULL,                 -- kho nhận hàng (chỉ có ý nghĩa nếu có dòng STOCK)
    ma_dt             VARCHAR(16)    NULL,                 -- dự án/bộ phận (nếu có)
    dien_giai         NVARCHAR(500)  NULL,
    tien_hang         NUMERIC(19,4)  NOT NULL,             -- tổng tiền hàng trước thuế (= tổng thanh_tien các dòng)
    tien_thue         NUMERIC(19,4)  NOT NULL CONSTRAINT DF_puinv_thue DEFAULT (0),
    tong_tien         NUMERIC(19,4)  NOT NULL,
    status            VARCHAR(12)    NOT NULL CONSTRAINT DF_puinv_status DEFAULT ('draft'),
      -- draft -> confirmed -> posted -> reversed (KHÔNG quay lại confirmed sau reversed — khác
      -- sales_invoices; sửa sau ghi sổ phải lập chứng từ mới, theo đúng quyết định mục 2)
      -- cancelled: chỉ từ draft/confirmed
    last_post_error   NVARCHAR(1000) NULL,
    acc_event_id      INT            NULL,
    created_by        VARCHAR(64)    NULL,
    confirmed_by      VARCHAR(64)    NULL,
    confirmed_at      DATETIME       NULL,
    cancelled_by      VARCHAR(64)    NULL,
    cancelled_at      DATETIME       NULL,
    reversed_by       VARCHAR(64)    NULL,
    reversed_at       DATETIME       NULL,
    created_at        DATETIME       NOT NULL CONSTRAINT DF_puinv_created DEFAULT (GETDATE()),
    updated_at        DATETIME       NULL,
    updated_by        VARCHAR(64)    NULL,
    CONSTRAINT CK_puinv_status CHECK (status IN ('draft','confirmed','posted','cancelled','reversed')),
    CONSTRAINT CK_puinv_amount CHECK (tien_hang > 0 AND tien_thue >= 0 AND tong_tien > 0)
  );
  CREATE INDEX IX_puinv_status  ON dbo.purchase_invoices (status);
  CREATE INDEX IX_puinv_ngay_hd ON dbo.purchase_invoices (ngay_hd);
  CREATE INDEX IX_puinv_ma_kh   ON dbo.purchase_invoices (ma_kh);
  -- Không UNIQUE (so_hd_ncc) đơn lẻ — số hóa đơn NCC có thể trùng giữa các NCC khác nhau
  CREATE UNIQUE INDEX UX_puinv_ncc_so ON dbo.purchase_invoices (ma_kh, so_hd_ncc);
  PRINT 'Đã tạo bảng purchase_invoices.';
END
ELSE
  PRINT 'purchase_invoices đã tồn tại — bỏ qua.';

IF OBJECT_ID('dbo.purchase_invoice_lines', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.purchase_invoice_lines (
    id                INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    invoice_id        INT            NOT NULL,
    line_no           INT            NOT NULL,             -- thứ tự dòng trong hóa đơn (1,2,3...)
    line_type         VARCHAR(16)    NOT NULL,             -- 'STOCK' | 'EXPENSE_SERVICE'
    ma_hang           VARCHAR(32)    NULL,                 -- mã hàng tự do (chưa có danh mục hàng hóa chính thức) — BẮT BUỘC nếu line_type=STOCK (để tồn kho cơ bản đối chiếu được theo mặt hàng)
    ten_hang          NVARCHAR(255)  NOT NULL,              -- tên hàng/dịch vụ
    dvt               NVARCHAR(20)   NULL,                  -- đơn vị tính
    so_luong          NUMERIC(19,4)  NOT NULL CONSTRAINT DF_puinvl_sl DEFAULT (1),
    don_gia           NUMERIC(19,4)  NOT NULL,
    thanh_tien        NUMERIC(19,4)  NOT NULL,              -- = so_luong * don_gia (kiểm tra ở service, không tự tính bằng computed column để tránh sai số làm tròn)
    thue_suat         NUMERIC(5,2)   NOT NULL CONSTRAINT DF_puinvl_thuesuat DEFAULT (0),
    tien_thue         NUMERIC(19,4)  NOT NULL CONSTRAINT DF_puinvl_thue DEFAULT (0),
    tk_no             VARCHAR(16)    NOT NULL,              -- TK hàng/chi phí (kế toán chọn: 152x/153x/156x/211x/627x/641x/642x/622x...)
    tk_thue           VARCHAR(16)    NULL,                  -- TK thuế GTGT đầu vào (133x) — bắt buộc nếu tien_thue > 0. Không có trong văn bản quyết định gốc, suy ra theo nguyên tắc kế toán (thuế phải có TK riêng, không gộp vào TK hàng/công nợ) — cùng mẫu tk_co_thue của sales_invoices
    tk_co             VARCHAR(16)    NOT NULL,              -- TK công nợ/thanh toán (331x, kế toán chọn)
    goods_receipt_line_id INT        NULL,                  -- liên kết dòng phiếu nhập tương ứng, gán khi POSTED (chỉ dòng STOCK)
    CONSTRAINT FK_puinvl_invoice FOREIGN KEY (invoice_id) REFERENCES dbo.purchase_invoices(id),
    CONSTRAINT CK_puinvl_type CHECK (line_type IN ('STOCK','EXPENSE_SERVICE')),
    CONSTRAINT CK_puinvl_ma_hang_stock CHECK (line_type <> 'STOCK' OR ma_hang IS NOT NULL),
    CONSTRAINT CK_puinvl_amount CHECK (so_luong > 0 AND don_gia >= 0 AND thanh_tien >= 0 AND thue_suat >= 0 AND tien_thue >= 0),
    CONSTRAINT CK_puinvl_tk_thue CHECK (tien_thue = 0 OR tk_thue IS NOT NULL)
  );
  CREATE INDEX IX_puinvl_invoice ON dbo.purchase_invoice_lines (invoice_id);
  CREATE INDEX IX_puinvl_ma_hang ON dbo.purchase_invoice_lines (ma_hang);
  PRINT 'Đã tạo bảng purchase_invoice_lines.';
END
ELSE
  PRINT 'purchase_invoice_lines đã tồn tại — bỏ qua.';

-- Phiếu nhập tối thiểu — CHỈ ghi nhận đã nhập bao nhiêu từ hóa đơn nào, KHÔNG có logic
-- xuất kho/giá vốn FIFO/AVCO (Blueprint Kho vẫn BLOCKED_BY_BUSINESS_DECISION, chờ khảo sát NPL).
IF OBJECT_ID('dbo.goods_receipts', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.goods_receipts (
    id                INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    source_type       VARCHAR(20)    NOT NULL CONSTRAINT DF_gr_source DEFAULT ('purchase_invoice'),
    source_id         INT            NOT NULL,              -- purchase_invoices.id
    ngay_nhap         DATE           NOT NULL,
    ma_kho            VARCHAR(16)    NOT NULL,
    ma_dvcs           VARCHAR(8)     NOT NULL CONSTRAINT DF_gr_dvcs DEFAULT ('CTY'),
    created_at        DATETIME       NOT NULL CONSTRAINT DF_gr_created DEFAULT (GETDATE()),
    created_by        VARCHAR(64)    NULL,
    CONSTRAINT UQ_gr_source UNIQUE (source_type, source_id)  -- chặn tạo phiếu nhập trùng từ cùng 1 hóa đơn
  );
  PRINT 'Đã tạo bảng goods_receipts.';
END
ELSE
  PRINT 'goods_receipts đã tồn tại — bỏ qua.';

IF OBJECT_ID('dbo.goods_receipt_lines', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.goods_receipt_lines (
    id                INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    receipt_id        INT            NOT NULL,
    invoice_line_id   INT            NOT NULL,              -- purchase_invoice_lines.id nguồn
    ma_hang           VARCHAR(32)    NOT NULL,
    ten_hang          NVARCHAR(255)  NOT NULL,
    dvt               NVARCHAR(20)   NULL,
    so_luong          NUMERIC(19,4)  NOT NULL,
    don_gia_goc       NUMERIC(19,4)  NOT NULL,               -- giá gốc từ hóa đơn (CHƯA cộng chi phí phân bổ — PUR-ALLOC-T01 xử lý sau)
    CONSTRAINT FK_grl_receipt FOREIGN KEY (receipt_id) REFERENCES dbo.goods_receipts(id),
    CONSTRAINT FK_grl_invline FOREIGN KEY (invoice_line_id) REFERENCES dbo.purchase_invoice_lines(id),
    CONSTRAINT CK_grl_amount CHECK (so_luong > 0 AND don_gia_goc >= 0)
  );
  CREATE INDEX IX_grl_receipt ON dbo.goods_receipt_lines (receipt_id);
  PRINT 'Đã tạo bảng goods_receipt_lines.';
END
ELSE
  PRINT 'goods_receipt_lines đã tồn tại — bỏ qua.';

-- Tồn kho CƠ BẢN (chỉ số lượng, theo quyết định 2026-07-08 khi đóng NEEDS_CLARIFICATION) —
-- KHÔNG có giá vốn bình quân/FIFO, KHÔNG có xuất kho (chưa có ticket nào giảm so_luong_ton).
-- Chỉ cộng dồn khi goods_receipt_lines được tạo (qua PUR-INV-MIN-T01). Ticket Xuất kho tương
-- lai (thuộc Blueprint Kho, hiện BLOCKED) sẽ là nơi TRỪ so_luong_ton — bảng này thiết kế để
-- dùng lại được, không phải thiết kế riêng sẽ phải bỏ.
IF OBJECT_ID('dbo.inventory_balances', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.inventory_balances (
    id                INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    ma_kho            VARCHAR(16)    NOT NULL,
    ma_hang           VARCHAR(32)    NOT NULL,
    ten_hang          NVARCHAR(255)  NOT NULL,              -- lưu lại tên hiển thị gần nhất (mã hàng tự do, chưa chuẩn hóa)
    so_luong_ton      NUMERIC(19,4)  NOT NULL CONSTRAINT DF_invbal_ton DEFAULT (0),
    updated_at        DATETIME       NOT NULL CONSTRAINT DF_invbal_updated DEFAULT (GETDATE()),
    CONSTRAINT UQ_invbal_kho_hang UNIQUE (ma_kho, ma_hang),
    CONSTRAINT CK_invbal_ton CHECK (so_luong_ton >= 0)
  );
  PRINT 'Đã tạo bảng inventory_balances.';
END
ELSE
  PRINT 'inventory_balances đã tồn tại — bỏ qua.';

-- Posting rule — TK cấu hình tại đây, không hard-code trong code. Dr rộng vì "TK hàng/chi
-- phí" do kế toán tự chọn (không hard-code TK con cụ thể, đúng nguyên tắc dự án).
IF NOT EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'PURCHASE_INV_POST')
BEGIN
  INSERT INTO posting_rules (event_code, description, dr_prefixes, cr_prefixes, effective_from, status)
  VALUES ('PURCHASE_INV_POST', N'Hóa đơn mua hàng — ghi nhận hàng/chi phí + thuế GTGT đầu vào / công nợ phải trả NCC',
          '152,153,156,211,241,627,641,642,622,133', '331', '2020-01-01', '1');
  PRINT 'Đã thêm posting rule PURCHASE_INV_POST.';
END;

-- Permission (admin bypass sẵn; role khác gán qua UI Quản trị vai trò — đúng mẫu SALES-INV-T01)
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'purchase_invoice.view')
BEGIN
  INSERT INTO permissions (name, code, module)
  VALUES (N'Xem hóa đơn mua hàng', 'purchase_invoice.view', 'purchase_invoice');
  PRINT 'Đã thêm permission purchase_invoice.view.';
END;

IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'purchase_invoice.manage')
BEGIN
  INSERT INTO permissions (name, code, module)
  VALUES (N'Tạo/xác nhận/hạch toán/hủy hóa đơn mua hàng', 'purchase_invoice.manage', 'purchase_invoice');
  PRINT 'Đã thêm permission purchase_invoice.manage.';
END;

PRINT 'Migration 019 UP hoàn tất.';
