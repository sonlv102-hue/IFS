# MiniERP – Project Instructions

## 1. Project identity
MiniERP là một dự án mới, độc lập hoàn toàn với các hệ thống trước đây.
Không được sử dụng kiến trúc, nghiệp vụ, lỗi, tên bảng, module hoặc giả định từ bất kỳ dự án cũ nào.
Mọi kết luận phải dựa trên:
- Database MiniERP thực tế.
- Source code hiện tại của repository.
- Dữ liệu mẫu.
- Yêu cầu đã được người phụ trách dự án xác nhận.

## 2. Current project phase
Dự án được triển khai theo hai giai đoạn.

### Giai đoạn 1 – Khảo sát database
- Kiểm kê bảng, cột, khóa, index, view, procedure và trigger.
- Lập ERD.
- Lập Data Dictionary.
- Xác định quan hệ dữ liệu.
- Truy vết bảng đọc và bảng ghi.
- Xác định nguồn dữ liệu của từng màn hình.
- Đánh giá điểm được và điểm chưa được.
- Không chỉnh sửa dữ liệu hoặc cấu trúc database.

### Giai đoạn 2 – Thiết kế hệ thống mới
Chỉ thực hiện sau khi báo cáo khảo sát database được duyệt.
- Phân nhóm dữ liệu thành chức năng.
- Phân tích nghiệp vụ.
- Thiết kế kiến trúc hệ thống.
- Thiết kế module, menu, API và phân quyền.
- Đề xuất thay đổi database khi thật sự cần thiết.
- Xây dựng trên database development, không phát triển trực tiếp trên database gốc.

## 3. Database rules
Database gốc:
- Host được cấu hình qua biến môi trường.
- Database name: MiniERP.
- Không lưu username hoặc password trong source code và tài liệu.
- Không chạy lệnh ghi khi đang thực hiện audit.
- Không tự ý ALTER, DROP, TRUNCATE hoặc chạy migration.
- Không sửa database gốc khi chưa được phê duyệt.
- Mọi thử nghiệm phải thực hiện trên database sao chép.

## 4. Development rules
- Không biến mỗi bảng thành một màn hình CRUD.
- Không suy đoán nghiệp vụ chỉ từ tên bảng.
- Không tạo module trước khi xác định được quan hệ dữ liệu.
- Không tự tạo bảng hoặc cột khi chưa có tài liệu đề xuất.
- Không hard-code thông tin kết nối.
- Không bỏ qua transaction khi ghi nhiều bảng.
- Không để frontend truy cập database trực tiếp.
- Không đặt toàn bộ business logic trong controller.
- Mọi thay đổi database phải có migration và rollback.
- Mọi kết luận audit phải kèm bằng chứng.

## 5. Required workflow
Trước mỗi công việc:
1. Đọc cấu trúc và source liên quan.
2. Xác định bảng đọc và bảng ghi.
3. Trình bày hiện trạng.
4. Nêu phương án.
5. Chờ duyệt nếu thay đổi schema hoặc dữ liệu.
6. Thực hiện trên môi trường development.
7. Chạy kiểm thử.
8. Báo cáo file đã thay đổi và kết quả kiểm thử.

## 6. Prohibited actions
Không được tự động:
- Xóa dữ liệu.
- Sửa dữ liệu production.
- Đổi tên bảng hoặc cột.
- Xóa bảng hoặc cột.
- Chạy migration trên database gốc.
- Dùng cấu trúc dự án cũ làm mẫu mặc định.
- Ghi mật khẩu hoặc secret vào repository.
- Bỏ qua lỗi kiểm thử để hoàn thành task.

## 7. Documentation
Tài liệu database lưu tại:
- docs/database/

Tài liệu kiến trúc lưu tại:
- docs/architecture/

Các quyết định thiết kế lưu tại:
- docs/decisions/

Mỗi quyết định quan trọng phải ghi:
- Hiện trạng.
- Phương án lựa chọn.
- Lý do.
- Ảnh hưởng.
- Phương án rollback.
