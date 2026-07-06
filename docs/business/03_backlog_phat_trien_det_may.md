# Backlog phát triển MiniERP cho doanh nghiệp dệt may

Mục tiêu: biến hệ thống hiện tại từ nền tảng kế toán sang hệ thống có thể dùng thực tế cho doanh nghiệp dệt may.

## Nguyên tắc triển khai

- Ưu tiên module có tác động trực tiếp đến vận hành và ra quyết định.
- Mỗi module phải có quy trình rõ, dữ liệu master rõ, và có thể test bằng dữ liệu mẫu.
- Không xây CRUD thuần túy; phải gắn với quy trình nghiệp vụ thật.

---

## Giai đoạn 1 – Nền tảng vận hành cần có trước

### 1.1 Danh mục sản phẩm và cấu trúc mã hàng

- Quản lý style, màu, size, chất liệu, mẫu mã.
- Mã hàng có thể dùng cho đơn hàng, BOM, kho, sản xuất.
- Hỗ trợ phân loại: thành phẩm, bán thành phẩm, nguyên phụ liệu.
- Trạng thái: đang bán, ngừng bán, tạm ngưng.

### 1.2 Danh mục khách hàng và nhà cung cấp

- Quản lý khách hàng, nhà cung cấp, địa chỉ, điều khoản thanh toán.
- Chia theo loại: khách hàng nội địa, xuất khẩu, nhà cung cấp nguyên liệu.
- Hỗ trợ mã số thuế, thông tin liên hệ, hạn mức tín dụng.

### 1.3 Kho nguyên phụ liệu

- Nhập kho, xuất kho, tồn kho.
- Theo dõi theo mã hàng, lô, đơn vị tính.
- Hỗ trợ kiểm kê định kỳ.
- Hỗ trợ cảnh báo tồn thấp.

### 1.4 Kho thành phẩm

- Nhập kho từ sản xuất, xuất giao hàng.
- Theo dõi tồn đầu kỳ, nhập, xuất, tồn cuối kỳ.
- Hỗ trợ packing list và giao nhận.

---

## Giai đoạn 2 – Quản lý đơn hàng và sản xuất

### 2.1 Quản lý đơn hàng khách hàng

- Tạo đơn hàng với thông tin khách, mẫu, số lượng, giá, điều kiện giao hàng.
- Theo dõi trạng thái: mới, đang sản xuất, hoàn tất, hủy.
- Hỗ trợ đơn hàng FOB/CMT/nội địa nếu doanh nghiệp có.

### 2.2 BOM và định mức nguyên phụ liệu

- Quản lý BOM cho từng style/mẫu.
- Định mức nguyên liệu, hao hụt, phế phẩm, chi phí công đoạn.
- Cho phép duyệt và thay đổi BOM theo thời gian.

### 2.3 Lệnh sản xuất

- Tạo lệnh sản xuất từ đơn hàng.
- Gán số lượng, ngày bắt đầu, ngày hoàn thành.
- Theo dõi tiến độ từng lệnh.
- Hỗ trợ hủy / chỉnh sửa khi chưa nhập kho.

### 2.4 Theo dõi WIP và công đoạn

- Theo dõi hàng đang sản xuất qua từng công đoạn.
- Quản lý sản lượng hoàn thành, lỗi, hỏng, phế phẩm.
- Cho phép ghi nhận sản lượng thực tế theo chuyền / tổ.

---

## Giai đoạn 3 – Giá thành và kế toán sản xuất

### 3.1 Giá thành sản xuất

- Tính giá thành theo lệnh sản xuất hoặc theo đơn hàng.
- Phân bổ chi phí nguyên liệu, nhân công, chi phí sản xuất chung.
- Hỗ trợ tính giá thành thực tế và giá thành chuẩn.

### 3.2 Kế toán liên kết với sản xuất

- Ghi nhận nhập kho thành phẩm từ sản xuất.
- Ghi nhận chuyển giá thành vào hàng tồn kho.
- Kết nối với sổ cái kế toán.

### 3.3 Báo cáo chi phí và lợi nhuận

- Chi phí theo đơn hàng, theo style, theo khách hàng.
- Lợi nhuận gộp và lợi nhuận ròng theo đơn hàng.
- Báo cáo hiệu quả sản xuất.

---

## Giai đoạn 4 – Báo cáo và vận hành quản trị

### 4.1 Báo cáo vận hành dệt may

- Sản lượng thực xuất theo ngày/tuần/tháng.
- Tỷ lệ hao hụt, lỗi, phế phẩm.
- Hiệu suất sản xuất theo chuyền/tổ.
- Tồn kho nguyên phụ liệu và thành phẩm.

### 4.2 Báo cáo tài chính

- Bảng cân đối kế toán.
- Báo cáo kết quả hoạt động kinh doanh.
- Báo cáo lưu chuyển tiền tệ.
- Báo cáo thay đổi vốn chủ sở hữu.
- Thuyết minh báo cáo tài chính.

### 4.3 Dashboard điều hành

- Doanh thu theo khách hàng / đơn hàng.
- Tồn kho và vòng quay hàng tồn kho.
- Chi phí sản xuất và biến động.
- Cảnh báo tồn thấp, tiến độ chậm, lợi nhuận âm.

---

## Ưu tiên triển khai theo nhóm

### Ưu tiên 1 – Có thể dùng ngay

1. Danh mục sản phẩm và BOM
2. Kho nguyên phụ liệu và thành phẩm
3. Đơn hàng khách hàng
4. Lệnh sản xuất
5. Kết nối với kế toán tổng hợp

### Ưu tiên 2 – Hoàn thiện vận hành

1. Theo dõi WIP và công đoạn
2. Giá thành sản xuất
3. Báo cáo hao hụt và phế phẩm
4. Dashboard điều hành

### Ưu tiên 3 – Hoàn thiện báo cáo

1. Báo cáo tài chính chuẩn TT99/IFRS
2. Thuyết minh báo cáo tài chính
3. Xuất Excel/PDF
4. Audit trail và kiểm soát đóng kỳ

---

## Khuyến nghị triển khai thực tế

- Bắt đầu bằng một quy trình thật: đơn hàng → BOM → sản xuất → kho → giao hàng → kế toán.
- Chọn 1 nhóm sản phẩm hoặc 1 dòng sản phẩm làm pilot trước.
- Không làm toàn bộ ERP cùng lúc; ưu tiên 1 vòng lặp vận hành hoàn chỉnh.
- Sau khi chạy pilot, mới mở rộng sang các bộ phận khác.
