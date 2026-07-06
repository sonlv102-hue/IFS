# Báo cáo Khảo sát Cấu trúc Dữ liệu hiện tại của MiniERP

> **Dự án:** Khảo sát và đánh giá cấu trúc dữ liệu MiniERP  
> **Thời gian thực hiện:** 2026-07-03  
> **Người thực hiện:** Antigravity AI Assistant  
> **Loại cơ sở dữ liệu:** Microsoft SQL Server  
> **Phạm vi khảo sát:** Đọc cấu trúc, thống kê đối tượng, lập sơ đồ quan hệ logic, phân tích luồng dữ liệu và đánh giá chất lượng schema thực tế của hệ thống MiniERP độc lập tại máy chủ cục bộ.

---

## 1. Tóm tắt kết quả Khảo sát

Qua quá trình truy cập trực tiếp cơ sở dữ liệu `MiniERP` tại `localhost` thông qua SQL Server Authentication, chúng tôi đã hoàn thành khảo sát chi tiết hiện trạng cấu trúc dữ liệu của hệ thống. Dưới đây là các tài liệu chi tiết bắt buộc đã được lập và lưu trữ trong thư mục dự án `F:\MiniERP\survey_reports\`:

1. **Báo cáo Tổng quan Database:** [12_1_bao_cao_tong_quan.md](file:///F:/MiniERP/survey_reports/12_1_bao_cao_tong_quan.md) — Tổng dung lượng **1,044 MB**, hệ thống chứa **754 bảng** vật lý, **1,500 Stored Procedure** nghiệp vụ, và không sử dụng khóa ngoại vật lý.
2. **Sơ đồ ERD đầy đủ:** [12_2_erd_day_du.md](file:///F:/MiniERP/survey_reports/12_2_erd_day_du.md) — Mô tả quan hệ logic giữa các danh mục tài khoản (`dmtk`), khách hàng (`dmkh`), quyển số chứng từ (`dmqs`), chứng từ chi tiết (`ct11`, `ct56`, `ct46`), sổ cái kế toán (`ct00`) và sổ theo dõi hóa đơn (`cthhd`).
3. **Từ điển Dữ liệu (Data Dictionary):** [12_3_data_dictionary.md](file:///F:/MiniERP/survey_reports/12_3_data_dictionary.md) — Đặc tả chi tiết cấu trúc cột, kiểu dữ liệu, ràng buộc vật lý, khóa chính nghiệp vụ và mục đích sử dụng của 10 bảng cốt lõi chứa dữ liệu trong hệ thống.
4. **Sơ đồ Luồng Dữ liệu:** [12_4_so_do_luong_du_lieu.md](file:///F:/MiniERP/survey_reports/12_4_so_do_luong_du_lieu.md) — Làm rõ quá trình chứng từ đi từ màn hình UI, qua bước chạy Stored Procedure validation nghiệp vụ, ghi dữ liệu Draft vào bảng chứng từ vật lý, chạy Stored Procedure post để tự động ghi sổ kế toán kép vào Sổ cái (`ct00`), và tự động lưu vết xóa thông qua trigger `trg_delete_ct00` sang bảng `ct00history`.
5. **Bảng ánh xạ màn hình - API - DB:** [12_5_bang_anh_xa_man_hinh_api.md](file:///F:/MiniERP/survey_reports/12_5_bang_anh_xa_man_hinh_api.md) — Bản đồ chi tiết liên kết giữa 5 loại giao dịch cốt lõi phát sinh dữ liệu (`PK1` - Phiếu kế toán, `BN1` - Chi ngân hàng, `BC1` - Thu ngân hàng, `PC1` - Chi tiền mặt, `PT1` - Thu tiền mặt) với các bảng vật lý, views đọc dữ liệu và các Stored Procedure xử lý validation & posting tương ứng.
6. **Báo cáo Đánh giá Cấu trúc:** [12_6_bao_cao_danh_gia_cau_truc.md](file:///F:/MiniERP/survey_reports/12_6_bao_cao_danh_gia_cau_truc.md) — Chỉ ra 5 điểm được lớn trong thiết kế (định danh `stt_rec` nhất quán, cân đối kép 100% dòng, trigger sao lưu audit tự động tốt) và 7 lỗi nghiêm trọng trong cấu trúc vật lý (81% bảng thiếu khóa chính, 100% bảng thiếu khóa ngoại vật lý, chỉ mục Non-Unique Index, bản ghi chi tiết mồ côi trong `ct11` và `ct56`, 16 dòng sổ cái bị NULL tài khoản).
7. **Danh sách nội dung chưa xác định:** [12_7_danh_sach_chua_xac_dinh.md](file:///F:/MiniERP/survey_reports/12_7_danh_sach_chua_xac_dinh.md) — 5 câu hỏi trọng tâm cần làm rõ với người phụ trách nghiệp vụ về sự tồn tại của 507 bảng trống, mục đích sử dụng bảng tự do `phin` có dữ liệu lớn, nguyên nhân phát sinh dòng chi tiết mồ côi, và ý nghĩa của các bảng sao lưu lịch sử có tiền tố `x_`.

---

## 2. Nhận định Tổng quát về Hệ thống hiện tại

- **Đặc trưng thiết kế:** Đây là cơ sở dữ liệu của một hệ thống quản trị tài chính kế toán truyền thống (thiết kế theo trường phái của Fast Accounting hoặc tương đương). Core của hệ thống là **Sổ cái tổng hợp (`ct00`)** lưu trữ toàn bộ các bút toán hạch toán kép của tất cả các phân hệ.
- **Tập trung nghiệp vụ thực tế:** Dù cơ sở dữ liệu có cấu trúc đồ sộ (754 bảng) hỗ trợ đầy đủ từ Bán hàng, Mua hàng, Quản lý kho đến Tài sản cố định, nhưng dữ liệu thực tế phát sinh **chỉ tập trung duy nhất ở phân hệ Tiền tệ (Thu/Chi tiền mặt và ngân hàng) và Phiếu kế toán tổng hợp**. Các phân hệ liên quan đến hàng tồn kho vật lý và tài sản đều trống (0 dòng).
- **Rủi ro lớn nhất về cấu trúc:** Rủi ro nghiêm trọng nhất của database hiện tại là **việc thiếu hoàn toàn các ràng buộc khóa ngoại vật lý (Foreign Keys)** và **thiếu khóa chính ở hầu hết các bảng giao dịch**. Việc này có thể dẫn đến hiện tượng trôi nổi dữ liệu hoặc bản ghi mồ côi khi người dùng hoặc quản trị viên can thiệp trực tiếp vào database, vốn đã được chứng minh qua 3 bản ghi chi tiết mồ côi phát hiện được trong `ct11` và `ct56`.

---

## 3. Kiến nghị cho Giai đoạn tiếp theo (Phân tích & Thiết kế hệ thống mục tiêu)

Sau khi báo cáo khảo sát này được duyệt, chúng ta sẽ chuyển sang Giai đoạn 2 của dự án. AI đề xuất các định hướng nghiên cứu chính như sau:

1. **Làm rõ nhu cầu thực tế của MiniERP:** Xác định xem MiniERP mục tiêu có cần sử dụng các phân hệ Kho, Bán hàng, Mua hàng, Tài sản cố định đang để trống hay không.
2. **Chuẩn hóa Schema vật lý:** Khi thiết kế cơ sở dữ liệu mục tiêu, bắt buộc phải bổ sung các ràng buộc Khóa chính (`Primary Key`), Khóa ngoại (`Foreign Key`) và chỉ mục độc nhất (`Unique Index`) để SQL Server (hoặc hệ quản trị dữ liệu mục tiêu) tự động bảo vệ tính toàn vẹn dữ liệu ở mức vật lý, thay vì giao hoàn toàn nhiệm vụ này cho code ứng dụng như hệ thống cũ.
3. **Thiết kế công cụ Migration & Dọn dẹp dữ liệu:** Cần viết script tự động xử lý các dòng mồ côi và chuẩn hóa các tài khoản `tk = NULL` khi di trú dữ liệu cũ sang database mới.
4. **Tích hợp/Thay đổi cấu trúc:** Xem xét việc thu gọn và hợp nhất hệ thống bảng (loại bỏ bớt hàng trăm bảng trống không bao giờ dùng tới) để hệ thống mới tinh gọn, dễ bảo trì và tối ưu hơn.
