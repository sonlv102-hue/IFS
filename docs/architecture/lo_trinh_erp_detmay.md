# Lộ trình phát triển ERP Vận hành Dệt-May (Hướng B)

Trạng thái: **KHUNG DỰ KIẾN** — thứ tự và phạm vi module sẽ được chốt lại sau khi có
báo cáo khảo sát nghiệp vụ. Mọi mục đánh dấu [Cần xác nhận nghiệp vụ] chưa được phép code.

## 0. Nguyên tắc kiến trúc

- Kế toán đã xây (auth/RBAC, chứng từ, ghi sổ kép `ct00`, báo cáo) là **lõi tài chính**, giữ nguyên.
- Phân hệ vận hành thiết kế **schema mới** (không tái sử dụng bảng trống `ph71/ph81/ph84/lsx*`
  của phần mềm cũ), đặt trong schema/tiền tố riêng, có khóa chính - khóa ngoại vật lý,
  trường audit (created_by/at, updated_by/at) ngay từ đầu.
- Mỗi nghiệp vụ vận hành khi hoàn tất sinh **bút toán tự động** đẩy vào lõi kế toán
  qua service (một transaction xuyên suốt).
- Toàn bộ phát triển trên `MinERP_DEV`; thay đổi schema qua migration + rollback.
- Hỗ trợ đa đơn vị (`ma_dvcs`: CTY, CN01-03) xuyên suốt từ master data đến báo cáo.

## 1. Giai đoạn B0 — Khảo sát nghiệp vụ & nền tảng (chặn các giai đoạn sau)

- Thực hiện `docs/business/01_ke_hoach_khao_sat_nghiep_vu.md` (~3 tuần).
- Tạo `MinERP_DEV` từ backup MinERP (chờ phê duyệt quy trình).
- Trỏ hệ thống kế toán hiện có sang `MinERP_DEV`, bổ sung chiều `ma_dvcs`,
  kiểm tra hiệu năng với sổ cái 329 nghìn dòng.
- Đầu ra: Báo cáo khảo sát nghiệp vụ được duyệt + hệ kế toán chạy trên dữ liệu thật.

## 2. Giai đoạn B1 — Master data ngành may

Xương sống của mọi phân hệ sau. Thiết kế phải được duyệt trước khi code.

- Mã hàng (style) - màu - size và ma trận SKU. [Cần xác nhận nghiệp vụ: cấp định danh]
- Đơn hàng khách / PO, đợt giao. [Cần xác nhận: FOB/CMT, ngoại tệ]
- Danh mục NPL (vải, phụ liệu) + đơn vị tính + quy đổi. [Cần xác nhận: dye lot]
- Định mức BOM theo mã hàng. [Cần xác nhận: cấp màu/size, hao hụt]
- Kho, chuyền/tổ sản xuất, công đoạn.
- Liên kết master data kế toán sẵn có: khách hàng/NCC (`dmkh` 1.869), tài khoản (`dmtk`).

## 3. Giai đoạn B2 — Chuỗi cung ứng NPL

- Cân đối nhu cầu NPL từ đơn hàng × BOM.
- Đơn mua NPL, theo dõi về hàng; nhập kho NPL (kiểm vải). → Bút toán 152/331.
- Xuất NPL theo lệnh sản xuất. → Bút toán 621/152. [Cần xác nhận: NPL khách cấp với hàng CMT]
- Tồn kho NPL theo lot/kho/đơn hàng; kiểm kê.

## 4. Giai đoạn B3 — Sản xuất

- Lệnh sản xuất từ đơn hàng; phân bổ chuyền.
- Theo dõi tiến độ công đoạn (cắt/may/hoàn thiện/KCS). [Cần xác nhận: cấp bundle hay chuyền/ngày]
- Ghi nhận hàng lỗi, năng suất chuyền; gia công ngoài nếu có.

## 5. Giai đoạn B4 — Thành phẩm, giao hàng & doanh thu

- Nhập kho TP từ sản xuất. → Bút toán 155/154.
- Packing list ma trận màu-size; xuất giao hàng. → Bút toán 632/155, 131/511.
- Đối chiếu với sổ theo dõi hóa đơn hiện có (`cthhd`).

## 6. Giai đoạn B5 — Giá thành & báo cáo điều hành

- Tập hợp chi phí theo đối tượng [Cần xác nhận: đơn hàng hay mã hàng].
- Phân bổ nhân công + sản xuất chung; tính giá thành, giá vốn.
- Dashboard điều hành: tiến độ đơn hàng, tồn NPL/TP, lãi lỗ theo đơn hàng.

## 7. Điểm quyết định còn mở

| # | Quyết định | Chờ đầu vào từ |
| --- | ----------- | ---------------- |
| 1 | Thứ tự ưu tiên B2/B3 (kho trước hay tiến độ trước) | Xếp hạng "điểm đau" trong khảo sát |
| 2 | Phạm vi lương sản phẩm | Câu hỏi mục 8 bộ khảo sát |
| 3 | Import dữ liệu Excel lịch sử | Kiểm kê nguồn dữ liệu |
| 4 | Tech stack frontend cho màn hình vận hành (app.js hiện 2.156 dòng vanilla JS khó mở rộng) | Quyết định kỹ thuật riêng, trình duyệt sau B0 |
