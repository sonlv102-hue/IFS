-- ============================================================
-- Migration 031 DOWN — Gỡ cấu hình Dự phòng phải thu khó đòi
-- CẢNH BÁO: nếu đã có bút toán AR_PROVISION được ghi sổ (acc_events), xóa posting_rule
-- KHÔNG xóa các acc_events/ct00 đã ghi — chỉ chặn ghi sổ MỚI. Muốn hủy bút toán đã ghi,
-- phải unpost qua API trước khi chạy DOWN này.
-- ============================================================

DECLARE @roleChief UNIQUEIDENTIFIER = (SELECT id FROM roles WHERE code = 'chief_accountant');
DECLARE @roleAdmin UNIQUEIDENTIFIER = (SELECT id FROM roles WHERE code = 'admin');
DECLARE @permId INT = (SELECT id FROM permissions WHERE code = 'ar_provision.manage');

IF @permId IS NOT NULL
BEGIN
  DELETE FROM role_permissions WHERE permission_id = @permId;
  DELETE FROM permissions WHERE id = @permId;
END;

IF EXISTS (SELECT 1 FROM company_settings WHERE setting_key = 'ar_provision_brackets')
BEGIN
  DELETE FROM company_settings WHERE setting_key = 'ar_provision_brackets';
END;

IF EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'AR_PROVISION')
BEGIN
  DELETE FROM posting_rules WHERE event_code = 'AR_PROVISION';
END;

PRINT 'Migration 031 DOWN hoàn tất.';
