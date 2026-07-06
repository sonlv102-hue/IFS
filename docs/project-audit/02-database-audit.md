# 02 — Báo cáo Rà soát Cấu trúc Database (MinERP_DEV)

Ngày lập: 2026-07-05
Tài liệu này đánh giá chi tiết cấu trúc dữ liệu, các mối quan hệ thực tế, rủi ro toàn vẹn dữ liệu và đề xuất phương án cải thiện cho hệ thống MiniERP.

---

## 1. Kết quả Rà soát 12 Khía cạnh Database

### 1.1. Danh sách bảng

- Database phát triển `MinERP_DEV` chứa **754 bảng vật lý**.
- Hệ thống mới bổ sung thêm **34 bảng** (Auth, Posting Engine, TSCĐ/CCDC, Lương, BHXH, Currency, Period, Settings).
- Có **507 bảng trống** (0 bản ghi) gây nhiễu hệ thống, cần khảo sát dọn dẹp sau.

### 1.2. Trạng thái Migration

- Các migration từ `001` đến `008` đã chạy ổn định.
- Migration `009` (hợp thức hóa `company_settings`) đang chờ duyệt.
- Migration `010` và `011` đã viết sẵn trong thư mục `scripts/migrations/` nhưng chưa chạy hạch toán.
- Chưa có script chạy tự động hóa toàn bộ migration tập trung.

### 1.3. Khóa chính (Primary Key)

- **612 trên 754 bảng gốc không khai báo khóa chính vật lý** (Heap tables), bao gồm các bảng giao dịch cực lớn như `ct00` (sổ cái), `ph11` (header phiếu kế toán), `ct11` (detail phiếu kế toán).
- Các bảng mới của hệ thống đều đã được thiết kế chuẩn có khóa chính vật lý đầy đủ.

### 1.4. Khóa ngoại (Foreign Key)

- **100% bảng gốc (754 bảng) không có ràng buộc khóa ngoại vật lý**. Quan hệ dữ liệu hoàn toàn xử lý bằng logic code ứng dụng.
- Dẫn đến việc dữ liệu mồ côi dễ phát sinh khi xóa danh mục hoặc trong quá trình đồng bộ lỗi.

### 1.5. Chỉ mục (Index)

- Các index trên bảng gốc (ví dụ: `IX_PH11_stt_rec`) được định nghĩa là **Non-Unique Index** mặc dù cột `stt_rec` mang tính định danh duy nhất. Việc này khiến SQL Server không tối ưu hóa tốt execution plan.
- Các bảng mới được index hợp lý trên các cột truy vấn thường xuyên (`status`, `tk`, `ngay_ct`).

### 1.6. Trường tiền tệ

- Không sử dụng kiểu dữ liệu `float` hoặc `double`.
- Sử dụng kiểu tự định nghĩa UDT `udt_tien` tương ứng với kiểu `numeric(19,4)` và `decimal` ở các bảng mới, đảm bảo độ chính xác tài chính 100%.

### 1.7. Trường trạng thái chứng từ

- Bảng gốc dùng cột `status` kiểu `char(1)` (2 = Đã ghi sổ/Posted, 0 = Bản nháp/Draft).
- Bảng mới của hệ thống (ví dụ: `bank_payment_orders` cho UNC) dùng cột `status` kiểu `varchar(12)` để theo dõi vòng đời phê duyệt đa trạng thái (`draft`, `pending`, `approved`, `sent`, `paid`, `posted`, `cancelled`).

### 1.8. Trường ngày chứng từ & ngày hạch toán

- Header chứng từ dùng `ngay_ct` (datetime) để hạch toán sổ cái.
- Bảng mới (UNC) phân tách rõ ràng giữa `ngay_lap` (ngày tạo lập) và `ngay_ct` (ngày ghi nhận hạch toán sổ sách thực tế), đảm bảo tính thời gian kế toán chính xác.

### 1.9. Audit Fields

- Bảng cũ không lưu vết trực tiếp người tạo/sửa trên từng dòng (chỉ ghi nhận log qua SP hoặc trigger).
- Các bảng mới đều có đầy đủ `created_at`, `created_by`, `updated_at`, `updated_by`.

### 1.10. Soft Delete

- Không sử dụng cột cờ xóa `is_deleted` phổ biến.
- Sổ cái `ct00` sử dụng cơ chế trigger `trg_delete_ct00` để tự động đẩy các bản ghi bị xóa sang bảng lịch sử `ct00history` nhằm lưu vết xóa vật lý.

### 1.11. Quan hệ giữa chứng từ và bút toán

- Chứng từ gốc Header (`phXX`) liên kết với Detail (`ctXX`) qua khóa logic `stt_rec`.
- Khi ghi sổ (Posted), dữ liệu Nợ-Có đối ứng cân 100% được đẩy trực tiếp vào Sổ cái `ct00` qua SP hoặc Posting Engine, liên kết ngược lại bằng trường `stt_rec`.

### 1.12. Quan hệ giữa chứng từ nguồn & chứng từ thanh toán

- Phân hệ Ngân hàng mới thiết kế bảng quan hệ nhiều-nhiều `bank_payment_order_refs` để liên kết một Ủy nhiệm chi (UNC) với nhiều chứng từ nguồn thanh toán (`invoice`, `debt`, `advance`,...) và ràng buộc unique để chặn việc thanh toán trùng.

---

## 2. Danh sách Phát hiện Rủi ro & Đề xuất xử lý

### 🚨 Phát hiện 1: Thiếu khóa ngoại vật lý (Foreign Keys)

- **Mức độ:** **P0** (Cao nhất)
- **Bảng liên quan:** Toàn bộ 754 bảng gốc (bao gồm `ct00`, `ct11`, `ct56`, `dmkh`, `dmtk`).
- **Ảnh hưởng:** Phát sinh bản ghi chi tiết mồ côi. Thực tế đã phát hiện:
  - Giao dịch `APK10008932` có 2 dòng trong chi tiết `ct11` nhưng không có header trong `ph11`.
  - Giao dịch `ABN10002273` có 1 dòng trong chi tiết `ct56` nhưng không có header trong `ph56`.
- **Đề xuất xử lý:**
  1. Viết script dọn dẹp các dòng mồ côi hiện tại trong `ct11` và `ct56`.
  2. Thiết lập ràng buộc Foreign Key ở mức database vật lý cho các mối liên kết cốt lõi giữa chứng từ chi tiết và danh mục (`dmkh`, `dmtk`).
- **Cần migration:** Có.

### 🚨 Phát hiện 2: Thiếu khóa chính vật lý (Primary Key)

- **Mức độ:** **P0** (Cao nhất)
- **Bảng liên quan:** 612/754 bảng gốc (gồm `ct00`, `ph11`, `ct11`, `ph41`, `ct41`,...).
- **Ảnh hưởng:** Các bảng này là HEAP table, tăng tải I/O của SQL Server khi quét bảng, nguy cơ trùng lặp dữ liệu toàn dòng và làm giảm hiệu năng hệ thống khi dung lượng bản ghi tăng lớn.
- **Đề xuất xử lý:** Thêm ràng buộc Clustered Primary Key vật lý cho các bảng (ví dụ: `stt_rec` cho Header, và khóa kép `stt_rec + stt_rec0` cho các bảng Detail).
- **Cần migration:** Có.

### ⚠️ Phát hiện 3: Bản ghi sổ cái bị NULL tài khoản

- **Mức độ:** **P1** (Cao)
- **Bảng liên quan:** `ct00` (trường `tk`).
- **Ảnh hưởng:** Có 16 bản ghi hạch toán chênh lệch tỷ giá bị `tk = NULL` khi giá trị chênh lệch phát sinh bằng 0. Gây sai lệch tính toán số dư và lỗi hiển thị trên các view báo cáo.
- **Đề xuất xử lý:** Cập nhật lại 16 dòng này về tài khoản chênh lệch tỷ giá mặc định (515/635), đồng thời sửa logic Stored Procedure đánh giá tỷ giá để gán tài khoản khi phát sinh chênh lệch.
- **Cần migration:** Có.

### ⚠️ Phát hiện 4: Index khóa chính không độc nhất (Non-Unique Indexes)

- **Mức độ:** **P1** (Cao)
- **Bảng liên quan:** `ph11`, `ct11`, `ph41`, `ct41`,...
- **Ảnh hưởng:** Các index khóa chính được khai báo `is_unique = 0`. SQL Server không tối ưu được đường đi truy vấn tối ưu nhất.
- **Đề xuất xử lý:** Chuyển đổi định nghĩa các index tìm kiếm chính trên cột định danh (`stt_rec`) thành `UNIQUE INDEX`.
- **Cần migration:** Có.

### ℹ️ Phát hiện 5: Chưa đồng bộ chuẩn trạng thái `status` chứng từ

- **Mức độ:** **P2** (Trung bình)
- **Bảng liên quan:** `ph11` vs `bank_payment_orders`.
- **Ảnh hưởng:** Gây nhầm lẫn trong phát triển API khi một nơi dùng kiểu `char(1)` (mã số), một nơi dùng kiểu `varchar(12)` (dạng text tiếng Anh).
- **Đề xuất xử lý:** Giữ nguyên thiết kế do tính tương thích ngược với SP cũ, nhưng cần tài liệu hóa quy chuẩn rõ ràng cho lập trình viên.
- **Cần migration:** Không.

### ℹ️ Phát hiện 6: Tồn tại nhiều bảng rác không sử dụng

- **Mức độ:** **P2** (Trung bình)
- **Bảng liên quan:** 507 bảng có 0 dòng dữ liệu.
- **Ảnh hưởng:** Gây rối cấu trúc DB, tăng tải bảo trì và khó khăn cho đội ngũ phát triển mới.
- **Đề xuất xử lý:** Lập danh sách các bảng rác từ hệ thống cũ không sử dụng để thực hiện DROP dọn dẹp hệ thống.
- **Cần migration:** Có.
