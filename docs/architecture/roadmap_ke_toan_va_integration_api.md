# Roadmap phát triển kế toán trước và mở API tích hợp

Mục tiêu: ưu tiên phát triển các module kế toán cốt lõi trước, đồng thời thiết kế API mở để nhận dữ liệu từ CRM, SCM và MES.

---

## 1. Ưu tiên phát triển module kế toán trước

### 1.1 Module nền tảng kế toán

- Danh mục tài khoản kế toán
- Cấu hình kỳ kế toán
- Cấu hình chính sách kế toán
- Định khoản tự động cơ bản
- Quy trình duyệt chứng từ

### 1.2 Module ghi nhận nghiệp vụ kế toán

- Phiếu kế toán tổng hợp
- Thu/chi tiền mặt
- Thu/chi ngân hàng
- Công nợ phải thu / phải trả
- Hóa đơn và VAT
- Bút toán điều chỉnh cuối kỳ

### 1.3 Module báo cáo tài chính

- Bảng cân đối kế toán
- Báo cáo kết quả hoạt động kinh doanh
- Báo cáo lưu chuyển tiền tệ
- Báo cáo thay đổi vốn chủ sở hữu
- Thuyết minh báo cáo tài chính
- Xuất Excel/PDF

### 1.4 Module kiểm soát và audit

- Khóa kỳ kế toán
- Audit trail
- Reconciliation giữa sổ cái, ngân hàng, công nợ
- Quản trị người dùng và phân quyền theo chức năng

---

## 2. Mục tiêu mở API cho tích hợp bên ngoài

MiniERP cần cung cấp API để tiếp nhận dữ liệu từ các hệ thống khác như:

- CRM: khách hàng, đơn hàng, thanh toán, thông tin hợp đồng
- SCM: nhập kho, xuất kho, nhà cung cấp, đơn đặt hàng
- MES: lệnh sản xuất, công đoạn, tiến độ, hao hụt, sản lượng thực tế

### 2.1 Nguyên tắc thiết kế API

- API RESTful, chuẩn JSON
- Xác thực bằng token hoặc API key
- Hỗ trợ phân trang, bộ lọc theo thời gian, theo đơn vị, theo trạng thái
- Ghi log mọi request và phản hồi
- Có cơ chế retry và idempotency cho dữ liệu giao dịch

### 2.2 API cho CRM

- POST /api/v1/integration/crm/customers
- POST /api/v1/integration/crm/orders
- POST /api/v1/integration/crm/payments
- GET /api/v1/integration/crm/orders/{id}

### 2.3 API cho SCM

- POST /api/v1/integration/scm/purchase-orders
- POST /api/v1/integration/scm/inventory-movements
- POST /api/v1/integration/scm/suppliers
- GET /api/v1/integration/scm/inventory-movements?from=...&to=...

### 2.4 API cho MES

- POST /api/v1/integration/mes/work-orders
- POST /api/v1/integration/mes/production-results
- POST /api/v1/integration/mes/defects
- GET /api/v1/integration/mes/work-orders/{id}

---

## 3. Mô hình dữ liệu tích hợp

### 3.1 Dữ liệu nhận từ CRM

- Mã khách hàng
- Tên khách hàng
- Đơn hàng
- Giá trị đơn hàng
- Trạng thái thanh toán
- Hạn thanh toán

### 3.2 Dữ liệu nhận từ SCM

- Mã nhà cung cấp
- Đơn đặt hàng mua
- Nhập kho / xuất kho
- Giá nhập / giá xuất
- Tồn kho

### 3.3 Dữ liệu nhận từ MES

- Mã lệnh sản xuất
- Số lượng sản xuất
- Tiến độ công đoạn
- Hao hụt / phế phẩm
- Chi phí sản xuất thực tế

---

## 4. Quy trình tích hợp đề xuất

1. Tạo module Integration Hub trong backend.
2. Xác định các sự kiện dữ liệu cần đồng bộ: customer, order, inventory, production, payment.
3. Mỗi payload phải có:
   - source_system
   - source_id
   - event_time
   - payload
   - checksum hoặc hash
4. Dữ liệu được lưu vào bảng trung gian trước khi nhập vào bảng nghiệp vụ chính.
5. Có cơ chế kiểm tra trùng lặp và xử lý lỗi.

---

## 5. Ưu tiên triển khai

### Phase 1 – Kế toán cốt lõi

- Danh mục tài khoản
- Sổ cái
- Chứng từ và ghi sổ
- Báo cáo tài chính cơ bản

### Phase 2 – Tích hợp đầu vào

- API nhận dữ liệu CRM
- API nhận dữ liệu SCM
- API nhận dữ liệu MES

### Phase 3 – Tự động hóa và kiểm soát

- Mapping tự động giữa dữ liệu bên ngoài và tài khoản kế toán
- Reconciliation tự động
- Dashboard tổng hợp

---

## 6. Khuyến nghị thiết kế kỹ thuật

- Tách module Integration khỏi module kế toán để dễ mở rộng.
- Dùng một lớp trung gian `integration_service` để xử lý dữ liệu từ các hệ thống khác.
- Có bảng `integration_events` và `integration_logs` để theo dõi dữ liệu nhận vào.
- Đối với dữ liệu kế toán, luôn ưu tiên tính nhất quán và audit trail.
