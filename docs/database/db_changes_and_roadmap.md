# 6. Đề xuất Thay đổi Database & Kế hoạch Triển khai (Roadmap)

Tài liệu này đề xuất các điều chỉnh cấu trúc cơ sở dữ liệu cần thiết (trên môi trường phát triển) và lập kế hoạch triển khai chi tiết cho hệ thống MiniERP mới.

---

## 6.1. Thiết lập Môi trường Phát triển (Development Environment)

Để tuân thủ nguyên tắc an toàn dữ liệu, toàn bộ quá trình phát triển sẽ được thực hiện trên cơ sở dữ liệu sao chép:

- **Cơ sở dữ liệu gốc:** `MiniERP` (chỉ dùng để đối chiếu cấu trúc và kiểm chứng số liệu cũ).
- **Cơ sở dữ liệu phát triển:** `MiniERP_DEV` (sao chép nguyên trạng schema và dữ liệu từ database gốc).

### Quy trình khởi tạo môi trường DEV

1. Thực hiện sao lưu (Backup) database `MiniERP` thành tệp tin `.bak`.
2. Khôi phục (Restore) tệp `.bak` thành cơ sở dữ liệu mới mang tên `MiniERP_DEV`.
3. Kiểm tra đối chiếu số lượng bảng (754 bảng) và tổng số bản ghi trong các bảng giao dịch chính để đảm bảo đồng bộ 100%.
4. Cấu hình biến môi trường của backend phát triển trỏ tới `MiniERP_DEV`.

---

## 6.2. Đề xuất Thay đổi Cấu trúc Database (Schema Adjustments)

Các đề xuất dưới đây chỉ được thực hiện trên `MiniERP_DEV` sau khi được phê duyệt và được thực thi thông qua mã nguồn Migration:

| Mã | Bảng tác động | Hiện trạng | Thay đổi đề xuất | Lý do thay đổi | Ảnh hưởng dữ liệu cũ |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **DB-01** | `ph11`, `ph41`, `ph46`, `ph51`, `ph56` (Headers) | Thiếu khóa chính vật lý. Chỉ mục trên `stt_rec` là Non-Unique. | Khai báo `stt_rec` làm **Primary Key (Clustered)**. | Đảm bảo tính độc bản của chứng từ ở mức vật lý, tăng tốc độ truy vấn tìm kiếm đầu phiếu. | Không ảnh hưởng (vì dữ liệu hiện tại không có trùng lặp `stt_rec`). |
| **DB-02** | `ct11`, `ct41`, `ct46`, `ct51`, `ct56` (Details) | Thiếu khóa chính vật lý. | Khai báo khóa chính phức hợp: **Primary Key (stt_rec, stt_rec0)**. | Đảm bảo không xảy ra trùng lặp dòng chi tiết, tối ưu hóa join dữ liệu. | Không ảnh hưởng (dữ liệu cũ đã kiểm tra không có trùng phức hợp này). |
| **DB-03** | `ct00` (Sổ cái) | Không có khóa ngoại vật lý trỏ sang bảng danh mục. | Bổ sung các ràng buộc **Foreign Key** vật lý trỏ `tk` $\rightarrow$ `dmtk.tk` và `ma_kh` $\rightarrow$ `dmkh.ma_kh`. | Bảo vệ tính toàn vẹn tham chiếu, cấm xóa danh mục khi đã phát sinh hạch toán sổ cái. | Cần làm sạch 16 dòng có `tk IS NULL` bằng cách gán tài khoản mặc định trước khi bổ sung constraint. |
| **DB-04** | Tất cả các bảng | Không có cơ chế ghi nhận người dùng thao tác chi tiết. | Bổ sung các trường hệ thống: `created_by`, `created_at`, `updated_by`, `updated_at`. | Phục vụ ghi nhận vết thao tác trên từng chứng từ. | Gán giá trị mặc định (ví dụ: 'SYSTEM' và ngày hiện tại) cho dữ liệu cũ. |
| **DB-05** | `audit_logs` | Chưa tồn tại bảng này. | **Tạo mới** bảng `audit_logs` trên `MiniERP_DEV` để lưu vết thao tác người dùng. | Theo dõi và giám sát an toàn thông tin hệ thống. | Không ảnh hưởng. |

---

## 6.3. Kế hoạch Triển khai & Ước lượng Thời gian (Roadmap)

Kế hoạch phát triển được chia làm 4 giai đoạn nối tiếp:

```mermaid
gantt
    title Kế hoạch Triển khai Dự án MiniERP mới
    dateFormat  YYYY-MM-DD
    section Giai đoạn 1: Nền tảng
    Thiết lập môi trường DEV & Git     :active, p1, 2026-07-06, 3d
    Xây dựng Auth, RBAC & Core UI layout : p2, after p1, 5d
    Xây dựng module Audit Logs & Error   : p3, after p2, 3d
    section Giai đoạn 2: Danh mục gốc
    Mô-đun Danh mục tài khoản (dmtk)     : p4, after p3, 4d
    Mô-đun Khách hàng & Đối tác (dmkh)   : p5, after p4, 4d
    Mô-đun Quyển số & Cấu hình hạch toán : p6, after p5, 3d
    section Giai đoạn 3: Nghiệp vụ
    Mô-đun Phiếu Kế toán (PK1)          : p7, after p6, 6d
    Mô-đun Thu Chi Tiền mặt (PT1, PC1)   : p8, after p7, 5d
    Mô-đun Thu Chi Ngân hàng (BC1, BN1)  : p9, after p8, 5d
    section Giai đoạn 4: Tra cứu & Báo cáo
    Tra cứu Nhật ký chung & Hóa đơn      : p10, after p9, 4d
    Báo cáo Sổ quỹ, Sổ ngân hàng & Công nợ: p11, after p10, 6d
    Bảng Cân đối tài khoản phát sinh     : p12, after p11, 4d
```

### Ước lượng chi tiết thời gian (Timeline & Effort)

1. **Giai đoạn 1: Thiết lập & Nền tảng (11 ngày làm việc)**
   - Setup môi trường DEV, Git branch rules, CI/CD pipeline thô: 3 ngày.
   - Core Backend (Auth, JWT, Middlewares phân quyền) & Core Frontend (Layout, SideBar, Dynamic Menu): 5 ngày.
   - Global Exception Handling, Standard Responses, Audit logging module: 3 ngày.
2. **Giai đoạn 2: Danh mục gốc (11 ngày làm việc)**
   - Quản lý tài khoản kế toán (`dmtk`): 4 ngày.
   - Quản lý Khách hàng / Đối tác (`dmkh`): 4 ngày.
   - Quyển số chứng từ (`dmqs`) & danh mục loại nhập xuất (`dmnx`): 3 ngày.
3. **Giai đoạn 3: Nghiệp vụ giao dịch (16 ngày làm việc)**
   - Nghiệp vụ Phiếu kế toán (`PK1`): 6 ngày (phức tạp vì phải xử lý định khoản nhiều dòng cân đối Nợ/Có).
   - Nghiệp vụ Thu Chi Tiền mặt (`PT1`, `PC1`): 5 ngày (bao gồm in phiếu).
   - Nghiệp vụ Thu Chi Ngân hàng (`BC1`, `BN1`): 5 ngày (bao gồm in Ủy nhiệm chi).
4. **Giai đoạn 4: Tra cứu & Báo cáo tài chính (14 ngày làm việc)**
   - Tra cứu Nhật ký chung, Sổ theo dõi hóa đơn: 4 ngày.
   - Sổ quỹ tiền mặt, Sổ tiền gửi ngân hàng, Sổ chi tiết công nợ khách hàng: 6 ngày.
   - Bảng cân đối phát sinh tài khoản kế toán: 4 ngày.

**Tổng thời gian phát triển dự kiến:** **52 ngày làm việc** (~2.5 tháng phát triển của 1 Developer/AI team).
