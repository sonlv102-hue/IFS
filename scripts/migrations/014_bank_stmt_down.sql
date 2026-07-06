-- Migration 014 DOWN -- Xoa sao ke ngan hang
-- CANH BAO: Xoa cascade bank_statement_lines. Nen chay 015_down truoc.
IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'bank_statement_lines')
BEGIN
  IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_stmt_line_hash')
    DROP INDEX UX_stmt_line_hash ON dbo.bank_statement_lines;
  DROP TABLE dbo.bank_statement_lines;
  PRINT 'Xoa bank_statement_lines OK.';
END
IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'bank_statements')
BEGIN
  DROP TABLE dbo.bank_statements;
  PRINT 'Xoa bank_statements OK.';
END
IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'bank_import_profiles')
BEGIN
  DROP TABLE dbo.bank_import_profiles;
  PRINT 'Xoa bank_import_profiles OK.';
END
PRINT 'Migration 014 DOWN hoan tat.';
