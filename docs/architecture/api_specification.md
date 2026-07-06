# 5. Đặc Tả API Hiện Tại của MiniERP

Tài liệu này mô tả các API đã được triển khai trong hệ thống hiện tại, không chỉ các API dự kiến. Nội dung cập nhật theo code backend và frontend đang chạy vào ngày 2026-07-04.

---

## 5.1. Mô hình phản hồi chuẩn

Tất cả API đều trả về JSON theo cấu trúc:

```json
{
  "success": true,
  "data": { "...": "..." },
  "message": "Thực hiện thành công"
}
```

Khi lỗi:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Chi tiết lỗi"
  }
}
```

---

## 5.2. Nhóm API xác thực

### 1. Đăng nhập

- URL: `/api/v1/auth/login`
- Method: `POST`
- Body: `{ "username", "password" }`
- Response: JWT token và thông tin user gồm role, permissions.

### 2. Health check

- URL: `/api/v1/health`
- Method: `GET`
- Public: có thể gọi không cần token.

---

## 5.3. Nhóm API dashboard và danh mục

### 3. Dashboard metrics

- URL: `/api/v1/dashboard/metrics`
- Method: `GET`
- Permission: `dashboard.view`

### 4. Danh mục tài khoản

- URL: `/api/v1/accounts`
- Method: `GET`
- Permission: `accounts.view`

### 5. Danh mục đối tác

- URL: `/api/v1/partners`
- Method: `GET`
- Permission: `partners.view`

### 6. Tạo đối tác mới

- URL: `/api/v1/partners`
- Method: `POST`
- Permission: `partners.create`

---

## 5.4. Nhóm API chứng từ

### 7. Danh sách chứng từ theo loại

- URL: `/api/v1/vouchers/:type`
- Method: `GET`
- Permission: `jv.view`, `cash.view`, `bank.view` tùy loại chứng từ.
- Ví dụ: `PK1`, `PT1`, `PC1`, `BC1`, `BN1`.

### 8. Chi tiết chứng từ

- URL: `/api/v1/vouchers/:type/:id`
- Method: `GET`

### 9. Tạo chứng từ mới

- URL: `/api/v1/vouchers/:type`
- Method: `POST`
- Permission: `jv.create` hoặc `cash.create`/`bank.create`.

### 10. Cập nhật chứng từ

- URL: `/api/v1/vouchers/:type/:id`
- Method: `PUT`

### 11. Xóa chứng từ

- URL: `/api/v1/vouchers/:type/:id`
- Method: `DELETE`
- Permission: `jv.delete`.

### 12. Ghi sổ chứng từ

- URL: `/api/v1/vouchers/:type/:id/post`
- Method: `POST`
- Permission: `jv.approve` hoặc mức tương đương theo phân hệ.

### 13. Hủy ghi sổ chứng từ

- URL: `/api/v1/vouchers/:type/:id/unpost`
- Method: `POST`
- Permission: `jv.cancel`.

---

## 5.5. Nhóm API báo cáo

### 14. Bảng cân đối phát sinh

- URL: `/api/v1/reports/trial-balance`
- Method: `GET`
- Permission: `reports.view`

### 15. Sổ chi tiết tài khoản

- URL: `/api/v1/reports/account-ledger`
- Method: `GET`
- Permission: `reports.view`

### 16. Sổ nhật ký chung

- URL: `/api/v1/reports/general-journal`
- Method: `GET`
- Permission: `reports.view`

### 17. Báo cáo tài chính TT200

- URL: `/api/v1/reports/tt200/balance-sheet`
- Method: `GET`
- Permission: `reports.view`

### 18. Báo cáo kết quả kinh doanh TT200

- URL: `/api/v1/reports/tt200/income-statement`
- Method: `GET`
- Permission: `reports.view`

### 19. Báo cáo tài chính đa khung pháp lý

- URL: `/api/v1/reports/fs`
- Method: `GET`
- Permission: `reports.view`

---

## 5.6. Nhóm API quản trị

### 20. Nhật ký hệ thống

- URL: `/api/v1/reports/audit-logs`
- Method: `GET`
- Permission: `admin.view`

### 21. Danh sách người dùng

- URL: `/api/v1/users`
- Method: `GET`
- Permission: `admin.manage`

### 22. Danh sách vai trò

- URL: `/api/v1/roles`
- Method: `GET`
- Permission: `admin.manage`

### 23. Tạo người dùng mới

- URL: `/api/v1/users`
- Method: `POST`
- Permission: `admin.manage`

### 24. Khóa / Mở tài khoản người dùng

- URL: `/api/v1/users/:id/status`
- Method: `PUT`
- Permission: `admin.manage`

### 25. Gán vai trò người dùng

- URL: `/api/v1/users/:id/roles`
- Method: `PUT`
- Permission: `admin.manage`

### 26. Đặt lại mật khẩu

- URL: `/api/v1/users/:id/reset-password`
- Method: `POST`
- Permission: `admin.manage`

---

## 5.7. Nhóm API tiện ích

### 27. Danh sách quyển số (Serials)

- URL: `/api/v1/serials`
- Method: `GET`
- Permission: authenticated user

### 28. Danh sách đơn vị cơ sở (Branches)

- URL: `/api/v1/branches`
- Method: `GET`
- Permission: authenticated user

---

## 5.8. Lộ trình API tiếp theo

Các API sắp mở rộng trong giai đoạn tiếp theo:

- Báo cáo giữa niên độ TT99.
- BCLCTT gián tiếp.
- In 33 mẫu chứng từ TT99.
- Đối chiếu công nợ.
- Khóa sổ kỳ kế toán.
- Phân bổ chi phí và giá vốn.
- Tích hợp với CRM/SCM/MES.
- Import dữ liệu từ Excel và hệ thống bên ngoài.
