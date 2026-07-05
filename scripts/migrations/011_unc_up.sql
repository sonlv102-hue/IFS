-- ============================================================
-- Migration 011 UP — BANK-UNC: Ủy nhiệm chi
-- Bảng: bank_payment_orders (header), bank_payment_order_refs (chứng từ nguồn n-n)
-- Posting rules: UNC_PAID (thanh toán qua ngân hàng), BANK_FEE (phí ngân hàng)
-- Hạch toán qua Posting Engine với ma_ct = 'UN1'. Idempotent.
-- Kiểm tra sau: SELECT COUNT(*) FROM bank_payment_orders;
--               SELECT * FROM posting_rules WHERE event_code IN ('UNC_PAID','BANK_FEE');
-- ============================================================

IF OBJECT_ID('dbo.bank_payment_orders', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.bank_payment_orders (
    id                  INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    so_unc              VARCHAR(20)    NOT NULL,             -- UNC + YYMM + seq, tự sinh
    ngay_lap            DATE           NOT NULL,             -- ngày lập
    ngay_ct             DATE           NOT NULL,             -- ngày hạch toán
    ma_dvcs             VARCHAR(8)     NOT NULL CONSTRAINT DF_unc_dvcs DEFAULT ('CTY'),
    bank_account_id     INT            NOT NULL,             -- FK dm_bank_accounts (TK trả tiền)
    beneficiary_ma_kh   VARCHAR(16)    NULL,                 -- mã đối tác dmkh (nếu có)
    beneficiary_name    NVARCHAR(200)  NOT NULL,             -- người thụ hưởng
    beneficiary_bank    NVARCHAR(200)  NULL,                 -- ngân hàng thụ hưởng
    beneficiary_branch  NVARCHAR(200)  NULL,
    beneficiary_account VARCHAR(30)    NULL,                 -- số TK thụ hưởng
    noi_dung            NVARCHAR(500)  NOT NULL,             -- nội dung thanh toán
    ma_nt               VARCHAR(8)     NOT NULL CONSTRAINT DF_unc_nt DEFAULT ('VND'),
    ty_gia              NUMERIC(19,6)  NOT NULL CONSTRAINT DF_unc_tygia DEFAULT (1),
    so_tien             NUMERIC(19,4)  NOT NULL,             -- nguyên tệ
    so_tien_qd          NUMERIC(19,4)  NOT NULL,             -- quy đổi VND
    tk_no               VARCHAR(16)    NOT NULL,             -- TK Nợ đối ứng (331/6xx/133... theo posting rule)
    status              VARCHAR(12)    NOT NULL CONSTRAINT DF_unc_status DEFAULT ('draft'),
      -- draft -> pending -> approved -> sent -> paid -> posted; cancelled
    nguoi_lap           VARCHAR(64)    NULL,                 -- username người lập
    nguoi_kiem_soat     VARCHAR(64)    NULL,                 -- username người kiểm soát (submit)
    nguoi_duyet         VARCHAR(64)    NULL,                 -- username người duyệt
    acc_event_id        INT            NULL,                 -- acc_events.id khi đã ghi sổ
    note                NVARCHAR(500)  NULL,
    created_at          DATETIME       NOT NULL CONSTRAINT DF_unc_created DEFAULT (GETDATE()),
    updated_at          DATETIME       NULL,
    updated_by          VARCHAR(64)    NULL,
    CONSTRAINT UQ_unc_so UNIQUE (so_unc),
    CONSTRAINT FK_unc_bank_account FOREIGN KEY (bank_account_id) REFERENCES dbo.dm_bank_accounts (id),
    CONSTRAINT CK_unc_status CHECK (status IN ('draft','pending','approved','sent','paid','posted','cancelled')),
    CONSTRAINT CK_unc_amount CHECK (so_tien > 0 AND so_tien_qd > 0)
  );
  CREATE INDEX IX_unc_status  ON dbo.bank_payment_orders (status);
  CREATE INDEX IX_unc_ngay_ct ON dbo.bank_payment_orders (ngay_ct);
  CREATE INDEX IX_unc_bank    ON dbo.bank_payment_orders (bank_account_id);
  PRINT 'Đã tạo bảng bank_payment_orders.';
END
ELSE
  PRINT 'bank_payment_orders đã tồn tại — bỏ qua.';

IF OBJECT_ID('dbo.bank_payment_order_refs', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.bank_payment_order_refs (
    id          INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    unc_id      INT            NOT NULL,
    ref_type    VARCHAR(20)    NOT NULL,   -- invoice / debt / payment_request / advance / refund / contract / loan / manual
    ref_no      NVARCHAR(50)   NOT NULL,   -- số hóa đơn / số chứng từ nguồn
    ref_amount  NUMERIC(19,4)  NOT NULL,
    note        NVARCHAR(300)  NULL,
    CONSTRAINT FK_uncref_unc FOREIGN KEY (unc_id) REFERENCES dbo.bank_payment_orders (id) ON DELETE CASCADE,
    CONSTRAINT UQ_uncref UNIQUE (unc_id, ref_type, ref_no),
    CONSTRAINT CK_uncref_type CHECK (ref_type IN ('invoice','debt','payment_request','advance','refund','contract','loan','manual')),
    CONSTRAINT CK_uncref_amount CHECK (ref_amount > 0)
  );
  CREATE INDEX IX_uncref_ref ON dbo.bank_payment_order_refs (ref_type, ref_no);
  PRINT 'Đã tạo bảng bank_payment_order_refs.';
END
ELSE
  PRINT 'bank_payment_order_refs đã tồn tại — bỏ qua.';

-- Posting rules (TK cho phép cấu hình tại đây — không hard-code trong code)
IF NOT EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'UNC_PAID')
BEGIN
  INSERT INTO posting_rules (event_code, description, dr_prefixes, cr_prefixes, effective_from, status)
  VALUES ('UNC_PAID', N'Ủy nhiệm chi — thanh toán qua ngân hàng (Nợ công nợ/chi phí/tài sản, Có 112)',
          '331,141,133,152,153,156,154,211,213,217,241,242,621,622,627,632,635,641,642,811,333,338,334,341',
          '112', '2020-01-01', '1');
  PRINT 'Đã thêm posting rule UNC_PAID.';
END;

IF NOT EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'BANK_FEE')
BEGIN
  INSERT INTO posting_rules (event_code, description, dr_prefixes, cr_prefixes, effective_from, status)
  VALUES ('BANK_FEE', N'Phí ngân hàng (Nợ 635/642, Có 112)',
          '635,642', '112', '2020-01-01', '1');
  PRINT 'Đã thêm posting rule BANK_FEE.';
END;

PRINT 'Migration 011 UP hoàn tất.';
