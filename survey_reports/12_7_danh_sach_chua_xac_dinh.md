# 12.7. Danh sách nội dung chưa xác định (Cần làm rõ)

Dưới đây là danh sách các vấn đề kỹ thuật và nghiệp vụ phát hiện trong quá trình khảo sát cơ sở dữ liệu `MiniERP` hiện tại nhưng chưa thể tự kết luận. Các nội dung này cần sự trao đổi và xác nhận từ phía khách hàng, người phụ trách nghiệp vụ hoặc lập trình viên của hệ thống cũ.

---

## 1. Lý do tồn tại của 507 bảng trống (0 dòng)

- **Hiện trạng:** Hệ thống có tới 507/754 bảng không chứa bất kỳ dữ liệu nào, bao gồm toàn bộ các bảng thuộc phân hệ Bán hàng (`ph81`/`ct81` - HDA), Nhập/Xuất kho (`ph71`/`ct71` - PNA, `ph84`/`ct84` - PXD), Tài sản cố định (`dmts`), Công cụ dụng cụ (`dmcc`).
- **Nội dung cần làm rõ:**
  - Có phải hệ thống cũ được sao chép/khởi tạo từ một template đóng gói (ví dụ: Fast Accounting) nhưng doanh nghiệp chỉ sử dụng phân hệ Kế toán tiền và Sổ cái tổng hợp?
  - Do nghiệp vụ Bán hàng, Kho, Tài sản cố định thực tế được theo dõi ở phần mềm/file Excel khác và không đưa vào SQL Server này?
  - Doanh nghiệp có kế hoạch kích hoạt hoặc di trú dữ liệu của các phân hệ này trong tương lai không?

## 2. Mục đích sử dụng của bảng `phin` (4,653 dòng)

- **Hiện trạng:** Bảng `phin` chứa 4,653 dòng dữ liệu, có các cột mang tên chung chung như `gc01` -> `gc20` (nvarchar) và `so01` -> `so10` (numeric). Bảng này không có bảng chi tiết đi kèm và không được đăng ký trong bảng cấu hình chứng từ `dmct`.
- **Nội dung cần làm rõ:**
  - Bảng này đang lưu loại dữ liệu gì? (Qua mẫu dữ liệu thấy có các diễn giải văn bản và số tiền).
  - Nghiệp vụ hoặc màn hình nào đang trực tiếp đọc và ghi vào bảng này?
  - Tại sao thiết kế cấu trúc cột lại sử dụng tên chung chung thay vì tên trường có ý nghĩa nghiệp vụ cụ thể?

## 3. Bản ghi mồ côi trong `ct11` và `ct56`

- **Hiện trạng:** Phát hiện 2 dòng chi tiết trong `ct11` (Mã `APK10008932`) và 1 dòng chi tiết trong `ct56` (Mã `ABN10002273`) bị mất đầu chứng từ tương ứng.
- **Nội dung cần làm rõ:**
  - Đây là do lỗi ứng dụng trong quá trình xóa chứng từ (chỉ xóa bảng đầu mà quên xóa bảng chi tiết do không có ràng buộc Foreign Key)?
  - Hay do người quản trị can thiệp trực tiếp bằng lệnh SQL DELETE thủ công vào database?
  - Có cần phải thực hiện dọn dẹp (xóa) các dòng chi tiết mồ côi này để tránh sai lệch báo cáo không?

## 4. Các dòng ghi sổ tài khoản bằng NULL (`tk IS NULL` trong `ct00`)

- **Hiện trạng:** Có 16 dòng ghi sổ cái trong `ct00` có tài khoản `tk` bị `NULL` và số tiền phát sinh Nợ/Có đều bằng `0.00`. Các dòng này phát sinh từ chứng từ điều chỉnh tỷ giá cuối kỳ.
- **Nội dung cần làm rõ:**
  - Logic nghiệp vụ hệ thống cũ có bắt buộc phải sinh ra các dòng trống này để phục vụ hiển thị/in ấn báo cáo chênh lệch tỷ giá không?
  - Có thể loại bỏ các dòng này khi chuyển đổi sang hệ thống mới để đảm bảo tính toàn vẹn (tài khoản không được NULL) không?

## 5. Vai trò của các bảng lưu trữ tiền tố `x_` (ví dụ: `x_ph11`, `x_ct11`...)

- **Hiện trạng:** Các bảng này chứa lượng dữ liệu lớn (ví dụ: `x_ct11` có 35,418 dòng, `x_ph11` có 6,937 dòng) tương ứng với cấu trúc của các bảng giao dịch chính.
- **Nội dung cần làm rõ:**
  - Đây là các bảng sao lưu lịch sử của hệ thống (phục vụ soft delete/audit log)?
  - Hay đây là các bảng tạm được tạo ra trong quá trình nâng cấp, bảo trì cơ sở dữ liệu bởi quản trị viên hệ thống?
  - Dữ liệu trong các bảng này có cần được bảo toàn và chuyển đổi sang hệ thống mới không?
