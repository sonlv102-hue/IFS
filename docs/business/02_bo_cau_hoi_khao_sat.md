# Bộ Câu hỏi Khảo sát Nghiệp vụ — Doanh nghiệp Dệt-May

Cách dùng: in/mang theo từng mục khi làm việc với bộ phận tương ứng.
Ghi câu trả lời trực tiếp dưới mỗi câu hỏi. Câu nào không ai trả lời được → đánh dấu
**[Cần xác nhận nghiệp vụ]** và ghi vào mục 9.

---

## 1. Kinh doanh / Đơn hàng

1. Doanh nghiệp làm loại hình nào: CMT (gia công), FOB (mua NPL - bán TP), ODM, hàng nội địa, hay hỗn hợp? Tỷ trọng từng loại?
2. Một "đơn hàng" gồm những gì: khách, mã hàng (style), màu, size, số lượng theo ma trận màu-size, đơn giá, ngày giao?
3. Mã hàng do khách đặt tên hay doanh nghiệp tự đặt? Một mã hàng có tái sử dụng qua nhiều đơn không?
4. Đơn hàng có chia đợt giao (delivery/PO con) không? Có sửa đổi số lượng giữa chừng không?
5. Hiện theo dõi đơn hàng bằng công cụ gì? Ai nhập, ai xem?
6. Khách hàng chính là ai (nội địa/xuất khẩu)? Có cần song ngữ/đa tiền tệ không? (DB cũ có bút toán chênh lệch tỷ giá → nhiều khả năng có ngoại tệ)
7. Điểm đau lớn nhất của phòng KD hiện nay là gì?

## 2. Kế hoạch sản xuất & Định mức (BOM)

1. Định mức NPL lập theo cấp nào: mã hàng, mã hàng + màu, hay mã hàng + màu + size?
2. Ai lập định mức, ai duyệt? Định mức thay đổi trong quá trình sản xuất thì xử lý sao?
3. Có định mức phụ liệu (chỉ, cúc, nhãn, bao bì) tách riêng với nguyên liệu chính (vải) không?
4. Tỷ lệ hao hụt tính thế nào (% cố định, theo sơ đồ giác, theo thực tế)?
5. Kế hoạch sản xuất lập theo đơn vị nào: chuyền/ngày, tuần? Có cân đối năng lực chuyền không?
6. Một lệnh sản xuất ứng với: 1 đơn hàng? 1 mã hàng? 1 màu? Có gộp/tách lệnh không?
7. Điểm đau lớn nhất của kế hoạch hiện nay?

## 3. Mua hàng / Cung ứng NPL

1. Quy trình từ định mức → nhu cầu NPL → đặt mua diễn ra thế nào? Ai duyệt mua?
2. Với hàng CMT, NPL khách cấp: có theo dõi riêng NPL của khách không (không thuộc sở hữu doanh nghiệp)?
3. Vải mua theo đơn vị gì (mét, kg, cây/roll)? Có quy đổi đơn vị không? Có quản lý theo lot/màu nhuộm (dye lot) không?
4. Có theo dõi tiến độ về hàng của NCC so với kế hoạch sản xuất không?
5. Công nợ NCC hiện đối chiếu với kế toán thế nào?
6. Điểm đau lớn nhất của mua hàng?

## 4. Kho Nguyên phụ liệu

1. Có mấy kho vật lý? (DB mới chỉ có 1 kho "K01 - Kho công ty" dạng test — thực tế?)
2. Nhập kho NPL kiểm đếm thế nào, có kiểm vải (số mét thực tế vs hóa đơn) không?
3. Xuất NPL cho sản xuất theo lệnh sản xuất hay theo yêu cầu lẻ? Ai duyệt xuất?
4. Tồn kho hiện kiểm soát bằng gì? Kiểm kê bao lâu một lần, lệch xử lý sao?
5. NPL thừa sau đơn hàng xử lý thế nào (trả khách, nhập lại kho chung, thanh lý)?
6. Điểm đau lớn nhất của kho NPL?

## 5. Sản xuất / Chuyền may

1. Các công đoạn chính: cắt → may → hoàn thiện → KCS → đóng gói? Có thêu/in/giặt (nội bộ hay thuê ngoài)?
2. Theo dõi tiến độ ở cấp nào: bó/bundle, công đoạn, chuyền/ngày? Ghi nhận bằng gì (phiếu giấy, Excel, quét mã)?
3. Năng suất chuyền đo thế nào? Có mục tiêu/ngày không?
4. Hàng lỗi/sửa/loại ghi nhận thế nào? Tỷ lệ bao nhiêu?
5. Gia công ngoài (outsourcing) có không? Theo dõi giao - nhận với đơn vị gia công thế nào?
6. Điểm đau lớn nhất của sản xuất?

## 6. Kho Thành phẩm & Giao hàng

1. Nhập kho TP từ sản xuất ghi nhận theo gì (theo lệnh, theo ngày, theo packing)?
2. Đóng thùng/packing list lập thế nào (ma trận màu-size theo thùng)?
3. Xuất giao hàng: có chứng từ xuất khẩu (invoice, packing list, booking) không?
4. Có hàng tồn TP không giao được (thừa, lỗi) không? Xử lý sao?
5. Điểm đau lớn nhất của kho TP?

## 7. Kế toán & Giá thành (khớp nối với hệ thống hiện có)

1. Giá thành hiện tính theo đối tượng nào: đơn hàng, mã hàng, chuyền, hay chỉ tổng hợp toàn công ty?
2. Chi phí NPL, nhân công, sản xuất chung hiện tập hợp vào tài khoản nào? (đối chiếu `dmtk` 628 tài khoản)
3. 3 chi nhánh CN01/CN02/CN03 là gì (xưởng? cửa hàng? đơn vị hạch toán độc lập?)? Vai trò của từng `ma_dvcs`?
4. Sổ theo dõi hóa đơn (`cthhd` 60.611 dòng) đang phục vụ nghiệp vụ gì — kê khai thuế?
5. Doanh thu ghi nhận lúc nào (xuất hàng, xuất hóa đơn, khách nhận)?
6. Kế toán muốn phân hệ vận hành tự sinh bút toán nào đầu tiên (nhập mua → 152/331? xuất kho → 621? nhập TP → 155?)?

## 8. Hạ tầng & Người dùng

1. Bao nhiêu người sẽ dùng hệ thống, ở những vị trí nào? Xưởng có máy tính/mạng không?
2. Có nhu cầu dùng trên điện thoại/máy quét mã vạch ở kho và chuyền không?
3. Dữ liệu Excel lịch sử có cần import vào hệ thống mới không, từ năm nào?

## 9. Tổng hợp câu hỏi chưa có lời đáp

| # | Câu hỏi | Bộ phận | Người sẽ trả lời | Hạn |
|---|---------|---------|------------------|-----|
