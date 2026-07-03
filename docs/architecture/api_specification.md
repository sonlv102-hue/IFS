# 5. Danh sách Đặc tả API dự kiến (API Specification)

Tài liệu này đặc tả danh sách các API RESTful cốt lõi dành cho hệ thống MiniERP mới, bao gồm các phương thức truy cập, quyền hạn yêu cầu, các bảng dữ liệu tác động và cấu trúc dữ liệu giao tiếp.

---

## 5.1. Mô hình Phản hồi chuẩn (Standard API Response Wrapper)

Mọi phản hồi từ backend API đều tuân thủ cấu trúc JSON thống nhất sau:

### Phản hồi thành công:
```json
{
  "success": true,
  "data": { ... },
  "message": "Thực hiện thành công"
}
```

### Phản hồi lỗi:
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Chi tiết thông báo lỗi cho người dùng",
    "details": [
      "Trường 'tk_i' không được để trống.",
      "Tài khoản '1111' đã ngừng hoạt động."
    ]
  }
}
```

---

## 5.2. Danh sách API nghiệp vụ chính

### 1. Nhóm API Quản lý Phiếu Kế toán (`PK1`)

#### 1.1. Lấy danh sách Phiếu Kế toán
- **URL:** `/api/v1/journal-vouchers`
- **Method:** `GET`
- **Quyền yêu cầu:** `jv.view`
- **Tham số đầu vào (Query Params):**
  - `page` (int, mặc định 1)
  - `limit` (int, mặc định 20)
  - `start_date` (string, ISO-8601 date)
  - `end_date` (string, ISO-8601 date)
  - `status` (string, '0' = Draft, '2' = Posted)
  - `search` (string, lọc theo so_ct hoặc dien_giai)
- **Bảng đọc (Read):** `v_PH11` (view đầu phiếu kết hợp thông tin phụ), `v_CT11`
- **Response Data:** Mảng các đối tượng phiếu kế toán đã phân trang.

#### 1.2. Tạo mới Phiếu Kế toán (Draft)
- **URL:** `/api/v1/journal-vouchers`
- **Method:** `POST`
- **Quyền yêu cầu:** `jv.create`
- **Validation Rules:**
  - `ngay_ct`: Bắt buộc, định dạng ngày tháng hợp lệ.
  - `details`: Mảng tối thiểu 1 dòng hạch toán.
  - Mỗi dòng trong `details` phải có: `tk_i` (tài khoản tồn tại trong `dmtk`), `ps_no` hoặc `ps_co` > 0.
  - Tổng số tiền phát sinh Nợ phải bằng tổng phát sinh Có trên toàn phiếu.
- **Bảng ghi (Write):** `ph11` (Header), `ct11` (Detail)
- **Transaction:** Bắt buộc (ROLLBACK nếu ghi lỗi bất kỳ dòng nào).

#### 1.3. Cập nhật Phiếu Kế toán
- **URL:** `/api/v1/journal-vouchers/{id}`
- **Method:** `PUT`
- **Quyền yêu cầu:** `jv.update`
- **Validation Rules:**
  - Chứng từ phải ở trạng thái Bản nháp (`status = '0'`).
  - Dữ liệu đầu vào tương tự như API tạo mới.
- **Bảng ghi (Write):** Xóa dữ liệu cũ trong `ct11` theo `stt_rec`, ghi lại danh sách `details` mới, cập nhật `ph11`.
- **Transaction:** Bắt buộc.

#### 1.4. Xóa Phiếu Kế toán (Soft Delete)
- **URL:** `/api/v1/journal-vouchers/{id}`
- **Method:** `DELETE`
- **Quyền yêu cầu:** `jv.delete`
- **Validation Rules:** Chứng từ phải ở trạng thái Bản nháp (`status = '0'`).
- **Bảng ghi (Write):** Di chuyển dữ liệu sang bảng sao lưu `x_ph11`/`x_ct11` và xóa khỏi `ph11`/`ct11`.
- **Transaction:** Bắt buộc.

#### 1.5. Ghi sổ Phiếu Kế toán (Post / Approve)
- **URL:** `/api/v1/journal-vouchers/{id}/approve`
- **Method:** `POST`
- **Quyền yêu cầu:** `jv.approve`
- **Logic xử lý Backend:**
  1. Kiểm tra trạng thái hiện tại phải là Bản nháp (`status = '0'`).
  2. Đổi trạng thái trong `ph11.status = '2'`.
  3. Triệu gọi Stored Procedure `GLCTPK1-Post` để hạch toán ghi sổ kép vào Sổ cái `ct00`.
  4. Đăng ký sử dụng số hóa đơn chứng từ vào `cthhd`.
  5. Đánh chỉ mục nhật ký chung vào `ctnkc`.
- **Bảng ghi (Write):** `ph11`, `ct00`, `cthhd`, `ctnkc`
- **Transaction:** Bắt buộc (Bao gồm cả việc gọi SP hạch toán).

#### 1.6. Hủy ghi sổ Phiếu Kế toán (Unpost / Cancel)
- **URL:** `/api/v1/journal-vouchers/{id}/cancel`
- **Method:** `POST`
- **Quyền yêu cầu:** `jv.cancel`
- **Logic xử lý Backend:**
  1. Kiểm tra trạng thái hiện tại phải là Đã ghi sổ (`status = '2'`).
  2. Đổi trạng thái trong `ph11.status = '0'`.
  3. Xóa các dòng hạch toán liên quan trong `ct00` (kích hoạt trigger sao lưu tự động sang `ct00history`).
  4. Thu hồi số chứng từ trong `cthhd`.
- **Bảng ghi (Write):** `ph11`, `ct00`, `cthhd`
- **Transaction:** Bắt buộc.

---

### 2. Nhóm API Quản lý Danh mục Khách hàng (`dmkh`)

#### 2.1. Lấy danh sách Khách hàng/Đối tác
- **URL:** `/api/v1/partners`
- **Method:** `GET`
- **Quyền yêu cầu:** `partners.view`
- **Tham số đầu vào:** `page`, `limit`, `search` (tìm kiếm theo mã hoặc tên), `type` ('customer' = Khách hàng, 'supplier' = Nhà cung cấp, 'employee' = Nhân viên).
- **Bảng đọc (Read):** `dmkh`

#### 2.2. Tạo mới Khách hàng/Đối tác
- **URL:** `/api/v1/partners`
- **Method:** `POST`
- **Quyền yêu cầu:** `partners.create`
- **Validation Rules:**
  - `ma_kh`: Bắt buộc, không trùng lặp, độ dài tối đa 16 ký tự.
  - `ten_kh`: Bắt buộc, độ dài tối đa 254 ký tự.
- **Bảng ghi (Write):** `dmkh`
