# 2. Bản đồ Database sang Nhóm Chức năng Nghiệp vụ mới

Tài liệu này ánh xạ chi tiết các bảng vật lý trong cơ sở dữ liệu `MiniERP` hiện tại sang các mô-đun chức năng nghiệp vụ của hệ thống mới.

---

## 2.1. Bảng Ánh xạ Tổng quan

| Nhóm chức năng | Bảng chính | Bảng liên quan | Loại dữ liệu | Chức năng dự kiến |
| :--- | :--- | :--- | :--- | :--- |
| **Hệ thống & Cấu hình** | `Options`, `sysvar` | `userlogs`, `tblDDLEventLog` | Cấu hình & Lịch sử | Quản trị thiết lập hệ thống, ghi nhật ký hoạt động DDL và người dùng. |
| **Quyển chứng từ** | `dmqs` | `dmqssoct`, `dmuserqs` | Cấu hình & Lịch sử | Quản lý quyển số chứng từ, cấp phát số chứng từ tự động cho người dùng. |
| **Danh mục Tài khoản** | `dmtk` | | Danh mục | Quản lý hệ thống tài khoản kế toán doanh nghiệp (Chart of Accounts). |
| **Danh mục Khách hàng** | `dmkh` | | Danh mục | Quản lý danh bạ Khách hàng, Nhà cung cấp, Đối tác và Nhân viên nội bộ. |
| **Phân hệ Phiếu Kế toán** | `ph11` | `ct11`, `x_ph11`, `x_ct11` | Đầu & Chi tiết | Lập, kiểm tra, sửa đổi và ghi sổ các Phiếu kế toán tổng hợp (`PK1`). |
| **Phân hệ Thu/Chi Ngân hàng** | `ph51` (Thu NH), `ph56` (Chi NH) | `ct51`, `ct56`, `x_ph51`, `x_ct51`, `x_ph56`, `x_ct56` | Đầu & Chi tiết | Quản lý Giấy báo có (`BC1`) và Giấy báo nợ / UNC (`BN1`) tiền gửi ngân hàng. |
| **Phân hệ Thu/Chi Tiền mặt** | `ph41` (Thu TM), `ph46` (Chi TM) | `ct41`, `ct46`, `x_ph41`, `x_ct41`, `x_ph46`, `x_ct46` | Đầu & Chi tiết | Quản lý Phiếu thu (`PT1`) và Phiếu chi (`PC1`) tiền mặt tại quỹ. |
| **Sổ cái Tổng hợp** | `ct00` | `ct00history`, `ctnkc`, `cthhd` | Ghi sổ trung tâm | Lưu trữ bút toán kế toán kép, tra cứu sổ cái chi tiết, nhật ký chung và trạng thái hóa đơn. |

---

## 2.2. Đặc tả Nghiệp vụ chi tiết

### 1. Nghiệp vụ: Quản lý Hệ thống Tài khoản Kế toán

- **Mục đích:** Khai báo, chỉnh sửa hệ thống tài khoản kế toán dùng làm gốc định khoản cho tất cả các giao dịch phát sinh.
- **Người dùng dự kiến:** Kế toán trưởng, Quản trị hệ thống.
- **Bảng đọc (Read):** `dmtk`
- **Bảng ghi (Write):** `dmtk`
- **Bảng được cập nhật gián tiếp:** Không có.
- **Trạng thái dữ liệu:** Hoạt động (`status = '1'`), Ngừng hoạt động (`status = '0'`).
- **Điều kiện tạo:** Tài khoản mẹ (`tk_me`) phải tồn tại trong `dmtk` (trừ tài khoản cấp 1). Mã tài khoản (`tk`) phải là duy nhất.
- **Điều kiện sửa:** Cho phép sửa tên tài khoản. Không cho phép sửa mã tài khoản (`tk`) nếu tài khoản đó đã phát sinh giao dịch trong bảng hạch toán `ct00`.
- **Điều kiện hủy/xóa:** Không cho phép xóa (hard delete) tài khoản đã phát sinh giao dịch trong `ct00` hoặc tài khoản đang là tài khoản mẹ của tài khoản khác. Ưu tiên chuyển trạng thái sang ngừng sử dụng.
- **Dữ liệu tổng hợp:** Tính toán tổng số phát sinh Nợ, phát sinh Có của các tài khoản con để cộng dồn lên tài khoản mẹ khi kết xuất Báo cáo tài chính.

### 2. Nghiệp vụ: Danh mục Khách hàng & Đối tác

- **Mục đích:** Quản lý thông tin khách hàng, nhà cung cấp để theo dõi công nợ chi tiết (Sub-ledger).
- **Người dùng dự kiến:** Kế toán công nợ, Kế toán tổng hợp.
- **Bảng đọc (Read):** `dmkh`
- **Bảng ghi (Write):** `dmkh`
- **Bảng được cập nhật gián tiếp:** Không có.
- **Trạng thái dữ liệu:** Hoạt động (`status = '1'`), Ngừng hoạt động (`status = '0'`).
- **Điều kiện tạo:** Mã khách hàng (`ma_kh`) phải là duy nhất và định dạng theo quy tắc phân loại (NCC, Khách hàng, Nhân viên).
- **Điều kiện sửa:** Không cho phép sửa `ma_kh` nếu đã phát sinh giao dịch trong `ct00` hoặc các bảng chi tiết chứng từ.
- **Điều kiện hủy/xóa:** Không cho phép xóa nếu đã có phát sinh giao dịch. Chỉ chuyển trạng thái ngừng hoạt động.

### 3. Nghiệp vụ: Phiếu Kế toán Tổng hợp (`PK1`)

- **Mục đích:** Lập các bút toán điều chỉnh kế toán, phân bổ chi phí, khấu hao và khóa sổ cuối kỳ.
- **Người dùng dự kiến:** Kế toán tổng hợp, Kế toán trưởng.
- **Bảng đọc (Read):** `ph11`, `ct11`, `v_PH11`, `v_CT11`, `dmtk`, `dmkh`
- **Bảng ghi (Write):** `ph11` (Header), `ct11` (Detail)
- **Bảng được cập nhật gián tiếp:** `ct00` (Sổ cái), `ct00history` (khi xóa), `cthhd` (Theo dõi số), `ctnkc` (Nhật ký chung).
- **Trạng thái dữ liệu:** Bản nháp (`status = '0'`), Đã ghi sổ/Posted (`status = '2'`).
- **Điều kiện tạo:** Quyển số chứng từ còn hiệu lực, số chứng từ không trùng lặp, định khoản Nợ/Có phải cân đối tổng tiền. Các tài khoản và khách hàng phải tồn tại và đang hoạt động.
- **Điều kiện sửa:** Chỉ cho phép sửa khi chứng từ ở trạng thái Bản nháp (`status = '0'`). Nếu đã ghi sổ (`status = '2'`), bắt buộc phải thực hiện hành động "Hủy ghi sổ" trước khi sửa.
- **Điều kiện hủy/xóa:** Khi xóa chứng từ, hệ thống sẽ thực hiện xóa trong `ph11` và `ct11` (hoặc chuyển vào bảng sao lưu `x_ph11`, `x_ct11` tùy cấu hình backup), đồng thời xóa các dòng trong `ct00` (trigger sẽ tự sao lưu sang `ct00history`).
- **Dữ liệu tổng hợp:** Tổng giá trị chứng từ (`t_tien`) được tính tự động bằng tổng các dòng chi tiết phát sinh Nợ.

### 4. Nghiệp vụ: Thu/Chi Ngân hàng (`BC1`, `BN1`)

- **Mục đích:** Lập các ủy nhiệm chi trả tiền NCC, báo nợ phí ngân hàng, hoặc nhận tiền gửi từ khách hàng.
- **Người dùng dự kiến:** Kế toán thanh toán, Thủ quỹ.
- **Bảng đọc (Read):** `ph51`/`ct51` (BC1), `ph56`/`ct56` (BN1), `v_PH51`, `v_CT51`, `v_PH56`, `v_CT56`
- **Bảng ghi (Write):** `ph51`/`ct51`, `ph56`/`ct56`
- **Bảng được cập nhật gián tiếp:** `ct00`, `cthhd`, `ctnkc`, `ct00history`.
- **Trạng thái dữ liệu:** Bản nháp (`status = '0'`), Đã ghi sổ/Posted (`status = '2'`).
- **Điều kiện tạo/sửa/xóa:** Tương tự như Phiếu kế toán. Bắt buộc tài khoản thanh toán phải là tài khoản ngân hàng (`112*`).

### 5. Nghiệp vụ: Thu/Chi Tiền mặt (`PT1`, `PC1`)

- **Mục đích:** Lập các phiếu chi tạm ứng, chi hành chính tiền mặt, thu hoàn ứng hoặc thu tiền mặt từ khách hàng.
- **Người dùng dự kiến:** Kế toán thanh toán, Thủ quỹ.
- **Bảng đọc (Read):** `ph41`/`ct41` (PT1), `ph46`/`ct46` (PC1), `v_PH41`, `v_CT41`, `v_PH46`, `v_CT46`
- **Bảng ghi (Write):** `ph41`/`ct41`, `ph46`/`ct46`
- **Bảng được cập nhật gián tiếp:** `ct00`, `cthhd`, `ctnkc`, `ct00history`.
- **Trạng thái dữ liệu:** Bản nháp (`status = '0'`), Đã ghi sổ/Posted (`status = '2'`).
- **Điều kiện tạo/sửa/xóa:** Tương tự như trên. Bắt buộc tài khoản quỹ phải là tài khoản tiền mặt (`111*`).

---

## 2.3. Các Bảng và Nghiệp vụ cần xác nhận thêm

> [!IMPORTANT]
> **CẦN XÁC NHẬN NGHIỆP VỤ:**
>
> 1. **Bảng `phin` (4,653 dòng):** Không thuộc danh mục hay chứng từ nào được cấu hình trong `dmct`. Cần xác nhận xem bảng này lưu trữ thông tin gì và có cần hiển thị thành một chức năng trên giao diện không.
> 2. **Các phân hệ Bán hàng (HDA), Mua hàng (PNA), Kho (PXD, PND, PXE), Lệnh sản xuất (LSX):** Hiện tại cấu trúc bảng đầy đủ nhưng trống (0 dòng). Cần xác nhận xem hệ thống mới có cần xây dựng giao diện và nghiệp vụ cho các phân hệ này không, hay chỉ tập trung vào phân hệ Tiền tệ và Sổ cái kế toán như thực tế dữ liệu đang có.
