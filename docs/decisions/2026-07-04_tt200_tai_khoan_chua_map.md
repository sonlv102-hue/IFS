# Cần xác nhận nghiệp vụ: 18 tài khoản tự mở chưa được phân loại vào chỉ tiêu TT200

- **Ngày ghi nhận:** 2026-07-04
- **Trạng thái:** CHỜ KẾ TOÁN TRƯỞNG QUYẾT ĐỊNH
- **Ảnh hưởng:** Bảng cân đối kế toán B01-DN lệch TS − NV đúng bằng tổng các tài khoản này
  (tại 31/12/2025: 583.232.229.516đ; tại 30/06/2026: 490.637.966.717đ). Hệ thống hiển thị
  cảnh báo và danh sách minh bạch trên báo cáo thay vì tự đoán chỉ tiêu.

## Hiện trạng

Bộ máy báo cáo TT200 (`src/services/tt200Service.js`) dùng mẫu chỉ tiêu `GLTCB2004` trong
bảng `dmmaubcct` của chính doanh nghiệp. Các tài khoản dưới đây có số dư nhưng không khớp
tiền tố `tk` của bất kỳ dòng chỉ tiêu nào trong mẫu (số dư ròng Nợ−Có tại đầu năm 2026):

| Tài khoản | Số dư ròng (Nợ−Có) | Nghi vấn bản chất (CHƯA xác nhận) |
|---|---|---|
| 34115 | -164.283.813.931 | Vay ngân hàng UOB — ngắn hạn hay dài hạn? |
| 34112 | -159.135.577.089 | Vay ngân hàng VTB — ngắn hạn hay dài hạn? |
| 2294  | -111.420.471.134 | Dự phòng giảm giá hàng tồn kho? (chỉ tiêu 149) |
| 33143 | -72.983.404.209  | Phải trả BPHKEUR (Best Pacific HK, EUR)? |
| 3524  | -30.762.355.603  | Dự phòng phải trả khác? |
| 33132 | -22.391.909.158  | ? |
| 33153 | -14.172.928.123  | ? |
| 131UT02 | -12.580.451.627 | Công nợ ủy thác? |
| 33142 | -11.886.758.503  | ? |
| 331UT02 | +10.084.547.878 | Công nợ ủy thác? |
| 331UT04 | +6.354.661.825  | |
| 331UT03 | +1.624.275.355  | |
| 33888 | -1.539.261.332   | |
| 131UT04 | -1.265.299.935  | |
| 331UT07 | +591.085.919    | |
| 141   | +504.000.000     | Tạm ứng ghi ở tài khoản tổng (mẫu chỉ nhận 1411) |
| 13888 | +31.430.123      | |
| 13889 | +29              | |

## Phương án đề xuất

Kế toán trưởng xác nhận từng tài khoản thuộc chỉ tiêu nào (mã số B01), sau đó có 2 cách thực hiện:
1. **(Khuyến nghị)** Bổ sung dòng chỉ tiêu chi tiết vào `dmmaubcct` trên `MinERP_DEV`
   (có script migration + rollback, trình duyệt trước khi chạy).
2. Bổ sung bảng mapping riêng của hệ thống mới (không đụng dữ liệu mẫu gốc).

## Phương án rollback

Không map thì báo cáo vẫn chạy, chênh lệch được hiển thị minh bạch kèm danh sách này.
