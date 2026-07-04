-- Migration 005 (UP): Phân hệ Chấm công - Tiền lương (IFRS.docx ch.20 — lõi Phase B).
-- Chạy trên MinERP_DEV. Rollback: 005_payroll_down.sql
-- LƯU Ý: chưa có file chấm công Excel thực tế của doanh nghiệp (ch.20.2) — mã chấm công và
-- công thức lương seed dưới đây là KHUNG CẤU HÌNH KHỞI TẠO, chỉnh trong DB khi có dữ liệu thật.

IF OBJECT_ID('hr_employees', 'U') IS NULL
CREATE TABLE hr_employees (
    id INT IDENTITY(1,1) PRIMARY KEY,
    emp_code VARCHAR(20) NOT NULL UNIQUE,
    full_name NVARCHAR(150) NOT NULL,
    ma_dvcs VARCHAR(16) NOT NULL DEFAULT 'CTY',
    dept_code VARCHAR(16) NULL,
    position NVARCHAR(100) NULL,
    hire_date DATE NULL,
    contract_type VARCHAR(20) NOT NULL DEFAULT 'CHINH_THUC',  -- THU_VIEC | CHINH_THUC
    labor_type VARCHAR(10) NOT NULL DEFAULT 'ADMIN',          -- DIRECT(622)/INDIRECT(627)/SALES(641)/ADMIN(642)
    salary NUMERIC(19,4) NOT NULL DEFAULT 0,                  -- lương thỏa thuận tháng
    insurance_salary NUMERIC(19,4) NOT NULL DEFAULT 0,        -- căn cứ đóng BHXH (21.7)
    allowance NUMERIC(19,4) NOT NULL DEFAULT 0,               -- phụ cấp cố định tháng
    tk_cp VARCHAR(16) NOT NULL,                               -- TK chi phí lương (62211/627111/641111/642111...)
    tk_334 VARCHAR(16) NOT NULL DEFAULT '33411',              -- TK phải trả NLĐ chi tiết
    bank_account NVARCHAR(50) NULL,
    bank_name NVARCHAR(100) NULL,
    tax_code VARCHAR(20) NULL,
    dependents INT NOT NULL DEFAULT 0,
    union_member BIT NOT NULL DEFAULT 0,                      -- đoàn viên công đoàn (21.19)
    insurance_participate BIT NOT NULL DEFAULT 1,             -- thuộc diện tham gia BH bắt buộc
    status CHAR(1) NOT NULL DEFAULT '1',                      -- 1 đang làm, 0 nghỉ việc
    created_by VARCHAR(64) NULL,
    created_at DATETIME DEFAULT GETDATE(),
    updated_at DATETIME NULL
);

IF OBJECT_ID('hr_attendance_codes', 'U') IS NULL
CREATE TABLE hr_attendance_codes (
    id INT IDENTITY(1,1) PRIMARY KEY,
    code VARCHAR(10) NOT NULL UNIQUE,
    name NVARCHAR(150) NOT NULL,
    unit VARCHAR(10) NOT NULL DEFAULT 'day',      -- day | hour
    pay_factor NUMERIC(9,4) NOT NULL DEFAULT 1,   -- hệ số trả lương (X=1, OT150=1.5...)
    counts_workday BIT NOT NULL DEFAULT 1,        -- tính vào ngày công hưởng lương thời gian
    is_overtime BIT NOT NULL DEFAULT 0,
    is_unpaid BIT NOT NULL DEFAULT 0,             -- nghỉ không lương (theo dõi cho BHXH >=14 ngày)
    status CHAR(1) NOT NULL DEFAULT '1'
);

IF OBJECT_ID('hr_attendance', 'U') IS NULL
CREATE TABLE hr_attendance (
    id INT IDENTITY(1,1) PRIMARY KEY,
    period CHAR(6) NOT NULL,                      -- YYYYMM
    emp_id INT NOT NULL FOREIGN KEY REFERENCES hr_employees(id),
    code VARCHAR(10) NOT NULL,
    qty NUMERIC(9,3) NOT NULL,                    -- số ngày hoặc giờ theo unit của mã
    source VARCHAR(10) NOT NULL DEFAULT 'IMPORT', -- IMPORT | MANUAL
    note NVARCHAR(200) NULL,
    created_by VARCHAR(64) NULL,
    created_at DATETIME DEFAULT GETDATE(),
    CONSTRAINT UQ_hr_attendance UNIQUE (period, emp_id, code)
);

IF OBJECT_ID('pr_components', 'U') IS NULL
CREATE TABLE pr_components (
    id INT IDENTITY(1,1) PRIMARY KEY,
    comp_code VARCHAR(20) NOT NULL UNIQUE,
    comp_name NVARCHAR(150) NOT NULL,
    comp_type VARCHAR(12) NOT NULL,               -- EARNING | DEDUCTION
    formula NVARCHAR(500) NOT NULL,               -- biểu thức: biến + - * / ( ) (Payroll Rule 20.13)
    calc_order INT NOT NULL DEFAULT 100,
    tk_credit VARCHAR(16) NULL,                   -- DEDUCTION: TK Có khi khấu trừ (141, 3335, 1388...)
    insurance_base BIT NOT NULL DEFAULT 0,        -- thuộc căn cứ đóng BH (đối chiếu 21.7)
    taxable BIT NOT NULL DEFAULT 1,
    effective_from DATE NOT NULL DEFAULT '2026-01-01',
    effective_to DATE NULL,
    status CHAR(1) NOT NULL DEFAULT '1'
);

IF OBJECT_ID('pr_runs', 'U') IS NULL
CREATE TABLE pr_runs (
    id INT IDENTITY(1,1) PRIMARY KEY,
    period CHAR(6) NOT NULL,
    ma_dvcs VARCHAR(16) NOT NULL DEFAULT 'CTY',
    std_workdays NUMERIC(5,2) NOT NULL DEFAULT 26,   -- ngày công tiêu chuẩn kỳ (20.8)
    status CHAR(1) NOT NULL DEFAULT '0',             -- 0 nháp, 1 đã duyệt, 2 đã ghi sổ
    emp_count INT NOT NULL DEFAULT 0,
    total_earning NUMERIC(19,4) NOT NULL DEFAULT 0,
    total_deduction NUMERIC(19,4) NOT NULL DEFAULT 0,
    total_net NUMERIC(19,4) NOT NULL DEFAULT 0,
    created_by VARCHAR(64) NULL,
    created_at DATETIME DEFAULT GETDATE(),
    approved_by VARCHAR(64) NULL,
    approved_at DATETIME NULL,
    acc_event_salary INT NULL FOREIGN KEY REFERENCES acc_events(id),
    acc_event_deduct INT NULL FOREIGN KEY REFERENCES acc_events(id),
    CONSTRAINT UQ_pr_runs UNIQUE (period, ma_dvcs)
);

IF OBJECT_ID('pr_run_lines', 'U') IS NULL
CREATE TABLE pr_run_lines (
    id INT IDENTITY(1,1) PRIMARY KEY,
    run_id INT NOT NULL FOREIGN KEY REFERENCES pr_runs(id),
    emp_id INT NOT NULL FOREIGN KEY REFERENCES hr_employees(id),
    comp_code VARCHAR(20) NOT NULL,
    comp_type VARCHAR(12) NOT NULL,
    amount NUMERIC(19,4) NOT NULL,
    adjustment NUMERIC(19,4) NOT NULL DEFAULT 0,
    adjustment_reason NVARCHAR(300) NULL,            -- điều chỉnh tay bắt buộc lý do (20.17)
    trace NVARCHAR(500) NULL,                        -- công thức + giá trị biến (20.18)
    tk_cp VARCHAR(16) NULL,
    tk_credit VARCHAR(16) NULL
);

-- ============ SEED MÃ CHẤM CÔNG KHỞI TẠO (chỉnh khi có file công thực tế) ============
IF NOT EXISTS (SELECT 1 FROM hr_attendance_codes WHERE code = 'X')
INSERT INTO hr_attendance_codes (code, name, unit, pay_factor, counts_workday, is_overtime, is_unpaid) VALUES
('X',     N'Công làm việc thực tế',            'day',  1,   1, 0, 0),
('P',     N'Nghỉ phép năm có lương',           'day',  1,   1, 0, 0),
('L',     N'Nghỉ lễ, tết hưởng lương',         'day',  1,   1, 0, 0),
('CT',    N'Công tác',                          'day',  1,   1, 0, 0),
('KL',    N'Nghỉ không hưởng lương',           'day',  0,   0, 0, 1),
('OM',    N'Nghỉ ốm (BHXH chi trả)',           'day',  0,   0, 0, 0),
('TS',    N'Nghỉ thai sản (BHXH chi trả)',     'day',  0,   0, 0, 0),
('OT150', N'Tăng ca ngày thường (giờ)',        'hour', 1.5, 0, 1, 0),
('OT200', N'Tăng ca ngày nghỉ (giờ)',          'hour', 2,   0, 1, 0),
('OT300', N'Tăng ca ngày lễ (giờ)',            'hour', 3,   0, 1, 0);

-- ============ SEED KHOẢN LƯƠNG KHỞI TẠO ============
-- Biến khả dụng trong công thức: LUONG, PHU_CAP, LUONG_BH, NGAY_CONG, NGAY_CONG_CHUAN,
-- GIO_OT150, GIO_OT200, GIO_OT300, TAM_UNG (nhập điều chỉnh), NGAY_KL
IF NOT EXISTS (SELECT 1 FROM pr_components WHERE comp_code = 'LUONG_TG')
INSERT INTO pr_components (comp_code, comp_name, comp_type, formula, calc_order, tk_credit, insurance_base) VALUES
('LUONG_TG', N'Lương thời gian theo ngày công',   'EARNING',   'LUONG / NGAY_CONG_CHUAN * NGAY_CONG',                    10, NULL, 1),
('PC_CD',    N'Phụ cấp cố định theo ngày công',   'EARNING',   'PHU_CAP / NGAY_CONG_CHUAN * NGAY_CONG',                  20, NULL, 0),
('OT150',    N'Tăng ca 150% ngày thường',          'EARNING',   'LUONG / NGAY_CONG_CHUAN / 8 * GIO_OT150 * 1.5',          30, NULL, 0),
('OT200',    N'Tăng ca 200% ngày nghỉ',            'EARNING',   'LUONG / NGAY_CONG_CHUAN / 8 * GIO_OT200 * 2',            31, NULL, 0),
('OT300',    N'Tăng ca 300% ngày lễ',              'EARNING',   'LUONG / NGAY_CONG_CHUAN / 8 * GIO_OT300 * 3',            32, NULL, 0),
('TAM_UNG',  N'Khấu trừ tạm ứng',                  'DEDUCTION', 'TAM_UNG',                                                 90, '141', 0);

-- ============ POSTING RULES CHO LƯƠNG ============
IF NOT EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'PR_SALARY')
INSERT INTO posting_rules (event_code, description, dr_prefixes, cr_prefixes, effective_from) VALUES
('PR_SALARY', N'Ghi nhận lương phải trả (Nợ chi phí theo bộ phận / Có 334)', '622,627,641,642,154', '334', '2026-01-01'),
('PR_DEDUCT', N'Khấu trừ vào lương (Nợ 334 / Có tạm ứng, thuế, phải thu khác)', '334', '141,138,333,338', '2026-01-01');

-- ============ PHÂN QUYỀN ============
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'payroll.view')
    INSERT INTO permissions (code, name, module) VALUES ('payroll.view', N'Xem nhân sự, bảng công, bảng lương', 'payroll');
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'payroll.manage')
    INSERT INTO permissions (code, name, module) VALUES ('payroll.manage', N'Quản lý chấm công, tính và ghi sổ lương', 'payroll');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE p.code IN ('payroll.view', 'payroll.manage') AND r.code IN ('admin', 'chief_accountant')
  AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE p.code = 'payroll.view' AND r.code = 'accountant'
  AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id);
