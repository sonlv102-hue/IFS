-- ============================================================
-- Migration 017 UP — RPT-B05-T01: Thuyết minh BCTC (B05/B09-DN)
-- Bảng: report_disclosure_sections (cấu trúc chuẩn + hướng dẫn, seed 1 lần theo khung pháp lý)
--       report_disclosure_entries (nội dung kế toán tự nhập, theo từng kỳ)
-- Dữ liệu seed 9 phần chuẩn chạy riêng ở 017_seed_report_disclosures.js (sau khi bảng đã tạo).
-- Idempotent. Kiểm tra sau: SELECT COUNT(*) FROM report_disclosure_sections;
-- ============================================================

IF OBJECT_ID('dbo.report_disclosure_sections', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.report_disclosure_sections (
    id              INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    framework_code  VARCHAR(20)    NOT NULL,             -- 'TT99'/'TT200' (report_frameworks.framework_code)
    section_code    VARCHAR(10)    NOT NULL,              -- 'I','II','III'... (đúng số La Mã của mẫu B09-DN, có thể có khoảng trống ở giữa theo đúng mẫu gốc)
    section_title   NVARCHAR(300)  NOT NULL,
    guidance_text   NVARCHAR(MAX)  NULL,                  -- hướng dẫn tham khảo trích nguyên văn từ mẫu B09-DN, không phải nội dung chính thức
    display_order   INT            NOT NULL,
    CONSTRAINT UQ_rds UNIQUE (framework_code, section_code)
  );
  PRINT 'Đã tạo bảng report_disclosure_sections.';
END
ELSE
  PRINT 'report_disclosure_sections đã tồn tại — bỏ qua.';

IF OBJECT_ID('dbo.report_disclosure_entries', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.report_disclosure_entries (
    id           INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    section_id   INT            NOT NULL,
    period_year  INT            NOT NULL,
    period_type  VARCHAR(20)    NOT NULL CONSTRAINT DF_rde_ptype DEFAULT ('annual'),
    content      NVARCHAR(MAX)  NULL,                     -- nội dung thuyết minh do kế toán tự nhập cho kỳ này
    updated_by   VARCHAR(64)    NULL,
    updated_at   DATETIME       NULL,
    CONSTRAINT UQ_rde UNIQUE (section_id, period_year, period_type),
    CONSTRAINT FK_rde_section FOREIGN KEY (section_id) REFERENCES dbo.report_disclosure_sections (id)
  );
  CREATE INDEX IX_rde_period ON dbo.report_disclosure_entries (period_year, period_type);
  PRINT 'Đã tạo bảng report_disclosure_entries.';
END
ELSE
  PRINT 'report_disclosure_entries đã tồn tại — bỏ qua.';

IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'reports.manage')
BEGIN
  INSERT INTO permissions (name, code, module)
  VALUES (N'Soạn thuyết minh BCTC và các nội dung báo cáo cần biên soạn', 'reports.manage', 'reports');
  PRINT 'Đã thêm permission reports.manage.';
END;

PRINT 'Migration 017 UP hoàn tất. Chạy tiếp: node scripts/migrations/017_seed_report_disclosures.js';
