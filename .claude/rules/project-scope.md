# Project Scope Rules

## 1. Project Identity

- MiniERP là một dự án mới hoàn toàn, độc lập và không liên quan đến các mã nguồn, kiến trúc hoặc thiết kế của hệ thống cũ.
- Tuyệt đối không đối chiếu, so sánh hoặc áp dụng các cấu trúc module, luồng nghiệp vụ từ các hệ thống kế toán khác trừ khi có yêu cầu bằng văn bản được duyệt từ người phụ trách dự án.

## 2. Dữ liệu thực tế là tiêu chuẩn tối cao

- Mọi nghiên cứu, đề xuất và thiết kế đều phải bắt nguồn từ:
  - Cấu trúc cơ sở dữ liệu `MiniERP` hiện tại (tables, views, stored procedures).
  - Dữ liệu thực tế đang lưu trữ trong database.
  - Các tài liệu đặc tả được kiểm chứng trực tiếp.
- Không suy đoán nghiệp vụ hoặc chức năng của bảng chỉ dựa trên tên gọi viết tắt của bảng. Mọi kết luận đều phải có bằng chứng từ dữ liệu hoặc Stored Procedure đi kèm.
