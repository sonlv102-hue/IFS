# 12.2. Sơ đồ Quan hệ Dữ liệu (ERD) đầy đủ

Dưới đây là sơ đồ quan hệ thực thể (ERD) thể hiện cấu trúc thực tế của cơ sở dữ liệu MiniERP.
Do hệ thống **không sử dụng khóa ngoại vật lý (physical foreign keys)** để ràng buộc ở mức database, toàn bộ các quan hệ dưới đây đều là **quan hệ logic (logical relationships)** được duy trì và xử lý thông qua logic của ứng dụng (Stored Procedures, Triggers, và Code nghiệp vụ).

## 1. Sơ đồ ERD Tổng thể (Mermaid Diagram)

```mermaid
erDiagram
    dmtk {
        varchar tk PK "Mã tài khoản"
        varchar ten_tk "Tên tài khoản"
        varchar tk_me FK "Tài khoản mẹ"
        int bac_tk "Bậc tài khoản"
        int loai_tk "Loại tài khoản"
    }

    dmkh {
        varchar ma_kh PK "Mã khách hàng/NCC"
        varchar ten_kh "Tên khách hàng"
        varchar ma_so_thue "Mã số thuế"
        varchar dia_chi "Địa chỉ"
        varchar dien_thoai "Điện thoại"
        int kh_yn "Là khách hàng (1/0)"
        int cc_yn "Là NCC (1/0)"
        int nvbp_yn "Là nhân viên (1/0)"
    }

    dmqs {
        varchar ma_qs PK "Mã quyển số"
        varchar ten_qs "Tên quyển số"
        varchar ma_ct "Mã chứng từ"
        int so_linh "Số hiện tại"
    }

    dmqssoct {
        varchar ma_qs FK "Mã quyển số"
        varchar so_ct "Số chứng từ"
        varchar stt_rec "Mã giao dịch"
    }

    cthhd {
        varchar stt_rec PK, FK "Mã giao dịch"
        varchar ma_ct "Mã chứng từ"
        varchar ma_qs FK "Mã quyển số"
        varchar so_ct "Số chứng từ"
        int tt_huy "Trạng thái hủy (1/2)"
    }

    ct00 {
        varchar stt_rec PK, FK "Mã giao dịch"
        varchar ma_ct "Mã chứng từ"
        datetime ngay_ct "Ngày chứng từ"
        varchar so_ct "Số chứng từ"
        varchar tk FK "Tài khoản hạch toán"
        numeric ps_no "Phát sinh Nợ"
        numeric ps_co "Phát sinh Có"
        varchar ma_kh FK "Mã đối tượng"
        varchar dien_giai0 "Diễn giải"
    }

    ph11_PK1 {
        varchar stt_rec PK "Mã giao dịch"
        varchar ma_ct "PK1"
        varchar so_ct "Số chứng từ"
        datetime ngay_ct "Ngày chứng từ"
        numeric t_tien "Tổng tiền"
    }

    ct11_PK1 {
        varchar stt_rec FK "Mã giao dịch"
        varchar stt_rec0 PK "Số dòng"
        varchar tk_i FK "Tài khoản chi tiết"
        numeric ps_no "Phát sinh Nợ"
        numeric ps_co "Phát sinh Có"
        varchar ma_kh_i FK "Mã đối tượng"
        varchar dien_giaii "Diễn giải dòng"
    }

    ph56_BN1 {
        varchar stt_rec PK "Mã giao dịch"
        varchar ma_ct "BN1"
        varchar so_ct "Số chứng từ"
        datetime ngay_ct "Ngày chứng từ"
        varchar ma_kh FK "Mã đối tượng"
        numeric t_tien "Tổng tiền"
    }

    ct56_BN1 {
        varchar stt_rec FK "Mã giao dịch"
        varchar stt_rec0 PK "Số dòng"
        varchar tk_i FK "Tài khoản chi tiết"
        numeric tien "Số tiền"
        varchar ma_kh_i FK "Mã đối tượng"
        varchar dien_giaii "Diễn giải"
    }

    ph46_PC1 {
        varchar stt_rec PK "Mã giao dịch"
        varchar ma_ct "PC1"
        varchar so_ct "Số chứng từ"
        datetime ngay_ct "Ngày chứng từ"
        varchar ma_kh FK "Mã đối tượng"
        numeric t_tien "Tổng tiền"
    }

    ct46_PC1 {
        varchar stt_rec FK "Mã giao dịch"
        varchar stt_rec0 PK "Số dòng"
        varchar tk_i FK "Tài khoản chi tiết"
        numeric tien "Số tiền"
        varchar ma_kh_i FK "Mã đối tượng"
        varchar dien_giaii "Diễn giải"
    }

    dmtk ||--o{ dmtk : "tk_me -> tk (Tự liên kết)"
    dmtk ||--o{ ct00 : "Ghi sổ tài khoản"
    dmtk ||--o{ ct11_PK1 : "Hạch toán Nợ/Có"
    dmtk ||--o{ ct56_BN1 : "Tài khoản đối ứng"
    dmtk ||--o{ ct46_PC1 : "Tài khoản đối ứng"

    dmkh ||--o{ ct00 : "Theo dõi công nợ"
    dmkh ||--o{ ct11_PK1 : "Chi tiết đối tượng"
    dmkh ||--o{ ph56_BN1 : "Người nhận tiền"
    dmkh ||--o{ ct56_BN1 : "Chi tiết đối tượng chi"
    dmkh ||--o{ ph46_PC1 : "Người nhận tiền"
    dmkh ||--o{ ct46_PC1 : "Chi tiết đối tượng chi"

    dmqs ||--o{ dmqssoct : "Lịch sử cấp số"
    dmqs ||--o{ cthhd : "Sử dụng số"

    ph11_PK1 ||--|{ ct11_PK1 : "Header - Detail"
    ph56_BN1 ||--|{ ct56_BN1 : "Header - Detail"
    ph46_PC1 ||--|{ ct46_PC1 : "Header - Detail"

    ph11_PK1 ||--o{ ct00 : "Ghi sổ cái"
    ph56_BN1 ||--o{ ct00 : "Ghi sổ cái"
    ph46_PC1 ||--o{ ct00 : "Ghi sổ cái"

    ph11_PK1 ||--o{ cthhd : "Đăng ký số chứng từ"
    ph56_BN1 ||--o{ cthhd : "Đăng ký số chứng từ"
    ph46_PC1 ||--o{ cthhd : "Đăng ký số chứng từ"
```

## 2. Mô tả Quan hệ logic chính

1. **Quan hệ Header - Detail (Một - Nhiều):**
   - Được liên kết qua trường `stt_rec` (String, 11 ký tự).
   - Ví dụ: `ph11` liên kết với `ct11` qua `stt_rec`. Mỗi chứng từ có 1 dòng header và N dòng chi tiết.
2. **Quan hệ Chứng từ - Sổ cái `ct00` (Một - Nhiều):**
   - Mọi chứng từ sau khi được duyệt (post) sẽ ghi các dòng hạch toán kế toán kép vào `ct00` (Sổ cái chi tiết).
   - Liên kết qua `stt_rec` và phân biệt loại chứng từ qua `ma_ct` (e.g. `PK1`, `PC1`, `BN1`).
3. **Quan hệ Giao dịch - Danh mục đối tượng (Nhiều - Một):**
   - Trường `ma_kh` hoặc `ma_kh_i` trong các bảng giao dịch liên kết với `dmkh.ma_kh` để xác định khách hàng, nhà cung cấp hoặc nhân viên liên quan.
4. **Quan hệ Giao dịch - Danh mục tài khoản (Nhiều - Một):**
   - Trường `tk` (hoặc `tk_i`) liên kết với `dmtk.tk` để xác định tài khoản hạch toán.
5. **Quan hệ Tự tham chiếu (Self-reference):**
   - Bảng `dmtk` tự liên kết từ cột `tk_me` (Tài khoản mẹ) đến cột `tk` (Tài khoản) để tạo cấu trúc cây tài khoản kế toán nhiều cấp (bậc 1, bậc 2, bậc 3...).
