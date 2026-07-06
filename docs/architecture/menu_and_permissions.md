# 3. Cấu trúc Menu & Ma trận Phân Quyền Hệ Thống

Tài liệu này cập nhật theo thực tế source code hiện có của MiniERP vào ngày 2026-07-04. Nội dung tập trung vào menu đang được render trong giao diện SPA và luồng nghiệp vụ kế toán ưu tiên để phát triển tiếp theo.

Luồng làm việc ưu tiên hiện tại là:

Chứng từ phát sinh → Hạch toán → Đối chiếu → Khóa sổ → Báo cáo

---

## 3.1. Trạng thái hiện tại

### Đã triển khai trong code hiện tại

- Đăng nhập và xác thực bằng JWT.
- Phân quyền theo permission code như `dashboard.view`, `jv.view`, `reports.view`, `admin.view`, `admin.manage`.
- Giao diện SPA có sidebar động, render theo quyền người dùng.
- Module chứng từ: PK1, PT1/PC1, BC1/BN1.
- Module báo cáo: bảng cân đối phát sinh, sổ chi tiết tài khoản, sổ nhật ký chung, TT200 và báo cáo tài chính đa khung.
- Quản trị người dùng: tạo user, khóa/mở tài khoản, gán vai trò, đặt lại mật khẩu.
- Nhật ký hệ thống: `audit_logs`.

### Menu đang chạy thực tế

Menu hiện tại được render từ frontend theo quyền, gồm các nhóm chính:

1. Tổng quan
   - Dashboard kế toán

2. Danh mục từ điển
   - Tài khoản kế toán
   - Khách hàng & đối tác

3. Nhiệm vụ & giao dịch
   - Phiếu kế toán (PK1)
   - Thu chi tiền mặt
   - Thu chi ngân hàng

4. Báo cáo & kiểm toán
   - Bảng cân đối phát sinh
   - Sổ quỹ / sổ chi tiết
   - Sổ nhật ký chung
   - Báo cáo tài chính
   - Nhật ký hệ thống

5. Quản trị hệ thống
   - Quản lý người dùng
   - Quản lý vai trò & quyền

---

## 3.2. Cấu trúc menu theo luồng nghiệp vụ

### A. Chứng từ phát sinh

- Tổng quan kế toán
- Phiếu kế toán (PK1)
- Thu chi tiền mặt (PT1/PC1)
- Thu chi ngân hàng (BC1/BN1)
- Danh mục tài khoản
- Danh mục khách hàng & đối tác

### B. Hạch toán

- Ghi sổ chứng từ
- Hủy ghi sổ
- Nhật ký chung
- Sổ cái / sổ chi tiết tài khoản

### C. Đối chiếu

- Đối chiếu tài khoản ngân hàng / quỹ
- Đối chiếu công nợ
- Đối chiếu chứng từ với sổ cái

### D. Khóa sổ

- Khóa kỳ kế toán
- Mở lại kỳ kế toán
- Cảnh báo kỳ chưa khóa

### E. Báo cáo

- Bảng cân đối phát sinh
- Sổ quỹ / sổ chi tiết
- Sổ nhật ký chung
- Báo cáo tài chính TT200 / TT99
- Báo cáo quản trị và phân tích

---

## 3.3. Ma trận quyền hiện tại

### Vai trò hiện có

- Admin: toàn quyền hệ thống.
- Kế toán trưởng: xem và xử lý chứng từ, báo cáo, hủy ghi sổ.
- Kế toán viên: tạo/sửa/xóa chứng từ, xem báo cáo.
- Thủ quỹ: chỉ xem dữ liệu quỹ, ngân hàng và dashboard.

### Permission đang dùng

- `dashboard.view`
- `accounts.view`
- `partners.view`
- `partners.create`
- `partners.update`
- `jv.view`
- `jv.create`
- `jv.update`
- `jv.delete`
- `jv.approve`
- `jv.cancel`
- `cash.view`
- `cash.create`
- `bank.view`
- `bank.create`
- `reports.view`
- `admin.view`
- `admin.manage`

### Nguyên tắc triển khai tiếp theo

- Menu phải render theo `user.permissions`.
- Các module mới cần thêm permission riêng thay vì dùng chung toàn hệ thống.
- Luồng đối chiếu, khóa sổ và báo cáo nên được nhóm thành menu con riêng trong từng phân hệ.

---

## 3.4. Lộ trình ưu tiên

1. Hoàn thiện menu theo luồng nghiệp vụ thật: chứng từ phát sinh → hạch toán → đối chiếu → khóa sổ → báo cáo.
2. Bổ sung màn hình đối chiếu công nợ, khóa sổ, phân bổ chi phí và kế toán sản xuất.
3. Mở rộng API cho CRM/SCM/MES.
4. Tăng cường kiểm thử và chuẩn hóa response/error cho toàn bộ API.
