# 12.3. Từ điển Dữ liệu (Data Dictionary) cho các Bảng chính

Dưới đây là từ điển dữ liệu chi tiết cho 10 bảng nghiệp vụ cốt lõi đang chứa dữ liệu của hệ thống MiniERP.

---

## 1. Bảng `dmkh` (Danh mục Khách hàng / Nhà cung cấp / Đối tác)

- **Mục đích:** Lưu trữ thông tin danh mục khách hàng, nhà cung cấp, đối tác liên kết và nhân viên nội bộ.
- **Số bản ghi hiện tại:** 1,948 dòng.
- **Khóa chính:** `ma_kh` (udt_ma_kh, varchar(16), NOT NULL)
- **Trạng thái:** Đang sử dụng tích cực.

### Cột dữ liệu chính (dmkh)

| Tên cột | Kiểu dữ liệu | Nullable | Mặc định | Ý nghĩa / Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `ma_kh` | `udt_ma_kh` (varchar(16)) | No | | **Mã đối tượng** (khóa chính). Thường bắt đầu bằng `ASUP` (NCC), `CCUS` (Khách hàng), `BPVN` (Nội bộ). |
| `ten_kh` | `udt_ten_dien_giai` (nvarchar(508)) | Yes | | Tên đầy đủ của khách hàng/nhà cung cấp. |
| `ma_so_thue` | `udt_ma_so_thue` (varchar(36)) | Yes | | Mã số thuế doanh nghiệp. |
| `dia_chi` | `udt_dia_chi` (nvarchar(256)) | Yes | | Địa chỉ giao dịch/trụ sở. |
| `dien_thoai` | `udt_dien_thoai` (varchar(100)) | Yes | | Số điện thoại liên lạc. |
| `e_mail` | `udt_e_mail` (varchar(128)) | Yes | | Địa chỉ Email. |
| `kh_yn` | `numeric(5,0)` | Yes | 0 | **Là Khách hàng** (1 = Có, 0 = Không). |
| `cc_yn` | `numeric(5,0)` | Yes | 0 | **Là Nhà cung cấp** (1 = Có, 0 = Không). |
| `nvbp_yn` | `numeric(5,0)` | Yes | 0 | **Là Nhân viên bộ phận** (1 = Có, 0 = Không). |
| `status` | `char(1)` | Yes | '1' | Trạng thái hoạt động (1 = Đang dùng, 0 = Ngừng dùng). |

---

## 2. Bảng `dmtk` (Danh mục Tài khoản Kế toán)

- **Mục đích:** Hệ thống tài khoản kế toán doanh nghiệp (Chart of Accounts).
- **Số bản ghi hiện tại:** 626 dòng.
- **Khóa chính:** `tk` (udt_tk, varchar(16), NOT NULL)
- **Trạng thái:** Đang sử dụng tích cực.

### Cột dữ liệu chính (dmtk)

| Tên cột | Kiểu dữ liệu | Nullable | Mặc định | Ý nghĩa / Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `tk` | `udt_tk` (varchar(16)) | No | | **Mã tài khoản** (khóa chính, ví dụ: `1111`, `33124`). |
| `tk0` | `udt_tk` (varchar(16)) | Yes | | Tài khoản gốc cấp 1. |
| `ten_tk` | `udt_ten_dien_giai` (nvarchar(508)) | Yes | | Tên tài khoản tiếng Việt. |
| `ten_tk2` | `udt_ten_dien_giai` (nvarchar(508)) | Yes | | Tên tài khoản tiếng Anh. |
| `tk_me` | `udt_tk` (varchar(16)) | Yes | | Mã tài khoản cấp cha (Tự tham chiếu). |
| `bac_tk` | `numeric(5,0)` | Yes | 1 | Cấp/bậc tài khoản kế toán (1 = Cấp 1, 2 = Cấp 2, 3 = Cấp 3). |
| `loai_tk` | `numeric(5,0)` | Yes | 1 | Loại tài khoản (ví dụ: Tài sản, Nguồn vốn, Doanh thu, Chi phí). |
| `status` | `char(1)` | Yes | '1' | Trạng thái sử dụng (1 = Hoạt động, 0 = Khóa). |

---

## 3. Bảng `ct00` (Sổ cái Kế toán Chi tiết)

- **Mục đích:** Lưu trữ tất cả các bút toán hạch toán kép (phát sinh Nợ/Có) được ghi nhận chính thức vào sổ cái (General Ledger Detail Posting).
- **Số bản ghi hiện tại:** 54,138 dòng.
- **Khóa chính:** Không khai báo PK constraint (Tuy nhiên, liên kết nghiệp vụ chính dựa trên `stt_rec` + `row_id`).
- **Trạng thái:** Đang sử dụng tích cực.

### Cột dữ liệu chính (ct00)

| Tên cột | Kiểu dữ liệu | Nullable | Mặc định | Ý nghĩa / Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `stt_rec` | `udt_stt_rec` (varchar(11)) | Yes | | **Số thứ tự record** (Mã liên kết duy nhất của chứng từ gốc). |
| `ma_ct` | `udt_ma_ct` (varchar(3)) | Yes | | Mã loại chứng từ (ví dụ: `PK1`, `PC1`, `BN1`, `BC1`). |
| `ngay_ct` | `udt_ngay_ct` (datetime) | Yes | | Ngày hạch toán chứng từ. |
| `so_ct` | `udt_so_ct` (varchar(16)) | Yes | | Số hiệu chứng từ gốc (ví dụ: `PV2601204`). |
| `tk` | `udt_tk` (varchar(16)) | Yes | | **Tài khoản kế toán** hạch toán (đối chiếu sang `dmtk.tk`). |
| `ps_no` | `udt_tien` (numeric(19,4)) | Yes | 0 | Số tiền phát sinh **Nợ** (VND). |
| `ps_co` | `udt_tien` (numeric(19,4)) | Yes | 0 | Số tiền phát sinh **Có** (VND). |
| `ma_kh` | `udt_ma_kh` (varchar(16)) | Yes | | Mã đối tượng công nợ liên quan (đối chiếu sang `dmkh.ma_kh`). |
| `dien_giai0` | `udt_ten_dien_giai` (nvarchar(508)) | Yes | | Diễn giải chi tiết nội dung nghiệp vụ. |

---

## 4. Bảng `ph11` (Chứng từ Gốc Phiếu Kế toán - PK1 Header)

- **Mục đích:** Lưu trữ thông tin phần đầu (Header) của các Phiếu Kế toán Tổng hợp (`PK1`).
- **Số bản ghi hiện tại:** 8,911 dòng.
- **Khóa chính:** Không khai báo PK constraint (Có chỉ mục trên `stt_rec`).
- **Trạng thái:** Đang sử dụng tích cực.

### Cột dữ liệu chính (ph11)

| Tên cột | Kiểu dữ liệu | Nullable | Mặc định | Ý nghĩa / Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `stt_rec` | `udt_stt_rec` (varchar(11)) | Yes | | **Mã giao dịch duy nhất** (khóa liên kết logic, ví dụ: `APK10000489`). |
| `ma_ct` | `udt_ma_ct` (varchar(3)) | Yes | 'PK1' | Mã chứng từ cố định là `PK1`. |
| `ngay_ct` | `udt_ngay_ct` (datetime) | Yes | | Ngày ghi nhận chứng từ. |
| `so_ct` | `udt_so_ct` (varchar(16)) | Yes | | Số chứng từ kế toán tự sinh (ví dụ: `PV2601210`). |
| `t_tien` | `udt_tien` (numeric(19,4)) | Yes | 0 | **Tổng số tiền phát sinh** của toàn phiếu kế toán. |
| `dien_giai` | `udt_ten_dien_giai` (nvarchar(508)) | Yes | | Diễn giải chung cho cả chứng từ. |
| `status` | `char(1)` | Yes | '0' | Trạng thái (2 = Đã ghi sổ/Posted, 0 = Bản nháp/Draft). |

---

## 5. Bảng `ct11` (Chi tiết Phiếu Kế toán - PK1 Detail)

- **Mục đích:** Lưu trữ thông tin các dòng định khoản chi tiết tương ứng với đầu phiếu kế toán trong `ph11`.
- **Số bản ghi hiện tại:** 31,262 dòng.
- **Khóa chính:** Không khai báo PK constraint (Tuy nhiên, khóa nghiệp vụ duy nhất là `stt_rec` + `stt_rec0`).
- **Trạng thái:** Đang sử dụng tích cực.

### Cột dữ liệu chính (ct11)

| Tên cột | Kiểu dữ liệu | Nullable | Mặc định | Ý nghĩa / Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `stt_rec` | `udt_stt_rec` (varchar(11)) | Yes | | Mã chứng từ liên kết với đầu phiếu `ph11.stt_rec`. |
| `stt_rec0` | `udt_stt_rec0` (varchar(4)) | Yes | | **Số thứ tự dòng** chi tiết (ví dụ: `0001`, `0002`). |
| `tk_i` | `udt_tk` (varchar(16)) | Yes | | Tài khoản hạch toán chi tiết cho dòng này. |
| `ps_no` | `udt_tien` (numeric(19,4)) | Yes | 0 | Số tiền phát sinh Nợ. |
| `ps_co` | `udt_tien` (numeric(19,4)) | Yes | 0 | Số tiền phát sinh Có. |
| `ma_kh_i` | `udt_ma_kh` (varchar(16)) | Yes | | Đối tượng công nợ của dòng hạch toán chi tiết. |
| `dien_giaii` | `udt_ten_dien_giai` (nvarchar(508)) | Yes | | Diễn giải chi tiết của dòng hạch toán này. |

---

## 6. Bảng `ph56` (Chứng từ Gốc Chi Ngân hàng / Giấy báo nợ - BN1 Header)

- **Mục đích:** Lưu thông tin phần đầu (Header) của các giao dịch chi tiền gửi ngân hàng (`BN1`).
- **Số bản ghi hiện tại:** 3,806 dòng.
- **Khóa chính:** Không khai báo PK constraint (Có chỉ mục trên `stt_rec`).
- **Trạng thái:** Đang sử dụng tích cực.

### Cột dữ liệu chính (ph56)

| Tên cột | Kiểu dữ liệu | Nullable | Mặc định | Ý nghĩa / Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `stt_rec` | `udt_stt_rec` (varchar(11)) | Yes | | **Mã giao dịch duy nhất** (ví dụ: `ABN10000002`). |
| `ma_ct` | `udt_ma_ct` (varchar(3)) | Yes | 'BN1' | Mã chứng từ cố định là `BN1`. |
| `ngay_ct` | `udt_ngay_ct` (datetime) | Yes | | Ngày phát sinh giao dịch chi ngân hàng. |
| `so_ct` | `udt_so_ct` (varchar(16)) | Yes | | Số báo nợ / UNC của ngân hàng (ví dụ: `VTV26010002`). |
| `ma_kh` | `udt_ma_kh` (varchar(16)) | Yes | | Mã nhà cung cấp/đối tác nhận tiền chi (đối chiếu sang `dmkh.ma_kh`). |
| `tk` | `udt_tk` (varchar(16)) | Yes | | Tài khoản ngân hàng chi tiền (thường là `112*`). |
| `t_tien` | `udt_tien` (numeric(19,4)) | Yes | 0 | **Tổng số tiền** ngân hàng đã chi. |
| `dien_giai` | `udt_ten_dien_giai` (nvarchar(508)) | Yes | | Diễn giải lý do chi tiền. |

---

## 7. Bảng `ct56` (Chi tiết Giao dịch Chi Ngân hàng - BN1 Detail)

- **Mục đích:** Lưu trữ danh sách các khoản chi và tài khoản đối ứng chi tiết của phiếu chi ngân hàng.
- **Số bản ghi hiện tại:** 4,271 dòng.
- **Khóa chính:** Không khai báo PK constraint.
- **Trạng thái:** Đang sử dụng tích cực.

### Cột dữ liệu chính (ct56)

| Tên cột | Kiểu dữ liệu | Nullable | Mặc định | Ý nghĩa / Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `stt_rec` | `udt_stt_rec` (varchar(11)) | Yes | | Mã chứng từ liên kết với đầu phiếu `ph56.stt_rec`. |
| `stt_rec0` | `udt_stt_rec0` (varchar(4)) | Yes | | Số thứ tự dòng chi tiết. |
| `tk_i` | `udt_tk` (varchar(16)) | Yes | | Tài khoản đối ứng Nợ (ví dụ tài khoản chi phí `642`, hoặc trả nợ NCC `331`). |
| `tien` | `udt_tien` (numeric(19,4)) | Yes | 0 | Số tiền chi cho mục này. |
| `ma_kh_i` | `udt_ma_kh` (varchar(16)) | Yes | | Mã đối tượng theo dõi công nợ chi tiết dòng này. |
| `dien_giaii` | `udt_ten_dien_giai` (nvarchar(508)) | Yes | | Diễn giải chi tiết khoản mục chi. |

---

## 8. Bảng `ph46` (Chứng từ Gốc Chi Tiền mặt - PC1 Header)

- **Mục đích:** Lưu thông tin phần đầu (Header) của các giao dịch chi tiền mặt tại quỹ (`PC1`).
- **Số bản ghi hiện tại:** 398 dòng.
- **Khóa chính:** Không khai báo PK constraint (Có chỉ mục trên `stt_rec`).
- **Trạng thái:** Đang sử dụng tích cực.

### Cột dữ liệu chính (ph46)

| Tên cột | Kiểu dữ liệu | Nullable | Mặc định | Ý nghĩa / Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `stt_rec` | `udt_stt_rec` (varchar(11)) | Yes | | **Mã giao dịch duy nhất** (ví dụ: `APC10000004`). |
| `ma_ct` | `udt_ma_ct` (varchar(3)) | Yes | 'PC1' | Mã chứng từ cố định là `PC1`. |
| `ngay_ct` | `udt_ngay_ct` (datetime) | Yes | | Ngày phát sinh giao dịch chi tiền mặt. |
| `so_ct` | `udt_so_ct` (varchar(16)) | Yes | | Số phiếu chi (ví dụ: `PC26010004`). |
| `ma_kh` | `udt_ma_kh` (varchar(16)) | Yes | | Mã đối tượng nhận chi tiền mặt (đối chiếu sang `dmkh.ma_kh`). |
| `tk` | `udt_tk` (varchar(16)) | Yes | | Tài khoản quỹ tiền mặt chi ra (thường là `1111`). |
| `t_tien` | `udt_tien` (numeric(19,4)) | Yes | 0 | **Tổng số tiền mặt** đã chi. |

---

## 9. Bảng `cthhd` (Sổ theo dõi và Hủy hóa đơn chứng từ)

- **Mục đích:** Ghi nhận và theo dõi lịch sử phát hành, sử dụng hoặc hủy của từng số chứng từ/số hóa đơn. Đảm bảo tính liên tục và không trùng lặp số chứng từ.
- **Số bản ghi hiện tại:** 13,451 dòng.
- **Khóa chính:** Không khai báo PK constraint.
- **Trạng thái:** Đang sử dụng tích cực.

### Cột dữ liệu chính (cthhd)

| Tên cột | Kiểu dữ liệu | Nullable | Mặc định | Ý nghĩa / Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `numeric(18,0)` | No | IDENTITY | Định danh tự tăng mức hệ thống. |
| `stt_rec` | `udt_stt_rec` (varchar(11)) | Yes | | Mã giao dịch liên kết với chứng từ gốc (ví dụ: `APK10000489`). |
| `ma_ct` | `udt_ma_ct` (varchar(3)) | Yes | | Mã loại chứng từ (ví dụ: `PK1`, `PC1`, `BN1`, `BC1`). |
| `ma_qs` | `udt_ma_qs` (varchar(8)) | Yes | | Quyển số chứng từ (ví dụ: `PV2601`). |
| `ngay_ct` | `udt_ngay_ct` (datetime) | Yes | | Ngày lập hóa đơn/chứng từ. |
| `so_ct` | `udt_so_ct` (varchar(16)) | Yes | | Số hiệu chứng từ gốc (ví dụ: `210`). |
| `tt_huy` | `int` | Yes | 1 | **Trạng thái sử dụng** (1 = Đang sử dụng/Hoạt động, 2 = Đã hủy). |

---

## 10. Bảng `ctnkc` (Chi tiết Sổ Nhật ký chung)

- **Mục đích:** Đánh chỉ mục thứ tự các dòng hạch toán của chứng từ gốc để phục vụ in ấn Sổ Nhật ký chung.
- **Số bản ghi hiện tại:** 13,052 dòng.
- **Khóa chính:** Không khai báo PK constraint.
- **Trạng thái:** Đang sử dụng tích cực.

### Cột dữ liệu chính (ctnkc)

| Tên cột | Kiểu dữ liệu | Nullable | Mặc định | Ý nghĩa / Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `stt_rec` | `udt_stt_rec` (varchar(11)) | Yes | | Mã giao dịch liên kết với chứng từ gốc (ví dụ: `APK10000633`). |
| `tk` | `udt_tk` (varchar(16)) | Yes | | Tài khoản kế toán phát sinh dòng nhật ký. |
| `ma_kh` | `udt_ma_kh` (varchar(16)) | Yes | | Đối tượng khách hàng phát sinh dòng nhật ký. |
| `trang` | `numeric(18,0)` | Yes | | Số trang báo cáo Sổ Nhật ký chung (phục vụ in ấn). |
| `dong` | `numeric(18,0)` | Yes | | Số dòng trên trang báo cáo Sổ Nhật ký chung. |
| `stt_rec0` | `udt_stt_rec0` (varchar(4)) | Yes | | Số thứ tự dòng chi tiết tương ứng trong bảng chi tiết chứng từ. |
