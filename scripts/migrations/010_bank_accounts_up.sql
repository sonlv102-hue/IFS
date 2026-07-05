-- ============================================================
-- Migration 010 UP — BANK-MASTER: Danh mục tài khoản ngân hàng
-- Điều kiện tiên quyết cho UNC, sao kê, số dư, hạn mức tín dụng.
-- Idempotent. Kiểm tra sau: SELECT COUNT(*) FROM dm_bank_accounts;
-- ============================================================

IF OBJECT_ID('dbo.dm_bank_accounts', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.dm_bank_accounts (
    id            INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    account_no    VARCHAR(30)    NOT NULL,           -- số tài khoản tại ngân hàng
    bank_name     NVARCHAR(200)  NOT NULL,           -- tên ngân hàng
    bank_branch   NVARCHAR(200)  NULL,               -- chi nhánh
    ma_nt         VARCHAR(8)     NOT NULL CONSTRAINT DF_dmba_nt DEFAULT ('VND'),  -- loại tiền (currencies.ma_nt)
    tk            VARCHAR(16)    NOT NULL,           -- TK kế toán 112x chi tiết (dmtk) — validate ở service
    ma_dvcs       VARCHAR(8)     NOT NULL CONSTRAINT DF_dmba_dvcs DEFAULT ('CTY'),
    credit_limit  NUMERIC(19,4)  NULL,               -- hạn mức tín dụng/thấu chi (NULL = không theo dõi)
    is_default    CHAR(1)        NOT NULL CONSTRAINT DF_dmba_default DEFAULT ('0'),
    status        CHAR(1)        NOT NULL CONSTRAINT DF_dmba_status DEFAULT ('1'), -- 1 hoạt động / 0 khóa
    note          NVARCHAR(500)  NULL,
    created_at    DATETIME       NOT NULL CONSTRAINT DF_dmba_created DEFAULT (GETDATE()),
    created_by    VARCHAR(64)    NULL,               -- username (users.id là GUID)
    updated_at    DATETIME       NULL,
    updated_by    VARCHAR(64)    NULL,
    CONSTRAINT UQ_dmba_account UNIQUE (account_no, bank_name)
  );
  CREATE INDEX IX_dmba_tk     ON dbo.dm_bank_accounts (tk);
  CREATE INDEX IX_dmba_status ON dbo.dm_bank_accounts (status);
  PRINT 'Đã tạo bảng dm_bank_accounts.';
END
ELSE
  PRINT 'dm_bank_accounts đã tồn tại — bỏ qua.';

-- Quyền quản trị danh mục ngân hàng (admin bypass sẵn; role khác gán qua role_permissions)
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'bank.manage')
BEGIN
  INSERT INTO permissions (name, code, module)
  VALUES (N'Quản trị ngân hàng (danh mục TK, UNC)', 'bank.manage', 'bank');
  PRINT 'Đã thêm permission bank.manage.';
END
ELSE
  PRINT 'Permission bank.manage đã tồn tại — bỏ qua.';

PRINT 'Migration 010 UP hoàn tất.';
