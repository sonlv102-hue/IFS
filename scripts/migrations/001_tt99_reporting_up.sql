-- Migration 001 (UP): Schema hệ thống báo cáo tài chính đa khung pháp lý (TT99/2025)
-- Chạy trên MinERP_DEV. Rollback: 001_tt99_reporting_down.sql
-- Thiết kế theo IFRS.docx mục 17.4 (rút gọn cho Phase 1).

IF OBJECT_ID('report_frameworks', 'U') IS NULL
CREATE TABLE report_frameworks (
    id INT IDENTITY(1,1) PRIMARY KEY,
    framework_code VARCHAR(20) NOT NULL UNIQUE,   -- TT200, TT99
    framework_name NVARCHAR(255) NOT NULL,
    legal_document NVARCHAR(255) NULL,
    effective_from DATE NOT NULL,
    effective_to DATE NULL,                        -- NULL = còn hiệu lực
    status VARCHAR(10) NOT NULL DEFAULT 'active',
    created_at DATETIME DEFAULT GETDATE()
);

IF OBJECT_ID('report_templates', 'U') IS NULL
CREATE TABLE report_templates (
    id INT IDENTITY(1,1) PRIMARY KEY,
    framework_id INT NOT NULL FOREIGN KEY REFERENCES report_frameworks(id),
    template_code VARCHAR(30) NOT NULL,            -- B01_DN, B02_DN, B03_DN_DIRECT
    template_name NVARCHAR(255) NOT NULL,
    report_kind VARCHAR(20) NOT NULL,              -- balance_sheet | income_statement | cash_flow
    period_type VARCHAR(20) NOT NULL DEFAULT 'annual',
    status VARCHAR(10) NOT NULL DEFAULT 'active',
    created_at DATETIME DEFAULT GETDATE(),
    CONSTRAINT UQ_report_templates UNIQUE (framework_id, template_code)
);

IF OBJECT_ID('report_lines', 'U') IS NULL
CREATE TABLE report_lines (
    id INT IDENTITY(1,1) PRIMARY KEY,
    template_id INT NOT NULL FOREIGN KEY REFERENCES report_templates(id),
    line_code VARCHAR(10) NOT NULL,                -- Mã số chỉ tiêu (100, 111, 411a...)
    line_name NVARCHAR(500) NOT NULL,
    display_order INT NOT NULL,
    is_bold BIT NOT NULL DEFAULT 0,
    is_detail BIT NOT NULL DEFAULT 0,              -- dòng chi tiết (411a...) không cộng vào tổng
    note_reference VARCHAR(20) NULL,               -- cột Thuyết minh
    calc_type VARCHAR(20) NOT NULL,                -- formula | balance | pl_activity | cashflow | none
    formula NVARCHAR(500) NULL,                    -- vd: 110+120+130
    side VARCHAR(10) NULL,                         -- debit | credit (chiều số dư/phát sinh)
    tk_prefixes VARCHAR(500) NULL,                 -- danh sách tiền tố TK, phân cách dấu phẩy
    per_partner BIT NOT NULL DEFAULT 0,            -- công nợ: tách theo từng đối tác, không bù trừ
    clamp_positive BIT NOT NULL DEFAULT 0,         -- chỉ lấy phần dư đúng bên (không âm)
    is_provisional BIT NOT NULL DEFAULT 0,         -- mapping tạm - chờ kế toán trưởng xác nhận
    provisional_note NVARCHAR(500) NULL,
    CONSTRAINT UQ_report_lines UNIQUE (template_id, line_code)
);

IF OBJECT_ID('report_cashflow_rules', 'U') IS NULL
CREATE TABLE report_cashflow_rules (
    id INT IDENTITY(1,1) PRIMARY KEY,
    template_id INT NOT NULL FOREIGN KEY REFERENCES report_templates(id),
    line_code VARCHAR(10) NOT NULL,                -- chỉ tiêu LCTT nhận dòng tiền
    direction VARCHAR(10) NOT NULL,                -- inflow (Nợ TK tiền) | outflow (Có TK tiền)
    counterpart_prefixes VARCHAR(500) NOT NULL,    -- tiền tố TK đối ứng, phân cách dấu phẩy
    priority INT NOT NULL DEFAULT 100              -- số nhỏ ưu tiên trước; dòng khớp rule đầu tiên
);
