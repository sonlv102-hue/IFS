# Coding Standards Rules

## 1. Nguyên tắc thiết kế hệ thống

- **Không thiết kế CRUD máy móc:** Không tự động biến mỗi bảng cơ sở dữ liệu thành một màn hình CRUD. Thiết kế phải hướng tới quy trình nghiệp vụ thực tế của người dùng.
- **Không tự tạo bảng/cột tùy ý:** Không tự ý tạo thêm bảng hay cột mới trong database khi chưa có tài liệu đề xuất thiết kế được phê duyệt.
- **Không đặt logic ở Controller:** Không nhồi nhét toàn bộ logic nghiệp vụ (business logic) vào Controller của ứng dụng. Cần tách biệt service layer, repository layer hoặc module xử lý riêng.
- **Không cho Frontend truy cập trực tiếp DB:** Frontend chỉ giao tiếp qua RESTful API, GraphQL hoặc các cổng API Gateway bảo mật, không kết nối trực tiếp database.

## 2. Quy tắc lập trình & An toàn giao dịch

- **Bắt buộc sử dụng Transaction:** Khi thực hiện ghi dữ liệu trên nhiều bảng liên quan trong cùng một nghiệp vụ, bắt buộc phải sử dụng database transaction để đảm bảo tính toàn vẹn (ACID), tránh hiện tượng ghi nửa vời.
- **Không hard-code thông tin kết nối:** Toàn bộ thông tin host, port, database, username, password phải được đọc từ biến môi trường (`.env`).
- **Thay đổi schema phải có Migration:** Mọi thay đổi cấu trúc database phải được thực hiện thông qua mã nguồn Migration và phải viết kèm phương án rollback (hủy thay đổi) tương ứng.
- **Bằng chứng kiểm toán:** Mọi kết luận khảo sát, lỗi, hay đề xuất tối ưu hóa cấu trúc đều phải đi kèm bằng chứng cụ thể (dòng lệnh SQL, kết quả truy vấn, execution plan).
