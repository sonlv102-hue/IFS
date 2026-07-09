-- ============================================================
-- Migration 030 UP — IFS-TT99-ACCOUNT-FOUNDATION-T01
-- Thêm 3 cột metadata vào dmtk (không đổi tk/ten_tk/tk_me/bac_tk hiện có):
--   is_posting_account BIT  — có được hạch toán trực tiếp không (backfill ở bước seed,
--                             sau đó ALTER NOT NULL — xem 030_dmtk_tt99_metadata_seed.js)
--   normal_balance      CHAR(1) NULL — 'D' (Nợ) / 'C' (Có); NULL cho phép với TK 911
--   tt99_source         BIT NOT NULL DEFAULT 0 — 1 nếu tài khoản khớp Thông tư 99/2025
-- Idempotent — kiểm tra tồn tại cột trước khi ADD. Không backfill dữ liệu ở migration
-- này (backfill cần đọc TT99.xlsx — thực hiện ở script Node riêng).
-- ============================================================

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.dmtk') AND name = 'is_posting_account')
BEGIN
  ALTER TABLE dmtk ADD is_posting_account BIT NULL;
END;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.dmtk') AND name = 'normal_balance')
BEGIN
  ALTER TABLE dmtk ADD normal_balance CHAR(1) NULL;
END;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.dmtk') AND name = 'tt99_source')
BEGIN
  ALTER TABLE dmtk ADD tt99_source BIT NOT NULL CONSTRAINT DF_dmtk_tt99_source DEFAULT 0;
END;

PRINT 'Migration 030 UP hoàn tất — 3 cột đã thêm (is_posting_account/normal_balance còn NULL, backfill ở bước seed).';
