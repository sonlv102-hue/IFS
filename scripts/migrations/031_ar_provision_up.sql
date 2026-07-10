-- ============================================================
-- Migration 031 UP — Công nợ AR/AP: Dự phòng phải thu khó đòi
-- Chỉ seed dữ liệu cấu hình (posting_rules/company_settings/permissions), KHÔNG ALTER
-- TABLE nào. Idempotent — kiểm tra tồn tại trước khi INSERT.
--
-- 1. posting_rules: event AR_PROVISION — Nợ 6426 (Chi phí dự phòng) / Có 2293 (Dự phòng
--    phải thu khó đòi) khi trích thêm; đảo Nợ/Có khi hoàn nhập (cùng mẫu FX_REVALUE — cả
--    2 TK đều nằm trong cả dr_prefixes lẫn cr_prefixes vì chiều bút toán phụ thuộc dấu
--    chênh lệch, không cố định 1 chiều).
-- 2. company_settings: key 'ar_provision_brackets' — bậc tỷ lệ trích lập theo TT48/2019
--    (6th-1năm:30% / 1-2năm:50% / 2-3năm:70% / ≥3năm:100%), lưu dạng JSON — không hardcode
--    trong JS, người phụ trách xác nhận dùng đúng TT48/2019 (2026-07-10).
-- 3. permission ar_provision.manage — chỉ Kế toán trưởng + Quản trị hệ thống (hành động
--    ghi sổ điều chỉnh dự phòng, tương tự mức quyền các hành động "đóng sổ/điều chỉnh"
--    khác trong hệ thống).
-- ============================================================

IF NOT EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'AR_PROVISION')
BEGIN
  INSERT INTO posting_rules (event_code, description, dr_prefixes, cr_prefixes, effective_from, status)
  VALUES ('AR_PROVISION', N'Điều chỉnh dự phòng phải thu khó đòi (trích thêm/hoàn nhập)',
          '6426,2293', '6426,2293', '2020-01-01', '1');
END;

IF NOT EXISTS (SELECT 1 FROM company_settings WHERE setting_key = 'ar_provision_brackets')
BEGIN
  INSERT INTO company_settings (setting_key, setting_value, setting_label, setting_group, display_order)
  VALUES (
    'ar_provision_brackets',
    N'[{"key":"under_6m","minDays":0,"maxDays":179,"rate":0},{"key":"6m_1y","minDays":180,"maxDays":364,"rate":0.30},{"key":"1y_2y","minDays":365,"maxDays":729,"rate":0.50},{"key":"2y_3y","minDays":730,"maxDays":1094,"rate":0.70},{"key":"over_3y","minDays":1095,"maxDays":null,"rate":1.00}]',
    N'Bậc tỷ lệ trích lập dự phòng phải thu khó đòi (TT48/2019/TT-BTC)',
    'accounting',
    50
  );
END;

IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'ar_provision.manage')
BEGIN
  INSERT INTO permissions (name, code, module) VALUES (N'Ghi sổ điều chỉnh dự phòng phải thu khó đòi', 'ar_provision.manage', 'ar_provision');
END;

DECLARE @roleChief UNIQUEIDENTIFIER = (SELECT id FROM roles WHERE code = 'chief_accountant');
DECLARE @roleAdmin UNIQUEIDENTIFIER = (SELECT id FROM roles WHERE code = 'admin');

IF @roleChief IS NOT NULL
BEGIN
  INSERT INTO role_permissions (role_id, permission_id)
  SELECT @roleChief, p.id FROM permissions p
  WHERE p.code = 'ar_provision.manage'
    AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = @roleChief AND rp.permission_id = p.id);
END;

IF @roleAdmin IS NOT NULL
BEGIN
  INSERT INTO role_permissions (role_id, permission_id)
  SELECT @roleAdmin, p.id FROM permissions p
  WHERE p.code = 'ar_provision.manage'
    AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = @roleAdmin AND rp.permission_id = p.id);
END;

PRINT 'Migration 031 UP hoàn tất.';
