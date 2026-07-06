# Kế hoạch Khảo sát Nghiệp vụ Vận hành Dệt-May

Mục tiêu: thu thập đủ đầu vào để thiết kế master data và các phân hệ vận hành.
Nguyên tắc: mọi kết luận thiết kế phải có nguồn từ khảo sát này hoặc từ dữ liệu thực tế,
không suy đoán. Nội dung chưa rõ phải đánh dấu **[Cần xác nhận nghiệp vụ]**.

## 1. Phạm vi và đối tượng khảo sát

| # | Bộ phận | Người cần phỏng vấn | Đầu ra chính |
| --- | --------- | --------------------- | -------------- |
| 1 | Kinh doanh / Đơn hàng | Trưởng phòng KD, nhân viên theo dõi đơn | Quy trình nhận đơn (FOB/CMT/nội địa?), cấu trúc mã hàng - size - màu, cách báo giá |
| 2 | Kế hoạch sản xuất | Trưởng phòng kế hoạch | Cách lập kế hoạch, đơn vị lập kế hoạch (đơn hàng/mã hàng/chuyền), định mức NPL (BOM) |
| 3 | Mua hàng / Cung ứng | Nhân viên mua NPL | Quy trình mua NPL, cân đối NPL theo đơn hàng, theo dõi nhà cung cấp |
| 4 | Kho nguyên phụ liệu | Thủ kho NPL | Nhập - xuất - tồn NPL, đơn vị tính, quy đổi, kiểm kê, cách cấp phát theo lệnh sản xuất |
| 5 | Sản xuất / Chuyền may | Quản đốc, tổ trưởng chuyền | Lệnh sản xuất, theo dõi tiến độ (bán thành phẩm, công đoạn), năng suất, hàng lỗi |
| 6 | Kho thành phẩm | Thủ kho TP | Nhập TP từ sản xuất, đóng gói (packing list), xuất giao hàng |
| 7 | Kế toán | Kế toán trưởng | Giá thành hiện tính thế nào, kỳ tính giá, đối tượng tập hợp chi phí, điểm khớp nối với hệ thống kế toán hiện có |
| 8 | Nhân sự / Tiền lương (nếu trong phạm vi) | Phụ trách lương | Lương sản phẩm theo công đoạn? Chấm công? |

## 2. Kiểm kê nguồn dữ liệu hiện có (bắt buộc)

Với mỗi bộ phận, lập bảng kiểm kê **file Excel / phần mềm / sổ tay** đang dùng:

| Tên file/công cụ | Bộ phận giữ | Nội dung | Tần suất cập nhật | Cột/trường chính | Có thể dùng làm dữ liệu mẫu? |
|---|---|---|---|---|---|

Đây là "database thật" của phần vận hành — quan trọng hơn các bảng trống trong SQL Server.
Cần xin bản sao (đã che thông tin nhạy cảm nếu cần) để phân tích cấu trúc.

## 3. Lịch khảo sát đề xuất

- Tuần 1: Bộ phận 1-2-3 (đầu vào: đơn hàng → kế hoạch → mua NPL).
- Tuần 2: Bộ phận 4-5-6 (dòng chảy vật tư: kho NPL → chuyền → kho TP).
- Tuần 3: Bộ phận 7 (giá thành + khớp nối kế toán); tổng hợp, viết báo cáo khảo sát nghiệp vụ.
- Đầu ra cuối: `docs/business/03_bao_cao_khao_sat_nghiep_vu.md` — trình duyệt trước khi thiết kế.

## 4. Tiêu chí hoàn thành khảo sát

1. Vẽ được sơ đồ luồng nghiệp vụ end-to-end: Đơn hàng → NPL → Sản xuất → Thành phẩm → Giao hàng → Doanh thu/Giá thành.
2. Chốt được cấu trúc mã hàng (style) - màu - size và quan hệ với đơn hàng/PO.
3. Chốt được định mức (BOM) lập ở cấp nào, ai duyệt, thay đổi thế nào.
4. Liệt kê được toàn bộ file Excel đang thay thế hệ thống, kèm mẫu thật.
5. Xếp hạng được "điểm đau" theo mức thiệt hại/tần suất — làm căn cứ chọn module ưu tiên.
6. Danh sách câu hỏi chưa trả lời được → chuyển vào `docs/decisions/` chờ xác nhận.
