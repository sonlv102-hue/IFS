-- ============================================================
-- Migration 028 DOWN — Gỡ IFS-G1-ACTION-PERMISSION-T01
-- Xóa role_permissions rồi permissions của 8 mã mới. Không đụng jv.*/cash.view/cash.create/
-- bank.view/bank.create/bank.edit/bank.manage (đã tồn tại từ trước migration này).
-- ============================================================

DELETE FROM role_permissions
WHERE permission_id IN (
  SELECT id FROM permissions
  WHERE code IN ('cash.update','cash.delete','cash.approve','cash.cancel','bank.update','bank.delete','bank.approve','bank.cancel')
);

DELETE FROM permissions
WHERE code IN ('cash.update','cash.delete','cash.approve','cash.cancel','bank.update','bank.delete','bank.approve','bank.cancel');

PRINT 'Migration 028 DOWN hoàn tất.';
