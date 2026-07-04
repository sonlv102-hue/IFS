-- Migration 001 (DOWN): Gỡ schema hệ thống báo cáo đa khung pháp lý
-- Chỉ xóa các bảng mới tạo, không ảnh hưởng dữ liệu kế toán gốc.
IF OBJECT_ID('report_cashflow_rules', 'U') IS NOT NULL DROP TABLE report_cashflow_rules;
IF OBJECT_ID('report_lines', 'U') IS NOT NULL DROP TABLE report_lines;
IF OBJECT_ID('report_templates', 'U') IS NOT NULL DROP TABLE report_templates;
IF OBJECT_ID('report_frameworks', 'U') IS NOT NULL DROP TABLE report_frameworks;
