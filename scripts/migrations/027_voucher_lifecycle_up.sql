-- 027_voucher_lifecycle_up.sql
-- IFS-G1-VOUCHER-LIFECYCLE-T01: thêm 3 trạng thái mới (Chờ duyệt=1, Đã duyệt=3, Đã hủy=4) cho
-- PK1/PT1/PC1/BC1/BN1 (ph11/ph41/ph46/ph51/ph56) — giữ NGUYÊN kiểu cột CHAR(1) và 2 giá trị
-- cũ ('0'=Nháp, '2'=Đã ghi sổ) để không phá logic/báo cáo đang phụ thuộc quy ước này (xác nhận
-- qua khảo sát: chỉ voucherController.js/voucherService.js thực sự đọc/ghi status của 5 bảng
-- này; 18 file khác dùng chung chuỗi '0'/'2' đều thuộc bảng khác — ct00, acc_events, fa_dep_
-- schedules, ins_runs, pr_runs, dmtk.tk_status — không bị ảnh hưởng bởi constraint này).
--
-- Trước khi thêm: 5 bảng này KHÔNG có CHECK constraint nào trên status (thiết kế kế thừa từ
-- trước dự án). Dữ liệu hiện tại: chỉ có '0'/'2'/NULL (226 dòng NULL từ dữ liệu cũ, không vi
-- phạm CHECK IN() vì SQL Server coi NULL thỏa mãn) — đã xác nhận bằng SELECT status, COUNT(*)
-- GROUP BY status trên cả 5 bảng trước khi viết migration này.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ph11_status_lifecycle')
BEGIN
  ALTER TABLE dbo.ph11 WITH CHECK ADD CONSTRAINT CK_ph11_status_lifecycle
    CHECK (status IN ('0','1','2','3','4'));
END

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ph41_status_lifecycle')
BEGIN
  ALTER TABLE dbo.ph41 WITH CHECK ADD CONSTRAINT CK_ph41_status_lifecycle
    CHECK (status IN ('0','1','2','3','4'));
END

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ph46_status_lifecycle')
BEGIN
  ALTER TABLE dbo.ph46 WITH CHECK ADD CONSTRAINT CK_ph46_status_lifecycle
    CHECK (status IN ('0','1','2','3','4'));
END

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ph51_status_lifecycle')
BEGIN
  ALTER TABLE dbo.ph51 WITH CHECK ADD CONSTRAINT CK_ph51_status_lifecycle
    CHECK (status IN ('0','1','2','3','4'));
END

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ph56_status_lifecycle')
BEGIN
  ALTER TABLE dbo.ph56 WITH CHECK ADD CONSTRAINT CK_ph56_status_lifecycle
    CHECK (status IN ('0','1','2','3','4'));
END

-- Cấu hình "bắt buộc duyệt" — tái dùng company_settings (key-value có sẵn, không tạo bảng
-- mới). Mặc định công ty: KHÔNG bắt buộc duyệt (giữ nguyên luồng vận hành hiện tại, đúng
-- quyết định B "default ban đầu: không bắt buộc duyệt"). Override theo từng ma_ct (nếu cần)
-- sẽ là các row `require_approval_PK1`/`require_approval_PT1`/... thêm sau, KHÔNG seed sẵn ở
-- đây — không có row nghĩa là "dùng theo default công ty".
IF NOT EXISTS (SELECT 1 FROM company_settings WHERE setting_key = 'require_approval_default')
BEGIN
  INSERT INTO company_settings (setting_key, setting_value, setting_label, setting_group, display_order)
  VALUES ('require_approval_default', 'false', N'Bắt buộc duyệt trước khi ghi sổ (PK1/PT1/PC1/BC1/BN1)', 'approval', 1);
END
