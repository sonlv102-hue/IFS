-- 027_voucher_lifecycle_down.sql
-- Rollback IFS-G1-VOUCHER-LIFECYCLE-T01. CHẶN rollback nếu còn dòng đang ở trạng thái mới
-- ('1' Chờ duyệt, '3' Đã duyệt, '4' Đã hủy) — hạ CHECK constraint về lại chỉ ('0','2') trong
-- khi vẫn còn dữ liệu dùng giá trị mới sẽ để lại dữ liệu "bất hợp lệ so với constraint cũ"
-- một cách âm thầm (constraint không hồi tố, nhưng gây hiểu nhầm/mất thông tin nghiệp vụ nếu
-- code ứng dụng bị rollback theo mà dữ liệu thì không). Cùng nguyên tắc phòng ngừa mất dữ liệu
-- đã áp dụng ở migration 026 (chặn rollback nếu còn so_ct dài hơn 16 ký tự).
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF EXISTS (
  SELECT 1 FROM (
    SELECT status FROM dbo.ph11 WHERE status IN ('1','3','4')
    UNION ALL SELECT status FROM dbo.ph41 WHERE status IN ('1','3','4')
    UNION ALL SELECT status FROM dbo.ph46 WHERE status IN ('1','3','4')
    UNION ALL SELECT status FROM dbo.ph51 WHERE status IN ('1','3','4')
    UNION ALL SELECT status FROM dbo.ph56 WHERE status IN ('1','3','4')
  ) x
)
BEGIN
  RAISERROR ('Rollback bị chặn: còn chứng từ ở trạng thái Chờ duyệt/Đã duyệt/Đã hủy (status 1/3/4). Phải chuyển hết về Nháp (0) hoặc Đã ghi sổ (2) trước khi hạ constraint.', 16, 1);
  RETURN;
END

IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ph11_status_lifecycle')
  ALTER TABLE dbo.ph11 DROP CONSTRAINT CK_ph11_status_lifecycle;
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ph41_status_lifecycle')
  ALTER TABLE dbo.ph41 DROP CONSTRAINT CK_ph41_status_lifecycle;
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ph46_status_lifecycle')
  ALTER TABLE dbo.ph46 DROP CONSTRAINT CK_ph46_status_lifecycle;
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ph51_status_lifecycle')
  ALTER TABLE dbo.ph51 DROP CONSTRAINT CK_ph51_status_lifecycle;
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ph56_status_lifecycle')
  ALTER TABLE dbo.ph56 DROP CONSTRAINT CK_ph56_status_lifecycle;

DELETE FROM company_settings WHERE setting_key = 'require_approval_default';
