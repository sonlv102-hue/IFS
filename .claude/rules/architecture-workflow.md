# Architecture & Workflow Rules

## Quy trình làm việc bắt buộc trước mỗi task phát triển:
1. **Đọc cấu trúc & mã nguồn liên quan:** Khảo sát kỹ lưỡng các đối tượng database hoặc mã nguồn liên quan trực tiếp đến task.
2. **Xác định luồng đọc/ghi:** Làm rõ bảng nào sẽ đọc dữ liệu (Read) và bảng nào sẽ ghi/cập nhật dữ liệu (Write).
3. **Trình bày hiện trạng:** Mô tả rõ trạng thái hiện tại trước khi thay đổi.
4. **Đề xuất phương án:** Trình bày chi tiết giải pháp kỹ thuật đề xuất.
5. **Chờ phê duyệt:** Dừng lại lấy ý kiến và phê duyệt của người phụ trách nếu thay đổi schema hoặc cập nhật dữ liệu.
6. **Thực hiện trên DEV:** Chỉ viết code và chạy thử nghiệm trên môi trường Development (`MiniERP_DEV`), tuyệt đối không làm việc trên database gốc.
7. **Kiểm thử đầy đủ:** Chạy các bài test tự động hoặc xác minh thủ công kết quả.
8. **Báo cáo kết quả:** Lập danh sách các file thay đổi và kết quả kiểm thử trước khi kết thúc task.
