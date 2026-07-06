-- ============================================================
-- Migration 014 UP -- Bank Statement Import (BK-STMT-T01)
-- Bảng nhập sao kê ngân hàng, dòng giao dịch, và profile import.
-- Idempotent: kiểm tra IF NOT EXISTS trước khi CREATE.
-- Rollback: 014_bank_stmt_down.sql
-- ============================================================

-- 1. bank_statements: header của từng file sao kê
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'bank_statements')
BEGIN
  CREATE TABLE dbo.bank_statements (
    id                INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    bank_account_id   INT NOT NULL REFERENCES dbo.dm_bank_accounts(id),
    stmt_date_from    DATE NOT NULL,
    stmt_date_to      DATE NOT NULL,
    currency          CHAR(3)         NOT NULL DEFAULT 'VND',
    opening_balance   NUMERIC(19,4)   NOT NULL DEFAULT 0,
    closing_balance   NUMERIC(19,4)   NOT NULL DEFAULT 0,
    total_debit       NUMERIC(19,4)   NOT NULL DEFAULT 0,
    total_credit      NUMERIC(19,4)   NOT NULL DEFAULT 0,
    source_file       NVARCHAR(255)   NULL,
    import_note       NVARCHAR(500)   NULL,
    status            VARCHAR(20)     NOT NULL DEFAULT 'draft',  -- draft, confirmed
    created_by        VARCHAR(64)     NULL,
    created_at        DATETIME        NOT NULL DEFAULT GETDATE(),
    updated_at        DATETIME        NOT NULL DEFAULT GETDATE()
  );
  PRINT 'Tao bang bank_statements OK.';
END
ELSE PRINT 'bank_statements da ton tai -- bo qua.';

-- 2. bank_statement_lines: từng dòng giao dịch
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'bank_statement_lines')
BEGIN
  CREATE TABLE dbo.bank_statement_lines (
    id            INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    stmt_id       INT NOT NULL REFERENCES dbo.bank_statements(id) ON DELETE CASCADE,
    txn_date      DATE NOT NULL,
    value_date    DATE NULL,
    description   NVARCHAR(500) NULL,
    ref_no        NVARCHAR(100) NULL,
    debit         NUMERIC(19,4) NOT NULL DEFAULT 0,
    credit        NUMERIC(19,4) NOT NULL DEFAULT 0,
    balance       NUMERIC(19,4) NULL,
    -- Hash để chống trùng: (ngay|ref_no|debit|credit)
    line_hash     AS (CONVERT(VARCHAR(64), HASHBYTES('SHA2_256',
                    CONVERT(VARCHAR(10), txn_date, 120) + '|' +
                    ISNULL(CONVERT(VARCHAR(100), ref_no), '') + '|' +
                    CONVERT(VARCHAR(25), ISNULL(debit, 0)) + '|' +
                    CONVERT(VARCHAR(25), ISNULL(credit, 0))
                  ), 2)) PERSISTED,
    recon_status  VARCHAR(20) NOT NULL DEFAULT 'unmatched',  -- unmatched, matched, partial, excluded
    created_at    DATETIME NOT NULL DEFAULT GETDATE()
  );
  PRINT 'Tao bang bank_statement_lines OK.';
END
ELSE PRINT 'bank_statement_lines da ton tai -- bo qua.';

-- Unique index chống trùng
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_stmt_line_hash' AND object_id = OBJECT_ID('bank_statement_lines'))
BEGIN
  CREATE UNIQUE INDEX UX_stmt_line_hash ON dbo.bank_statement_lines(stmt_id, line_hash);
  PRINT 'Tao UX_stmt_line_hash OK.';
END
ELSE PRINT 'UX_stmt_line_hash da ton tai -- bo qua.';

-- 3. bank_import_profiles: cấu hình map cột theo ngân hàng
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'bank_import_profiles')
BEGIN
  CREATE TABLE dbo.bank_import_profiles (
    id           INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    bank_name    NVARCHAR(100) NOT NULL,
    profile_name NVARCHAR(100) NOT NULL,
    col_map      NVARCHAR(MAX) NOT NULL,  -- JSON: {"date":0,"ref":1,"debit":3,"credit":4,"desc":2}
    date_format  VARCHAR(30)   NULL DEFAULT 'DD/MM/YYYY',
    created_at   DATETIME      NOT NULL DEFAULT GETDATE()
  );
  PRINT 'Tao bang bank_import_profiles OK.';
END
ELSE PRINT 'bank_import_profiles da ton tai -- bo qua.';

-- 4. Them quyen bank.edit neu chua co (bank.view da co san tu truoc - BANK-MASTER/BANK-UNC)
-- Sua: bang permissions dung schema (id UNIQUEIDENTIFIER DEFAULT NEWID(), name, code, module) -
-- KHONG phai (permission_key, description) nhu ban goc cua migration nay (se loi "Invalid column
-- name" neu chay nguyen ban, da xac minh truc tiep tren MinERP_DEV truoc khi sua).
IF NOT EXISTS (SELECT 1 FROM dbo.permissions WHERE code = 'bank.edit')
  INSERT INTO dbo.permissions (name, code, module)
  VALUES (N'Nhap / xac nhan sao ke ngan hang', 'bank.edit', 'bank');

PRINT 'Migration 014 UP hoan tat.';
