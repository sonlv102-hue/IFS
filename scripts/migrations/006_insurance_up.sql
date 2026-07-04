-- Migration 006 (UP): Phân hệ BHXH và Công đoàn (IFRS.docx ch.21 — lõi Phase C).
-- Chạy trên MinERP_DEV. Rollback: 006_insurance_down.sql
-- Mức đóng seed theo mục 21.3 (07/2026) là DỮ LIỆU CẤU HÌNH KHỞI TẠO có ngày hiệu lực,
-- không viết cứng trong code; thay đổi pháp lý -> thêm phiên bản mới.

IF OBJECT_ID('ins_rule_versions', 'U') IS NULL
CREATE TABLE ins_rule_versions (
    id INT IDENTITY(1,1) PRIMARY KEY,
    ins_code VARCHAR(12) NOT NULL,                -- BHXH_HT, BHXH_ODTS, TNLD, BHYT, BHTN, KPCD, DPCD
    ins_name NVARCHAR(150) NOT NULL,
    employee_rate NUMERIC(9,6) NOT NULL DEFAULT 0,   -- tỷ lệ NLĐ (khấu trừ lương)
    employer_rate NUMERIC(9,6) NOT NULL DEFAULT 0,   -- tỷ lệ doanh nghiệp (ghi chi phí)
    applies_to VARCHAR(20) NOT NULL DEFAULT 'ALL',   -- ALL | UNION_MEMBER (đoàn phí chỉ đoàn viên, 21.4)
    floor_amount NUMERIC(19,4) NULL,              -- sàn căn cứ đóng (cấu hình khi có quy định)
    cap_amount NUMERIC(19,4) NULL,                -- trần căn cứ đóng
    cap_employee_amount NUMERIC(19,4) NULL,       -- trần số tiền NLĐ đóng / tháng (đoàn phí)
    tk_payable VARCHAR(16) NOT NULL,              -- TK phải nộp (3383/3384/3386/3382/3388)
    legal_document NVARCHAR(255) NULL,
    effective_from DATE NOT NULL,
    effective_to DATE NULL,
    status CHAR(1) NOT NULL DEFAULT '1'
);

-- Mapping TK chi phí phần doanh nghiệp chịu theo tính chất lao động (theo hệ TK thực tế)
IF OBJECT_ID('ins_expense_map', 'U') IS NULL
CREATE TABLE ins_expense_map (
    id INT IDENTITY(1,1) PRIMARY KEY,
    labor_type VARCHAR(10) NOT NULL,              -- DIRECT/INDIRECT/SALES/ADMIN
    ins_code VARCHAR(12) NOT NULL,
    tk_cp VARCHAR(16) NOT NULL,
    CONSTRAINT UQ_ins_expense_map UNIQUE (labor_type, ins_code)
);

IF OBJECT_ID('ins_runs', 'U') IS NULL
CREATE TABLE ins_runs (
    id INT IDENTITY(1,1) PRIMARY KEY,
    period CHAR(6) NOT NULL,
    ma_dvcs VARCHAR(16) NOT NULL DEFAULT 'CTY',
    status CHAR(1) NOT NULL DEFAULT '0',          -- 0 nháp, 2 đã ghi sổ
    emp_count INT NOT NULL DEFAULT 0,
    skipped_count INT NOT NULL DEFAULT 0,         -- NLĐ không đóng kỳ này (KL >= 14 ngày, 21.10)
    total_employee NUMERIC(19,4) NOT NULL DEFAULT 0,
    total_employer NUMERIC(19,4) NOT NULL DEFAULT 0,
    created_by VARCHAR(64) NULL,
    created_at DATETIME DEFAULT GETDATE(),
    acc_event_employer INT NULL FOREIGN KEY REFERENCES acc_events(id),
    acc_event_employee INT NULL FOREIGN KEY REFERENCES acc_events(id),
    CONSTRAINT UQ_ins_runs UNIQUE (period, ma_dvcs)
);

IF OBJECT_ID('ins_run_lines', 'U') IS NULL
CREATE TABLE ins_run_lines (
    id INT IDENTITY(1,1) PRIMARY KEY,
    run_id INT NOT NULL FOREIGN KEY REFERENCES ins_runs(id),
    emp_id INT NOT NULL FOREIGN KEY REFERENCES hr_employees(id),
    ins_code VARCHAR(12) NOT NULL,
    base_amount NUMERIC(19,4) NOT NULL,           -- căn cứ đóng sau sàn/trần
    employee_rate NUMERIC(9,6) NOT NULL,
    employee_amount NUMERIC(19,4) NOT NULL,
    employer_rate NUMERIC(9,6) NOT NULL,
    employer_amount NUMERIC(19,4) NOT NULL,
    tk_payable VARCHAR(16) NOT NULL,
    tk_cp VARCHAR(16) NULL,                       -- TK chi phí phần DN (NULL nếu chỉ NLĐ đóng)
    note NVARCHAR(200) NULL
);

-- ============ SEED MỨC ĐÓNG THAM CHIẾU 21.3 (hiệu lực 01/01/2026) ============
IF NOT EXISTS (SELECT 1 FROM ins_rule_versions WHERE ins_code = 'BHXH_HT')
INSERT INTO ins_rule_versions (ins_code, ins_name, employee_rate, employer_rate, applies_to, tk_payable, legal_document, effective_from) VALUES
('BHXH_HT',   N'BHXH - Quỹ hưu trí, tử tuất',            0.08,  0.14,  'ALL',          '3383', N'Luật BHXH; tham chiếu IFRS.docx 21.3', '2026-01-01'),
('BHXH_ODTS', N'BHXH - Quỹ ốm đau, thai sản',            0,     0.03,  'ALL',          '3383', N'Luật BHXH; tham chiếu IFRS.docx 21.3', '2026-01-01'),
('TNLD',      N'Bảo hiểm TNLĐ - bệnh nghề nghiệp',       0,     0.005, 'ALL',          '3383', N'NĐ 58/2020; mức 0,5% thông thường',    '2026-01-01'),
('BHYT',      N'Bảo hiểm y tế',                           0.015, 0.03,  'ALL',          '3384', N'Luật BHYT; tổng 4,5%',                  '2026-01-01'),
('BHTN',      N'Bảo hiểm thất nghiệp',                    0.01,  0.01,  'ALL',          '3386', N'Luật Việc làm',                         '2026-01-01'),
('KPCD',      N'Kinh phí công đoàn (DN chịu 2%)',        0,     0.02,  'ALL',          '3382', N'Luật Công đoàn; 2% quỹ lương đóng BHXH', '2026-01-01'),
('DPCD',      N'Đoàn phí công đoàn (đoàn viên 1%)',      0.01,  0,     'UNION_MEMBER', '33888', N'Quy định Tổng LĐLĐ; quản lý riêng KPCĐ', '2026-01-01');

-- ============ SEED MAPPING TK CHI PHÍ PHẦN DN (theo dmtk thực tế) ============
IF NOT EXISTS (SELECT 1 FROM ins_expense_map WHERE labor_type = 'DIRECT' AND ins_code = 'BHXH_HT')
INSERT INTO ins_expense_map (labor_type, ins_code, tk_cp) VALUES
-- Nhân công trực tiếp (nhánh vải 6221x — đổi trong bảng này nếu dùng nhánh đai/khẩu trang)
('DIRECT',   'BHXH_HT',   '62212'), ('DIRECT',   'BHXH_ODTS', '62212'), ('DIRECT',   'TNLD', '62212'),
('DIRECT',   'BHYT',      '62213'), ('DIRECT',   'BHTN',      '62214'), ('DIRECT',   'KPCD', '62215'),
-- Nhân viên phân xưởng
('INDIRECT', 'BHXH_HT',   '627121'), ('INDIRECT', 'BHXH_ODTS', '627121'), ('INDIRECT', 'TNLD', '627121'),
('INDIRECT', 'BHYT',      '627122'), ('INDIRECT', 'BHTN',      '627123'), ('INDIRECT', 'KPCD', '627125'),
-- Nhân viên bán hàng
('SALES',    'BHXH_HT',   '641121'), ('SALES',    'BHXH_ODTS', '641121'), ('SALES',    'TNLD', '641121'),
('SALES',    'BHYT',      '641122'), ('SALES',    'BHTN',      '641123'), ('SALES',    'KPCD', '641125'),
-- Nhân viên quản lý (lưu ý dmtk: 642122=BHXH, 642121=BHYT)
('ADMIN',    'BHXH_HT',   '642122'), ('ADMIN',    'BHXH_ODTS', '642122'), ('ADMIN',    'TNLD', '642122'),
('ADMIN',    'BHYT',      '642121'), ('ADMIN',    'BHTN',      '642123'), ('ADMIN',    'KPCD', '642125');

-- ============ POSTING RULES ============
IF NOT EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'INS_EMPLOYER')
INSERT INTO posting_rules (event_code, description, dr_prefixes, cr_prefixes, effective_from) VALUES
('INS_EMPLOYER', N'Trích BH/KPCĐ phần doanh nghiệp chịu (Nợ chi phí / Có 338x)', '622,627,641,642,154', '338', '2026-01-01'),
('INS_EMPLOYEE', N'Khấu trừ BH/đoàn phí phần NLĐ (Nợ 334 / Có 338x)', '334', '338', '2026-01-01');

-- ============ PHÂN QUYỀN ============
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'insurance.view')
    INSERT INTO permissions (code, name, module) VALUES ('insurance.view', N'Xem bảng tính BHXH và công đoàn', 'insurance');
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'insurance.manage')
    INSERT INTO permissions (code, name, module) VALUES ('insurance.manage', N'Tính, ghi sổ BHXH và công đoàn', 'insurance');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE p.code IN ('insurance.view', 'insurance.manage') AND r.code IN ('admin', 'chief_accountant')
  AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE p.code = 'insurance.view' AND r.code = 'accountant'
  AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id);
