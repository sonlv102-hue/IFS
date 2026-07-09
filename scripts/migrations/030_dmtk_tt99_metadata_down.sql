-- ============================================================
-- Migration 030 DOWN — Gỡ IFS-TT99-ACCOUNT-FOUNDATION-T01
-- Xóa 3 cột metadata. CẢNH BÁO: mất is_posting_account/normal_balance/tt99_source đã
-- backfill — không ảnh hưởng tk/ten_tk/tk_me/bac_tk hay bất kỳ cột gốc nào khác của dmtk.
-- Không xóa 16 tài khoản đã seed (215, 2151...) — nếu cần gỡ cả dữ liệu seed, chạy thêm
-- DELETE FROM dmtk WHERE tt99_source = 1 AND tk IN (...) TRƯỚC khi DROP cột tt99_source,
-- vì sau khi DROP sẽ không còn cách xác định tài khoản nào là do script này thêm.
-- ============================================================

IF EXISTS (SELECT 1 FROM sys.default_constraints WHERE name = 'DF_dmtk_tt99_source')
BEGIN
  ALTER TABLE dmtk DROP CONSTRAINT DF_dmtk_tt99_source;
END;

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.dmtk') AND name = 'tt99_source')
BEGIN
  ALTER TABLE dmtk DROP COLUMN tt99_source;
END;

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.dmtk') AND name = 'normal_balance')
BEGIN
  ALTER TABLE dmtk DROP COLUMN normal_balance;
END;

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.dmtk') AND name = 'is_posting_account')
BEGIN
  ALTER TABLE dmtk DROP COLUMN is_posting_account;
END;

PRINT 'Migration 030 DOWN hoàn tất.';
