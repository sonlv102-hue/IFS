# 1. Kiến Trúc Hiện Tại của MiniERP

Tài liệu này cập nhật theo thực tế source code hiện có của MiniERP vào ngày 2026-07-04. Mục tiêu là mô tả đúng cấu trúc đang chạy, điểm mạnh và phần cần hoàn thiện tiếp theo.

---

## 1.1. Kiến trúc đang chạy

```mermaid
graph TD
    subgraph Client["Frontend SPA"]
        UI["Browser App<br/>(public/index.html + public/app.js)"]
    end

    subgraph Server["Backend API"]
        Routes["Express routes"]
        Ctrl["Controllers"]
        MW["Auth middleware"]
        Service["Services"]
    end

    subgraph Data["Database"]
        SQL["SQL Server<br/>(MiniERP_DEV)"]
    end

    UI -->|HTTP/JSON| Routes
    Routes --> MW
    MW --> Ctrl
    Ctrl --> Service
    Service --> SQL
```

---

## 1.2. Thành phần chính hiện tại

### Frontend

- SPA chạy trực tiếp trong thư mục `public`.
- Sidebar và nội dung được render động theo trạng thái đăng nhập và quyền người dùng.
- Tất cả request đều gửi kèm JWT trong header `Authorization: Bearer ...`.

### Backend

- Express server khởi chạy từ `server.js`.
- Controllers xử lý request và trả về response chuẩn JSON.
- Middleware xác thực token và kiểm tra permission.
- Service layer hiện có cho nghiệp vụ ghi sổ và báo cáo tài chính.

### Database

- Kết nối tới SQL Server bằng `mssql`.
- Dữ liệu kế toán được đọc từ các bảng gốc như `ph11`, `ct11`, `ct00`, `dmtk`, `dmkh`, `cdtk`, `cdkh`.
- Bảng báo cáo đa khung pháp lý được tạo trên `MiniERP_DEV` qua migration `001_tt99_reporting_up.sql`.
- RBAC được triển khai qua bảng `users`, `roles`, `permissions`, `role_permissions`, `user_roles` và `audit_logs`.

---

## 1.3. Mô hình xử lý nghiệp vụ hiện tại

### 1. Authentication & Authorization

- Đăng nhập gọi API `/api/v1/auth/login`.
- JWT chứa `userId`, `username`, `role`, `roleName`, `permissions`.
- Các API kế toán và báo cáo đều cần token và permission phù hợp.

### 2. Voucher workflow

- Tạo/chỉnh sửa/xóa chứng từ ở trạng thái bản nháp.
- Ghi sổ và hủy ghi sổ được thực hiện bằng transaction.
- Ghi sổ tạo dữ liệu vào bảng `ct00` cho sổ cái.

### 3. Reporting workflow

- Báo cáo được tính từ dữ liệu hạch toán trong `ct00` và số dư đầu kỳ từ `cdtk`.
- Hệ thống hiện có báo cáo phát sinh, sổ chi tiết và báo cáo tài chính TT200/TT99.

---

## 1.4. Điểm mạnh hiện tại

- Hệ thống đã có đường đi end-to-end cho đăng nhập, chứng từ, ghi sổ và báo cáo.
- RBAC hoạt động cho cả frontend và backend.
- Các nghiệp vụ chính đã có transaction ở mức application.
- Engine báo cáo tài chính có thể đọc công thức, chỉ tiêu và quy tắc từ database.
- Quản trị người dùng đầy đủ: tạo, khóa, gán vai trò, đặt lại mật khẩu, audit log.

---

## 1.5. Điểm cần cải thiện tiếp theo

- Tách rõ hơn giữa controller, service, domain rules và repository.
- Hoàn thiện menu theo luồng nghiệp vụ thật: chứng từ phát sinh → hạch toán → đối chiếu → khóa sổ → báo cáo.
- Bổ sung màn hình đối chiếu công nợ, khóa sổ, phân bổ chi phí và kế toán sản xuất.
- Thêm test tự động và chuẩn hóa lỗi cho toàn bộ API.
- Chuẩn bị API mở rộng cho CRM/SCM/MES.
