-- Migration 015 DOWN
IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'bank_statement_lines' AND COLUMN_NAME = 'recon_link_id')
  ALTER TABLE dbo.bank_statement_lines DROP COLUMN recon_link_id;
IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'bank_recon_links')
BEGIN
  DROP TABLE dbo.bank_recon_links;
  PRINT 'Xoa bank_recon_links OK.';
END
PRINT 'Migration 015 DOWN hoan tat.';
