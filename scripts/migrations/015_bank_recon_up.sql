-- Migration 015 UP -- Bank Reconciliation Links (BK-RECON-T01)
-- Idempotent. Chay 014 UP truoc.
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'bank_recon_links')
BEGIN
  CREATE TABLE dbo.bank_recon_links (
    id            INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    stmt_line_id  INT NOT NULL REFERENCES dbo.bank_statement_lines(id),
    voucher_type  VARCHAR(10)     NULL,   -- BC1, BN1, UN1
    stt_rec       VARCHAR(20)     NULL,   -- khoa chung tu ke toan
    unc_id        INT             NULL,   -- bank_payment_orders.id
    match_type    VARCHAR(20)     NOT NULL DEFAULT 'manual',  -- auto, manual, split
    match_amount  NUMERIC(19,4)   NOT NULL,
    match_note    NVARCHAR(255)   NULL,
    matched_by    VARCHAR(64)     NULL,
    matched_at    DATETIME        NOT NULL DEFAULT GETDATE()
  );
  PRINT 'Tao bang bank_recon_links OK.';
END
ELSE PRINT 'bank_recon_links da ton tai -- bo qua.';

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_recon_stmt_line' AND object_id = OBJECT_ID('bank_recon_links'))
BEGIN
  CREATE INDEX IX_recon_stmt_line ON dbo.bank_recon_links(stmt_line_id);
  PRINT 'Tao IX_recon_stmt_line OK.';
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_recon_stt_rec' AND object_id = OBJECT_ID('bank_recon_links'))
BEGIN
  CREATE INDEX IX_recon_stt_rec ON dbo.bank_recon_links(stt_rec) WHERE stt_rec IS NOT NULL;
  PRINT 'Tao IX_recon_stt_rec OK.';
END

-- Them cot recon_link_id vao bank_statement_lines neu chua co
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'bank_statement_lines' AND COLUMN_NAME = 'recon_link_id')
BEGIN
  ALTER TABLE dbo.bank_statement_lines ADD recon_link_id INT NULL;
  PRINT 'Them cot bank_statement_lines.recon_link_id OK.';
END

PRINT 'Migration 015 UP hoan tat.';
