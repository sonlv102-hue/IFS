# 7. Danh sách Nghiệp vụ Cần xác nhận trước khi phát triển

Tài liệu này tổng hợp các câu hỏi lớn về mặt nghiệp vụ kế toán và vận hành của doanh nghiệp cần được người phụ trách dự án (Business Owner / Kế toán trưởng) làm rõ và phê duyệt bằng văn bản trước khi đội ngũ lập trình bắt đầu viết code.

---

## 1. Nghiệp vụ Quản lý Kho, Mua hàng & Bán hàng

- **Hiện trạng database:** Hệ thống có sẵn cấu trúc bảng cho các phân hệ này (ví dụ: `ph71`/`ct71` - Nhập mua hàng, `ph81`/`ct81` - Hóa đơn bán hàng, `ph84`/`ct84` - Xuất kho) nhưng toàn bộ đều không có dữ liệu (0 dòng). Chỉ có phân hệ Tiền tệ và Sổ cái kế toán tổng hợp là có dữ liệu hoạt động.
- **Câu hỏi cần xác nhận:**
  - Dự án MiniERP mới có cần xây dựng giao diện và luồng code cho các phân hệ Kho, Mua hàng, Bán hàng không?
  - Nếu có, doanh nghiệp sẽ nhập liệu trực tiếp trên MiniERP hay sẽ import dữ liệu từ một phần mềm bán hàng/kho khác?
  - Nếu không, chúng ta có thể loại bỏ hoàn toàn các mô-đun này ra khỏi giao diện Menu và chỉ giữ lại trong database làm dự phòng không?

## 2. Bảng dữ liệu tự do `phin`

- **Hiện trạng database:** Bảng `phin` có dữ liệu lớn (4,653 dòng) chứa thông tin mô tả văn bản tự do và số tiền, nhưng không có bảng chi tiết, không được ánh xạ trong bảng cấu từ `dmct`.
- **Câu hỏi cần xác nhận:**
  - Bảng này thực chất đang phục vụ cho màn hình hay quy trình nghiệp vụ nào của hệ thống cũ?
  - Hệ thống mới có cần hiển thị bảng này thành một chức năng trên Menu không?
  - Có thể chuyển đổi dữ liệu của bảng này thành các Phiếu kế toán tổng hợp (`PK1`) thông thường để chuẩn hóa cấu trúc dữ liệu không?

## 3. Bản ghi chi tiết mồ côi (`ct11` và `ct56`)

- **Hiện trạng database:** Phát hiện các dòng chi tiết giao dịch trong `ct11` (Mã `APK10008932`) và `ct56` (Mã `ABN10002273`) không tìm thấy đầu chứng từ tương ứng.
- **Câu hỏi cần xác nhận:**
  - Phương án xử lý đối với dữ liệu mồ côi này khi migrate sang hệ thống mới là gì?
  - Lựa chọn 1: Tự động tạo đầu chứng từ giả định (Placeholder Header) để bảo toàn dòng chi tiết.
  - Lựa chọn 2 (Đề xuất): Xóa bỏ hoàn toàn các dòng mồ côi này vì chúng không có đầu chứng từ xác nhận và có thể gây sai lệch đối chiếu.

## 4. Định khoản kế toán có số tiền bằng 0 và tài khoản bằng NULL

- **Hiện trạng database:** Phát hiện 16 dòng trong sổ cái `ct00` có tài khoản `tk` bị `NULL` và số tiền phát sinh bằng `0.00` từ các bút toán đánh giá chênh lệch tỷ giá cuối kỳ.
- **Câu hỏi cần xác nhận:**
  - Logic nghiệp vụ hệ thống mới có cần cho phép tồn tại các dòng định khoản bằng 0 không có tài khoản kế toán như vậy không?
  - Khi chuyển đổi dữ liệu, chúng ta có thể loại bỏ hoàn toàn 16 dòng này, hoặc gán cho chúng một tài khoản mặc định (ví dụ tài khoản chênh lệch tỷ giá `413`) để thỏa mãn ràng buộc khóa ngoại không?

## 5. Quy trình duyệt và hủy ghi sổ (Post/Unpost Voucher)

- **Hiện trạng database:** Hệ thống cũ sử dụng các Stored Procedure dạng `CACTPC1-Post` để ghi sổ. Việc hủy ghi sổ thực hiện bằng cách xóa trực tiếp dòng trong `ct00` thông qua trigger lưu vết.
- **Câu hỏi cần xác nhận:**
  - Quy trình duyệt chứng từ của doanh nghiệp có cần bổ sung bước phê duyệt nhiều cấp (ví dụ: Nhân viên lập $\rightarrow$ Kế toán trưởng duyệt $\rightarrow$ Thủ quỹ chi tiền $\rightarrow$ Hệ thống tự động Post) không?
  - Hay vẫn giữ nguyên quy trình cũ: Người lập lưu nháp, người có thẩm quyền nhấn "Ghi sổ" để ghi trực tiếp vào sổ cái?
