-- ============================================================
-- Migration 009 UP — Hợp thức hóa bảng company_settings
-- Bảng đã được tạo thủ công trong MinERP_DEV (đợt làm Excel export
-- 2026-07-05) nhưng thiếu migration. Script này idempotent:
-- chạy trên DB đã có bảng sẽ không làm gì; chạy trên DB mới sẽ
-- tạo bảng + seed 18 khóa cấu hình mặc định.
-- Kiểm tra sau khi chạy: SELECT COUNT(*) FROM company_settings; -- >= 18
-- ============================================================

IF OBJECT_ID('dbo.company_settings', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.company_settings (
    id            INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    setting_key   VARCHAR(50)    NOT NULL,
    setting_value NVARCHAR(500)  NULL,
    setting_label NVARCHAR(200)  NOT NULL,
    setting_group VARCHAR(30)    NULL CONSTRAINT DF_company_settings_group DEFAULT ('general'),
    display_order INT            NULL CONSTRAINT DF_company_settings_order DEFAULT (0),
    updated_at    DATETIME       NULL CONSTRAINT DF_company_settings_updated DEFAULT (GETDATE()),
    updated_by    VARCHAR(50)    NULL,  -- username (users.id là GUID nên tham chiếu bằng username)
    CONSTRAINT UQ_company_settings_key UNIQUE (setting_key)
  );
END;

-- Seed 18 khóa mặc định (chỉ chèn khóa còn thiếu — không đè giá trị đang có)
MERGE dbo.company_settings AS t
USING (VALUES
  ('company_name',      N'Tên doanh nghiệp',              'general',    1),
  ('company_name_en',   N'Tên tiếng Anh',                 'general',    2),
  ('tax_code',          N'Mã số thuế',                    'general',    3),
  ('address',           N'Địa chỉ trụ sở',                'general',    4),
  ('phone',             N'Điện thoại',                    'general',    5),
  ('fax',               N'Fax',                           'general',    6),
  ('email',             N'Email',                         'general',    7),
  ('website',           N'Website',                       'general',    8),
  ('legal_rep',         N'Người đại diện pháp luật',      'officers',  10),
  ('legal_rep_title',   N'Chức vụ người đại diện',        'officers',  11),
  ('chief_accountant',  N'Kế toán trưởng',                'officers',  12),
  ('preparer',          N'Người lập biểu',                'officers',  13),
  ('bank_account',      N'Số tài khoản ngân hàng',        'banking',   20),
  ('bank_name',         N'Tên ngân hàng',                 'banking',   21),
  ('bank_branch',       N'Chi nhánh ngân hàng',           'banking',   22),
  ('fiscal_year_start', N'Ngày bắt đầu năm tài chính',    'accounting',30),
  ('accounting_method', N'Phương pháp kế toán',           'accounting',31),
  ('vat_method',        N'Phương pháp tính thuế GTGT',    'accounting',32)
) AS s (setting_key, setting_label, setting_group, display_order)
ON t.setting_key = s.setting_key
WHEN NOT MATCHED THEN
  INSERT (setting_key, setting_value, setting_label, setting_group, display_order)
  VALUES (s.setting_key, NULL, s.setting_label, s.setting_group, s.display_order);

PRINT 'Migration 009 UP hoàn tất — company_settings sẵn sàng.';
