# 12.6. Báo cáo Đánh giá Chất lượng Cấu trúc dữ liệu hiện tại

Dưới đây là báo cáo đánh giá chất lượng thiết kế của cơ sở dữ liệu `MiniERP` dựa trên kết quả khảo sát thực tế cấu trúc và dữ liệu.

---

## I. Điểm được (Ưu điểm thiết kế)

1. **Tính nhất quán của mã định danh chứng từ:**
   Hệ thống sử dụng trường `stt_rec` (Mã giao dịch dài 11 ký tự) thống nhất ở tất cả các phân hệ chứng từ (`phXX`, `ctXX`), bảng sổ cái (`ct00`), bảng lịch sử (`ct00history`) và sổ theo dõi hóa đơn (`cthhd`). Điều này giúp việc truy vết giao dịch cực kỳ nhanh chóng và chính xác.
2. **Cơ chế sao lưu lịch sử xóa/hủy chứng từ tự động:**
   Việc sử dụng trigger `trg_delete_ct00` trên bảng sổ cái `ct00` để tự động đẩy dữ liệu bị xóa vào `ct00history` kèm theo thông tin vết (máy trạm xóa, thời gian xóa) giúp ngăn ngừa mất dữ liệu do sơ suất và phục vụ công tác đối soát kế toán rất tốt.
3. **Cân đối hạch toán kế toán kép hoàn hảo:**
   Truy vấn kiểm tra cho thấy 100% các giao dịch được ghi nhận trong sổ cái `ct00` đều có tổng số tiền phát sinh Nợ (`ps_no`) bằng tổng số tiền phát sinh Có (`ps_co`) cho mỗi chứng từ (`stt_rec`). Hệ thống đảm bảo được tính cân đối kế toán ở mức dữ liệu.
4. **Cấu hình metadata tập trung qua bảng `dmct`:**
   Bảng `dmct` (Danh mục chứng từ) được thiết kế rất thông minh để lưu cấu hình ánh xạ động cho từng loại chứng từ (mã, tên, bảng đầu, bảng chi tiết, tên Stored Procedure check hợp lệ, tên Stored Procedure post). Thiết kế này giúp hệ thống dễ dàng cấu hình hoặc thêm mới loại chứng từ mà không cần thay đổi core logic.
5. **Chuẩn hóa dữ liệu UDT (User Defined Types):**
   Hệ thống tự định nghĩa các kiểu dữ liệu riêng (như `udt_ma_kh`, `udt_tk`, `udt_tien`) giúp chuẩn hóa độ rộng cột và kiểu dữ liệu trên toàn bộ 754 bảng.

---

## II. Điểm chưa được (Nhược điểm & Rủi ro)

| Mã lỗi | Vị trí (Bảng/Cột) | Hiện trạng thực tế | Bằng chứng dữ liệu/truy vấn | Rủi ro tiềm ẩn | Mức độ | Đề xuất sơ bộ |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **ERR-01** | Toàn bộ database (612/754 bảng) | **Thiếu ràng buộc Khóa chính (Primary Key)**. Các bảng chính như `ct00`, `ct11`, `ph11` đều là HEAP table. | `SELECT COUNT(*)...` trả về **612 bảng** không khai báo khóa chính vật lý. | Dễ phát sinh dữ liệu trùng lặp hoàn toàn (duplicate rows) và làm giảm hiệu năng truy vấn trên các bảng lớn. | **Cao** | Khai báo khóa chính clustered vật lý cho các bảng (ví dụ: `stt_rec` cho bảng Header, `stt_rec + stt_rec0` cho bảng Detail). |
| **ERR-02** | Toàn bộ database (754/754 bảng) | **Không có khóa ngoại vật lý (Foreign Key)**. Toàn bộ các quan hệ chỉ được xử lý bằng code ứng dụng. | `sys.foreign_keys` trả về **0** bản ghi. | Nguy cơ mất toàn vẹn tham chiếu nghiêm trọng. Cho phép xóa hoặc sửa mã danh mục (`dmkh`, `dmtk`) dẫn đến các bản ghi giao dịch mồ côi. | **Cao** | Thiết lập các ràng buộc Foreign Key ở mức vật lý giữa các bảng giao dịch chi tiết và bảng danh mục (`dmkh`, `dmtk`). |
| **ERR-03** | `ct11` (Bản ghi mồ côi) | Chi tiết phiếu kế toán mồ côi, không tìm thấy đầu chứng từ tương ứng. | Phát hiện giao dịch `APK10008932` có 2 dòng trong `ct11` nhưng **không tồn tại** trong `ph11`. | Gây chênh lệch số liệu giữa báo cáo tổng hợp (lấy từ Header/Sổ cái) và báo cáo chi tiết (lấy từ Detail). | **Trung bình** | Cần viết script dọn dẹp hoặc bổ sung Header bị mất, đồng thời kiểm tra lại transaction xử lý xóa chứng từ. |
| **ERR-04** | `ct56` (Bản ghi mồ côi) | Chi tiết báo nợ mồ côi, không tìm thấy đầu chứng từ ngân hàng tương ứng. | Phát hiện giao dịch `ABN10002273` có 1 dòng trong `ct56` nhưng **không tồn tại** trong `ph56`. | Gây mất cân đối dữ liệu chi tiết thu chi dòng tiền ngân hàng. | **Trung bình** | Xử lý tương tự như lỗi ERR-03. |
| **ERR-05** | `ct00.tk` (Trường hạch toán tài khoản) | Bảng sổ cái `ct00` có trường tài khoản bị `NULL` đối với một số giao dịch có số tiền phát sinh bằng 0. | Phát hiện **16 bản ghi** trong `ct00` có `tk IS NULL` (thuộc chứng từ điều chỉnh tỷ giá cuối kỳ). | Gây lỗi tính toán số dư tài khoản hoặc lỗi khi kết xuất báo cáo qua SQL Views nếu view không xử lý trường hợp NULL. | **Thấp** | Cập nhật tài khoản mặc định hoặc điều chỉnh lại logic của Stored Procedure tạo bút toán đánh giá tỷ giá tự động để gán tài khoản chênh lệch. |
| **ERR-06** | Toàn bộ các bảng | Các chỉ mục khóa chính (`IX_PH11_stt_rec`, `IX_CT11_stt_rec`...) được khai báo là **Non-Unique Index**. | `sys.indexes` trả về `is_unique = 0` cho toàn bộ chỉ mục khóa chính. | SQL Server không thể tối ưu hóa đường dẫn truy vấn hiệu quả nhất vì không biết chắc dữ liệu có duy nhất hay không. | **Trung bình** | Thay đổi định nghĩa chỉ mục thành `UNIQUE` đối với các cột định danh. |
| **ERR-07** | Toàn bộ database | Tồn tại quá nhiều bảng rác, bảng tạm không có dữ liệu. | Có **507 bảng** hoàn toàn không chứa dữ liệu (0 dòng). | Gây nhiễu cấu trúc dữ liệu, tăng tải bảo trì và khó khăn cho lập trình viên mới tiếp cận. | **Thấp** | Lập danh sách các bảng rác/bảng dự phòng không sử dụng để thực hiện dọn dẹp (drop) trong các giai đoạn sau. |
