-- Migration 004 (UP): Phân hệ Tài sản cố định (IFRS.docx ch.19) + Công cụ dụng cụ (ch.18)
--                     + Accounting Posting Engine tập trung (ch.6, rút gọn Phase A).
-- Chạy trên MinERP_DEV. Rollback: 004_fa_tool_down.sql
-- Nguyên tắc: mọi bút toán phân hệ sinh qua Posting Engine -> ct00, truy ngược được
-- (chỉ tiêu -> tài khoản -> bút toán -> bảng khấu hao/phân bổ -> mã tài sản/CCDC).

-- ============ POSTING ENGINE ============

IF OBJECT_ID('posting_rules', 'U') IS NULL
CREATE TABLE posting_rules (
    id INT IDENTITY(1,1) PRIMARY KEY,
    event_code VARCHAR(40) NOT NULL,               -- FA_DEP_POST, FA_DISPOSAL, TOOL_ALLOC_POST...
    description NVARCHAR(300) NULL,
    dr_prefixes VARCHAR(300) NOT NULL,             -- tiền tố TK Nợ hợp lệ, phân cách dấu phẩy
    cr_prefixes VARCHAR(300) NOT NULL,             -- tiền tố TK Có hợp lệ
    effective_from DATE NOT NULL,
    effective_to DATE NULL,
    status CHAR(1) NOT NULL DEFAULT '1',
    created_at DATETIME DEFAULT GETDATE()
);

IF OBJECT_ID('acc_events', 'U') IS NULL
CREATE TABLE acc_events (
    id INT IDENTITY(1,1) PRIMARY KEY,
    event_code VARCHAR(40) NOT NULL,
    source_module VARCHAR(20) NOT NULL,            -- FA | TOOL
    source_ref VARCHAR(50) NOT NULL,               -- id/kỳ bản ghi nguồn (vd 'DEP:202607')
    stt_rec VARCHAR(11) NOT NULL UNIQUE,           -- khớp ct00.stt_rec
    ma_ct VARCHAR(3) NOT NULL,                     -- KH1 khấu hao, PB1 phân bổ CCDC, TL1 ghi giảm
    ngay_ct DATE NOT NULL,
    ma_dvcs VARCHAR(16) NOT NULL DEFAULT 'CTY',
    dien_giai NVARCHAR(500) NULL,
    total_amount NUMERIC(19,4) NOT NULL DEFAULT 0,
    status CHAR(1) NOT NULL DEFAULT '2',           -- 2 = đã ghi sổ, 0 = đã hoàn tác
    created_by VARCHAR(64) NULL,
    created_at DATETIME DEFAULT GETDATE(),
    reversed_by VARCHAR(64) NULL,
    reversed_at DATETIME NULL
);

-- ============ TÀI SẢN CỐ ĐỊNH (ch.19) ============

IF OBJECT_ID('fa_assets', 'U') IS NULL
CREATE TABLE fa_assets (
    id INT IDENTITY(1,1) PRIMARY KEY,
    asset_code VARCHAR(20) NOT NULL UNIQUE,
    asset_name NVARCHAR(255) NOT NULL,
    nh_ts VARCHAR(16) NULL,                        -- nhóm theo dmnhomts (211/212/213/217)
    ma_dvcs VARCHAR(16) NOT NULL DEFAULT 'CTY',
    dept_code VARCHAR(16) NULL,                    -- bộ phận sử dụng (dmbpcc)
    custodian NVARCHAR(150) NULL,                  -- người quản lý/chịu trách nhiệm
    serial_number NVARCHAR(100) NULL,
    brand NVARCHAR(100) NULL,
    model NVARCHAR(100) NULL,
    acquisition_date DATE NULL,
    in_service_date DATE NULL,
    dep_start_date DATE NOT NULL,                  -- ngày bắt đầu khấu hao (sổ kế toán)
    original_cost NUMERIC(19,4) NOT NULL,
    residual_value NUMERIC(19,4) NOT NULL DEFAULT 0,   -- giá trị thu hồi ước tính
    opening_accum_dep NUMERIC(19,4) NOT NULL DEFAULT 0,-- lũy kế KH tại kỳ chuyển đổi
    opening_period CHAR(6) NULL,                   -- YYYYMM: từ kỳ này hệ thống tự tính tiếp
    useful_life_months INT NOT NULL,
    dep_method VARCHAR(20) NOT NULL DEFAULT 'straight_line',
    tk_ts VARCHAR(16) NOT NULL,                    -- TK nguyên giá (211xx/213x)
    tk_kh VARCHAR(16) NOT NULL,                    -- TK hao mòn (214xx)
    tk_cp VARCHAR(16) NOT NULL,                    -- TK chi phí nhận khấu hao (627x/641x/642x)
    source VARCHAR(10) NOT NULL DEFAULT 'OPENING', -- OPENING = chuyển đổi, PURCHASE = ghi tăng mới
    physical_status VARCHAR(20) NOT NULL DEFAULT 'IN_USE',      -- IN_USE/SUSPENDED/DISPOSED/LOST
    accounting_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',    -- ACTIVE/SUSPENDED/FULLY_DEP/DISPOSED
    adj_note NVARCHAR(500) NULL,                   -- giải trình số dư đầu kỳ bất thường (19.23)
    created_by VARCHAR(64) NULL,
    created_at DATETIME DEFAULT GETDATE(),
    updated_at DATETIME NULL
);

-- Nhiều sổ khấu hao / tài sản (19.10): ACCOUNTING ghi sổ; TAX chỉ để so sánh, không ghi sổ.
IF OBJECT_ID('fa_books', 'U') IS NULL
CREATE TABLE fa_books (
    id INT IDENTITY(1,1) PRIMARY KEY,
    asset_id INT NOT NULL FOREIGN KEY REFERENCES fa_assets(id),
    book_type VARCHAR(20) NOT NULL,                -- ACCOUNTING | TAX | MANAGEMENT
    useful_life_months INT NOT NULL,
    dep_method VARCHAR(20) NOT NULL DEFAULT 'straight_line',
    depreciable_amount NUMERIC(19,4) NOT NULL,
    start_date DATE NOT NULL,
    note NVARCHAR(300) NULL,
    status CHAR(1) NOT NULL DEFAULT '1',
    CONSTRAINT UQ_fa_books UNIQUE (asset_id, book_type)
);

IF OBJECT_ID('fa_dep_schedules', 'U') IS NULL
CREATE TABLE fa_dep_schedules (
    id INT IDENTITY(1,1) PRIMARY KEY,
    asset_id INT NOT NULL FOREIGN KEY REFERENCES fa_assets(id),
    book_type VARCHAR(20) NOT NULL DEFAULT 'ACCOUNTING',
    period CHAR(6) NOT NULL,                       -- YYYYMM
    opening_accum NUMERIC(19,4) NOT NULL,
    scheduled_amount NUMERIC(19,4) NOT NULL,
    adjustment_amount NUMERIC(19,4) NOT NULL DEFAULT 0,
    adjustment_reason NVARCHAR(300) NULL,          -- bắt buộc khi có điều chỉnh (18.8/19.12)
    actual_amount NUMERIC(19,4) NOT NULL,
    closing_accum NUMERIC(19,4) NOT NULL,
    carrying_amount NUMERIC(19,4) NOT NULL,
    tk_cp VARCHAR(16) NOT NULL,
    dept_code VARCHAR(16) NULL,
    ma_dvcs VARCHAR(16) NOT NULL DEFAULT 'CTY',
    status CHAR(1) NOT NULL DEFAULT '0',           -- 0 nháp, 2 đã ghi sổ
    acc_event_id INT NULL FOREIGN KEY REFERENCES acc_events(id),
    created_at DATETIME DEFAULT GETDATE(),
    CONSTRAINT UQ_fa_dep_schedules UNIQUE (asset_id, book_type, period)
);

IF OBJECT_ID('fa_movements', 'U') IS NULL
CREATE TABLE fa_movements (
    id INT IDENTITY(1,1) PRIMARY KEY,
    asset_id INT NOT NULL FOREIGN KEY REFERENCES fa_assets(id),
    mv_type VARCHAR(20) NOT NULL,                  -- TRANSFER/SUSPEND/RESUME/DISPOSAL
    mv_date DATE NOT NULL,
    from_dept VARCHAR(16) NULL,
    to_dept VARCHAR(16) NULL,
    from_dvcs VARCHAR(16) NULL,
    to_dvcs VARCHAR(16) NULL,
    reason NVARCHAR(300) NOT NULL,                 -- 18.10/19.13: không có lý do thì không cho tạo
    extend_schedule BIT NOT NULL DEFAULT 1,        -- tạm dừng: 1 = kéo dài lịch, 0 = giữ ngày kết thúc
    disposal_proceeds NUMERIC(19,4) NULL,
    disposal_cost NUMERIC(19,4) NULL,
    requested_by VARCHAR(64) NULL,
    approved_by VARCHAR(64) NULL,
    approved_at DATETIME NULL,
    acc_event_id INT NULL FOREIGN KEY REFERENCES acc_events(id),
    status CHAR(1) NOT NULL DEFAULT '1',
    created_at DATETIME DEFAULT GETDATE()
);

-- ============ CÔNG CỤ DỤNG CỤ (ch.18) ============

IF OBJECT_ID('tool_items', 'U') IS NULL
CREATE TABLE tool_items (
    id INT IDENTITY(1,1) PRIMARY KEY,
    tool_code VARCHAR(20) NOT NULL UNIQUE,
    tool_name NVARCHAR(255) NOT NULL,
    nh_cc VARCHAR(16) NULL,                        -- nhóm CCDC (dmnhomcc)
    ma_dvcs VARCHAR(16) NOT NULL DEFAULT 'CTY',
    dept_code VARCHAR(16) NULL,
    custodian NVARCHAR(150) NULL,                  -- người nhận cấp phát (18.6)
    quantity NUMERIC(15,4) NOT NULL DEFAULT 1,
    uom NVARCHAR(20) NULL,
    in_service_date DATE NULL,
    alloc_start_period CHAR(6) NOT NULL,           -- YYYYMM bắt đầu phân bổ
    original_cost NUMERIC(19,4) NOT NULL,
    opening_allocated NUMERIC(19,4) NOT NULL DEFAULT 0, -- đã phân bổ trước chuyển đổi (18.11)
    opening_period CHAR(6) NULL,                   -- từ kỳ này hệ thống tự tính tiếp
    alloc_method VARCHAR(20) NOT NULL DEFAULT 'per_month', -- once | per_month
    alloc_periods INT NOT NULL DEFAULT 1,          -- tổng số kỳ phân bổ
    tk_cc VARCHAR(16) NULL,                        -- TK kho CCDC (153x) nếu chưa xuất dùng
    tk_tt VARCHAR(16) NOT NULL,                    -- TK chi phí trả trước (24211/24221...)
    tk_cp VARCHAR(16) NOT NULL,                    -- TK chi phí nhận phân bổ
    physical_status VARCHAR(20) NOT NULL DEFAULT 'IN_USE',   -- IN_STOCK/IN_USE/SUSPENDED/DISPOSED/LOST
    alloc_status VARCHAR(20) NOT NULL DEFAULT 'ALLOCATING',  -- ALLOCATING/SUSPENDED/DONE/DISPOSED
    adj_note NVARCHAR(500) NULL,
    created_by VARCHAR(64) NULL,
    created_at DATETIME DEFAULT GETDATE(),
    updated_at DATETIME NULL
);

IF OBJECT_ID('tool_alloc_schedules', 'U') IS NULL
CREATE TABLE tool_alloc_schedules (
    id INT IDENTITY(1,1) PRIMARY KEY,
    tool_id INT NOT NULL FOREIGN KEY REFERENCES tool_items(id),
    period CHAR(6) NOT NULL,
    opening_allocated NUMERIC(19,4) NOT NULL,
    scheduled_amount NUMERIC(19,4) NOT NULL,
    adjustment_amount NUMERIC(19,4) NOT NULL DEFAULT 0,
    adjustment_reason NVARCHAR(300) NULL,
    actual_amount NUMERIC(19,4) NOT NULL,
    closing_allocated NUMERIC(19,4) NOT NULL,
    remaining_amount NUMERIC(19,4) NOT NULL,
    tk_cp VARCHAR(16) NOT NULL,
    dept_code VARCHAR(16) NULL,
    ma_dvcs VARCHAR(16) NOT NULL DEFAULT 'CTY',
    status CHAR(1) NOT NULL DEFAULT '0',
    acc_event_id INT NULL FOREIGN KEY REFERENCES acc_events(id),
    created_at DATETIME DEFAULT GETDATE(),
    CONSTRAINT UQ_tool_alloc_schedules UNIQUE (tool_id, period)
);

IF OBJECT_ID('tool_movements', 'U') IS NULL
CREATE TABLE tool_movements (
    id INT IDENTITY(1,1) PRIMARY KEY,
    tool_id INT NOT NULL FOREIGN KEY REFERENCES tool_items(id),
    mv_type VARCHAR(20) NOT NULL,                  -- TRANSFER/SUSPEND/RESUME/DISPOSAL/LOST
    mv_date DATE NOT NULL,
    from_dept VARCHAR(16) NULL,
    to_dept VARCHAR(16) NULL,
    to_custodian NVARCHAR(150) NULL,
    reason NVARCHAR(300) NOT NULL,
    extend_schedule BIT NOT NULL DEFAULT 1,
    loss_receivable_tk VARCHAR(16) NULL,           -- báo mất: TK phải thu cá nhân/chờ xử lý (18.12)
    requested_by VARCHAR(64) NULL,
    approved_by VARCHAR(64) NULL,
    approved_at DATETIME NULL,
    acc_event_id INT NULL FOREIGN KEY REFERENCES acc_events(id),
    status CHAR(1) NOT NULL DEFAULT '1',
    created_at DATETIME DEFAULT GETDATE()
);

-- ============ SEED POSTING RULES ============
IF NOT EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'FA_DEP_POST')
INSERT INTO posting_rules (event_code, description, dr_prefixes, cr_prefixes, effective_from) VALUES
('FA_DEP_POST',     N'Trích khấu hao TSCĐ hàng kỳ (Nợ chi phí / Có hao mòn)', '627,641,642,622,811,154', '214', '2026-01-01'),
('FA_DISPOSAL',     N'Ghi giảm TSCĐ khi thanh lý (Nợ 214 + Nợ 811 GTCL / Có 211,213)', '214,811', '211,213,217', '2026-01-01'),
('TOOL_ALLOC_POST', N'Phân bổ CCDC hàng kỳ (Nợ chi phí / Có chi phí trả trước)', '627,641,642,622,154', '242', '2026-01-01'),
('TOOL_ISSUE_ONCE', N'Xuất CCDC phân bổ một lần (Nợ chi phí / Có kho CCDC)', '627,641,642,622,154', '153,242', '2026-01-01'),
('TOOL_LOSS',       N'Báo mất/thiếu CCDC (Nợ phải thu cá nhân, chi phí khác / Có 242,153)', '1388,811,1381', '242,153', '2026-01-01'),
('TOOL_DISPOSAL',   N'Thanh lý CCDC - ghi giảm giá trị còn lại', '811,1388', '242,153', '2026-01-01');

-- ============ PHÂN QUYỀN ============
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'assets.view')
    INSERT INTO permissions (code, name, module) VALUES ('assets.view', N'Xem TSCĐ và Công cụ dụng cụ', 'assets');
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'assets.manage')
    INSERT INTO permissions (code, name, module) VALUES ('assets.manage', N'Quản lý TSCĐ/CCDC và chạy khấu hao, phân bổ', 'assets');

-- admin + chief_accountant: manage; accountant: view
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE p.code IN ('assets.view', 'assets.manage') AND r.code IN ('admin', 'chief_accountant')
  AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE p.code = 'assets.view' AND r.code = 'accountant'
  AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id);
