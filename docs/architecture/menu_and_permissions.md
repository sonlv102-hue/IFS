# 3. Cấu trúc Menu & Ma trận Phân quyền Hệ thống

Tài liệu này đặc tả thiết kế phân hệ giao diện (Menu) và cơ chế phân quyền chi tiết (Role-Based Access Control - RBAC) của hệ thống MiniERP mới.

---

## 3.1. Cấu trúc Menu Hệ thống

Hệ thống được tổ chức thành 7 phân vùng menu chính trên giao diện Web:

| Menu Cấp 1 | Menu Cấp 2 | Mục đích | Bảng sử dụng chính | Quyền tối thiểu | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Trang tổng quan** | Dashboard tài chính | Hiển thị biểu đồ doanh thu, thu chi quỹ, công nợ đến hạn. | `ct00` (đọc qua View) | `dashboard.view` | Hiện thị |
| **2. Danh mục** | Tài khoản kế toán | Khai báo và xem cây tài khoản. | `dmtk` | `accounts.view` | Hiển thị |
| | Khách hàng & Đối tác | Quản lý Khách hàng, NCC, Nhân viên. | `dmkh` | `partners.view` | Hiển thị |
| | Quyển chứng từ | Cấu hình quyển số và số hóa đơn. | `dmqs` | `serials.view` | Hiển thị |
| **3. Nghiệp vụ** | Phiếu kế toán | Lập và ghi sổ phiếu kế toán (`PK1`). | `ph11`, `ct11`, `ct00` | `jv.view` | Hiển thị |
| | Thu chi tiền mặt | Lập phiếu thu (`PT1`), phiếu chi (`PC1`).| `ph41`, `ct41`, `ph46`, `ct46` | `cash.view` | Hiển thị |
| | Thu chi ngân hàng | Lập giấy báo có (`BC1`), báo nợ (`BN1`).| `ph51`, `ct51`, `ph56`, `ct56` | `bank.view` | Hiển thị |
| **4. Tra cứu** | Nhật ký chung | Tra cứu nhật ký ghi sổ giao dịch. | `ctnkc`, `ct00` | `ledger.view` | Hiển thị |
| | Sử dụng hóa đơn | Tra cứu việc cấp số, hủy hóa đơn. | `cthhd` | `invoices.view` | Hiển thị |
| **5. Báo cáo** | Sổ quỹ tiền mặt | Báo cáo chi tiết thu chi tồn quỹ. | `ct00`, `dmtk` (qua view) | `reports.cash` | Hiển thị |
| | Sổ tiền gửi ngân hàng | Báo cáo chi tiết tiền gửi theo tài khoản. | `ct00`, `dmtk` (qua view) | `reports.bank` | Hiển thị |
| | Sổ chi tiết công nợ | Báo cáo công nợ chi tiết theo đối tác. | `ct00`, `dmkh` (qua view) | `reports.ar_ap` | Hiển thị |
| | Cân đối tài khoản | Bảng cân đối phát sinh tài khoản kế toán. | `ct00`, `dmtk` (qua view) | `reports.ledger` | Hiển thị |
| **6. Cấu hình** | Quy tắc hạch toán | Thiết lập định khoản tự động, loại NX. | `dmnx`, `dmbpht` | `config.view` | Quản trị |
| **7. Quản trị hệ thống**| Người dùng & Vai trò | Phân quyền, cấp tài khoản nhân viên. | `userpro` | `admin.view` | Quản trị |
| | Nhật ký hoạt động | Xem lịch sử thao tác hệ thống (Audit log). | `userlogs`, `tblDDLEventLog` | `admin.audit` | Quản trị |

---

## 3.2. Ma trận Phân quyền chi tiết (Permissions Matrix)

Hệ thống phân quyền chi tiết xuống từng hành động của API backend (kiểm tra Token và Permission thay vì chỉ ẩn nút giao diện).

### Danh mục mã quyền hệ thống (Permission Codes):
- `*.view`: Xem danh sách và chi tiết.
- `*.create`: Tạo mới dữ liệu.
- `*.update`: Sửa dữ liệu bản nháp.
- `*.delete`: Xóa dữ liệu bản nháp (soft delete/hủy).
- `*.approve`: Ghi sổ kế toán (Post / Approve).
- `*.cancel`: Hủy ghi sổ kế toán (Unpost / Cancel).
- `*.export`: Xuất file excel/báo cáo.

### Ma trận vai trò và quyền hạn:

| Vai trò | Xem (`view`) | Tạo (`create`) | Sửa (`update`) | Xóa (`delete`) | Duyệt (`approve`) | Hủy (`cancel`) | Xuất (`export`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Quản trị hệ thống (Admin)** | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| **Kế toán trưởng (Chief Accountant)**| ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| **Kế toán tổng hợp (General Accountant)**| ✔ | ✔ | ✔ | ✔ | ❌ | ❌ | ✔ |
| **Kế toán thanh toán (Cashier)** | ✔ | ✔ | ✔ | ✔ | ❌ | ❌ | ✔ |
| **Thủ quỹ (Treasurer)** | ✔ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Ban giám đốc (Director/Auditor)** | ✔ | ❌ | ❌ | ❌ | ❌ | ❌ | ✔ |

---

## 3.3. Quy tắc Xác thực Quyền tại Backend (API Security Rule)

Mọi API thay đổi trạng thái hoặc ghi dữ liệu bắt buộc phải đi qua Middleware xác thực:
```javascript
// Ví dụ kiểm tra quyền trên API sửa đổi chứng từ
router.put('/api/v1/cash-payments/:id', 
  authenticateJWT, 
  requirePermission('cash.update'), 
  cashPaymentController.update
);
```
- **Xác thực JWT:** Lấy thông tin user đăng nhập và danh sách quyền gán trực tiếp hoặc qua vai trò (Roles).
- **requirePermission:** So khớp mã quyền yêu cầu với danh sách quyền của user. Nếu không thỏa mãn, lập tức trả về mã HTTP `403 Forbidden` và ghi nhận một cảnh báo bảo mật vào log hệ thống.
