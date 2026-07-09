-- ============================================================
-- Migration 028 UP — IFS-G1-ACTION-PERMISSION-T01
-- Bổ sung phân quyền chi tiết theo hành động cho nhóm cash (PT1/PC1) và bank (BC1/BN1),
-- mirror đúng mô hình đã có sẵn của nhóm jv (PK1): view/create/update/delete/approve/cancel.
-- Trước migration này, mọi hành động khác 'view' của cash/bank đều dùng chung
-- cash.create/bank.create — nghĩa là ai tạo được phiếu cũng tự duyệt/tự hủy được, không có
-- phân tách nhiệm vụ (segregation of duties). Idempotent — kiểm tra tồn tại trước khi INSERT.
-- ============================================================

-- 1. Seed 8 permission mới
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'cash.update')
BEGIN
  INSERT INTO permissions (name, code, module) VALUES (N'Sửa phiếu thu chi tiền mặt', 'cash.update', 'cash');
END;
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'cash.delete')
BEGIN
  INSERT INTO permissions (name, code, module) VALUES (N'Xóa phiếu thu chi tiền mặt', 'cash.delete', 'cash');
END;
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'cash.approve')
BEGIN
  INSERT INTO permissions (name, code, module) VALUES (N'Duyệt phiếu thu chi tiền mặt', 'cash.approve', 'cash');
END;
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'cash.cancel')
BEGIN
  INSERT INTO permissions (name, code, module) VALUES (N'Hủy phiếu thu chi tiền mặt', 'cash.cancel', 'cash');
END;
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'bank.update')
BEGIN
  INSERT INTO permissions (name, code, module) VALUES (N'Sửa phiếu thu chi ngân hàng', 'bank.update', 'bank');
END;
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'bank.delete')
BEGIN
  INSERT INTO permissions (name, code, module) VALUES (N'Xóa phiếu thu chi ngân hàng', 'bank.delete', 'bank');
END;
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'bank.approve')
BEGIN
  INSERT INTO permissions (name, code, module) VALUES (N'Duyệt phiếu thu chi ngân hàng', 'bank.approve', 'bank');
END;
IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'bank.cancel')
BEGIN
  INSERT INTO permissions (name, code, module) VALUES (N'Hủy phiếu thu chi ngân hàng', 'bank.cancel', 'bank');
END;

-- 2. Gán mặc định cho role hiện có — bắt buộc làm ngay trong migration (không để trống chờ gán
--    thủ công) vì đây là SIẾT LẠI hành vi đang chạy: nếu không gán ngay, Kế toán trưởng/Kế toán
--    viên sẽ bị khóa quyền update/delete/approve/cancel cash/bank ngay khi code mới deploy.
--    Mirror đúng mô hình jv: Kế toán trưởng + Quản trị hệ thống có đủ; Kế toán viên có
--    update/delete nhưng KHÔNG approve/cancel (không tự duyệt/hủy phiếu của chính mình);
--    Thủ quỹ giữ nguyên chỉ view (không mở rộng ngoài yêu cầu).
DECLARE @roleChief UNIQUEIDENTIFIER = (SELECT id FROM roles WHERE code = 'chief_accountant');
DECLARE @roleAdmin UNIQUEIDENTIFIER = (SELECT id FROM roles WHERE code = 'admin');
DECLARE @roleAccountant UNIQUEIDENTIFIER = (SELECT id FROM roles WHERE code = 'accountant');

IF @roleChief IS NOT NULL
BEGIN
  INSERT INTO role_permissions (role_id, permission_id)
  SELECT @roleChief, p.id FROM permissions p
  WHERE p.code IN ('cash.update','cash.delete','cash.approve','cash.cancel','bank.update','bank.delete','bank.approve','bank.cancel')
    AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = @roleChief AND rp.permission_id = p.id);
END;

IF @roleAdmin IS NOT NULL
BEGIN
  INSERT INTO role_permissions (role_id, permission_id)
  SELECT @roleAdmin, p.id FROM permissions p
  WHERE p.code IN ('cash.update','cash.delete','cash.approve','cash.cancel','bank.update','bank.delete','bank.approve','bank.cancel')
    AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = @roleAdmin AND rp.permission_id = p.id);
END;

IF @roleAccountant IS NOT NULL
BEGIN
  INSERT INTO role_permissions (role_id, permission_id)
  SELECT @roleAccountant, p.id FROM permissions p
  WHERE p.code IN ('cash.update','cash.delete','bank.update','bank.delete')
    AND NOT EXISTS (SELECT 1 FROM role_permissions rp WHERE rp.role_id = @roleAccountant AND rp.permission_id = p.id);
END;

PRINT 'Migration 028 UP hoàn tất.';
