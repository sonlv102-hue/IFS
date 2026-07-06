# 12.5. Bảng Ánh xạ Màn hình - API - Source Code - Database

Dưới đây là bảng ánh xạ chi tiết giữa các chức năng trên màn hình giao diện (chứng từ nghiệp vụ) và các đối tượng vật lý tương ứng trong cơ sở dữ liệu MiniERP.

## Bảng Ánh xạ nghiệp vụ chính

| Mã CT | Tên màn hình / Chứng từ | Bảng đọc (Read Views/Tables) | Bảng ghi (Write Tables) | Stored Procedure xử lý chính |
| :--- | :--- | :--- | :--- | :--- |
| **PK1** | Phiếu kế toán tổng hợp | `v_PH11`, `v_CT11`, `dmtk`, `dmkh` | `ph11`, `ct11`, `ct00`, `cthhd`, `ctnkc` | `GLCTPK1-CheckData` (Check)<br/>`GLCTPK1-Post` (Post)<br/>`GLCTPK1-PostCTHHD` (Track số) |
| **BN1** | Giấy báo nợ / Ủy nhiệm chi | `v_PH56`, `v_CT56`, `dmtk`, `dmkh` | `ph56`, `ct56`, `ct00`, `cthhd`, `ctnkc` | `CACTBN1-CheckData` (Check)<br/>`CACTPC1-Post` (Post)<br/>`CACTBN1-PostCTHHD` (Track số) |
| **BC1** | Giấy báo có / Thu tiền ngân hàng | `v_PH51`, `v_CT51`, `dmtk`, `dmkh` | `ph51`, `ct51`, `ct00`, `cthhd`, `ctnkc` | `CACTBC1-CheckData` (Check)<br/>`CACTPT1-Post` (Post)<br/>`CACTBC1-PostCTHHD` (Track số) |
| **PC1** | Phiếu chi tiền mặt tại quỹ | `v_PH46`, `v_CT46`, `dmtk`, `dmkh` | `ph46`, `ct46`, `ct00`, `cthhd`, `ctnkc` | `CACTPC1-CheckData` (Check)<br/>`CACTPC1-Post` (Post)<br/>`CACTPC1-PostCTHHD` (Track số) |
| **PT1** | Phiếu thu tiền mặt tại quỹ | `v_PH41`, `v_CT41`, `dmtk`, `dmkh` | `ph41`, `ct41`, `ct00`, `cthhd`, `ctnkc` | `CACTPT1-CheckData` (Check)<br/>`CACTPT1-Post` (Post)<br/>`CACTPT1-PostCTHHD` (Track số) |
| **PKK** | Phiếu kiểm kê kho | `v_PH17`, `v_CT17` | `ph17`, `ct17` | `INCTPKK-CheckData` (Check)<br/>`INCTPKK-Post` (Post) |
| **HDA** | Hóa đơn bán hàng | `v_PH81`, `v_CT81` | `ph81` (0 dòng), `ct81` (0 dòng) | `SOCTHDA-CheckData` / `SOCTHDA-Post` |
| **PXD** | Xuất kho vật tư | `v_PH84`, `v_CT84` | `ph84` (0 dòng), `ct84` (0 dòng) | `INCTPXD-CheckData` / `INCTPXD-Post` |
| **PNA** | Nhập kho mua hàng | `v_PH71`, `v_CT71` | `ph71` (0 dòng), `ct71` (0 dòng) | `POCTPNA-CheckData` / `POCTPNA-Post` |
| **HDM** | Đơn đặt hàng mua | `v_dmhdm`, `v_dmhdmct` | `dmhdm` (0 dòng), `dmhdmct` (0 dòng) | `PODMHDM-CheckData` / `PODMHDM-Post` |
| **LSX** | Lệnh sản xuất | `v_lsxph`, `v_lsxct` | `lsxph` (0 dòng), `lsxct` (0 dòng) | N/A (Tác động trực tiếp qua ứng dụng) |

## Ghi chú về luồng mã nguồn backend

1. **API/Controller:** Do hệ thống là kiến trúc độc lập và logic chủ yếu lưu trữ ở database, ứng dụng backend (Laravel hoặc ứng dụng cũ) đóng vai trò gọi trực tiếp các Stored Procedure của SQL Server.
2. **Quy trình Đọc dữ liệu (Read):** Dữ liệu hiển thị trên các màn hình danh sách (Index) hoặc xem chi tiết (Show) được đọc từ các View tương ứng (`v_PHxx` và `v_CTxx`) để đảm bảo tốc độ tối ưu và kết hợp sẵn thông tin tên khách hàng/nhà cung cấp.
3. **Quy trình Ghi dữ liệu (Write):** Các hành động Tạo mới (Create), Sửa (Update) sẽ thực hiện cập nhật trực tiếp vào hai bảng vật lý `phXX` và `ctXX`, sau đó gọi thủ tục `post_store` để kết xuất dữ liệu sang `ct00` (Sổ cái) và `cthhd` (Lịch sử sử dụng số chứng từ).
