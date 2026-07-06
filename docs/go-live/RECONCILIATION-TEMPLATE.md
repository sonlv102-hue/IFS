# Mẫu Ghi nhận Sai lệch — Chạy Song song MiniERP

**Kỳ song song:** _______________ (VD: Tháng 01/2026)
**Ngày bắt đầu:** _______________
**Ngày kết thúc:** _______________
**Kế toán trưởng phụ trách:** _______________

---

## HƯỚNG DẪN SỬ DỤNG

1. **Điền ngay** khi phát hiện sai lệch — không đợi đến cuối ngày
2. **Mọi sai lệch** đều phải có trạng thái RESOLVED trước khi ký biên bản kết thúc
3. **Không được để trống** cột "Nguyên nhân" và "Hành động sửa" nếu đánh dấu RESOLVED
4. **Kế toán trưởng phải ký** xác nhận mỗi sai lệch Critical và Major
5. Tạo **1 file mới mỗi tuần** để dễ quản lý: `RECONCILIATION-W01.md`, `RECONCILIATION-W02.md`, ...

---

## BẢNG A — TRẠNG THÁI ĐỐI CHIẾU CUỐI KỲ

*Cập nhật vào ngày cuối kỳ + 3 ngày làm việc.*

| Mã | Nội dung | Hệ thống cũ | MiniERP | Sai lệch | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- |
| M-01 | Tổng tài sản (B01) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-01 | Tổng nguồn vốn (B01) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-02 | Lợi nhuận trước thuế (B02) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-03 | Tiền cuối kỳ line 70 (B03) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-04 | Tổng PS Nợ = PS Có (CĐPS) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-05 | Số dư TK 111 (tiền mặt) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-06 | Số dư TK 112 (tiền gửi NH) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-07 | Tổng TK 131 (PT) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-08 | Tổng TK 331 (PP) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-09 | Tổng TK 334 (lương) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-10 | Tổng TK 338 (BHXH) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-11 | Tổng TK 211/2141 (TSCĐ) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-12 | Tổng TK 242 (CCDC) | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |
| M-13 | TK 5xx/6xx = 0 sau kết chuyển | N/A | _____________ | N/A | ☐ PASS ☐ FAIL | |
| M-14 | Số dư cuối kỳ = đầu kỳ sau | _____________ | _____________ | _____________ | ☐ PASS ☐ FAIL | |

**Kết quả:** ☐ TẤT CẢ PASS — đủ điều kiện chuyển chính thức  ☐ CÓ FAIL — xem chi tiết bên dưới

---

## BẢNG D — ĐỐI CHIẾU HÀNG NGÀY

*Điền mỗi sáng trước 08:30 cho ngày hôm trước.*

| Ngày | D-01 CĐPS cân | D-02 TK 111 | D-03 TK 112 | D-04 Số CT khớp | D-05 Hết draft | Ký |
| --- | --- | --- | --- | --- | --- | --- |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |
| ***/***/___ | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | ☐ OK ☐ FAIL | _______ |

---

## BẢNG W — ĐỐI CHIẾU HÀNG TUẦN

*Điền thứ Sáu 16:00 mỗi tuần.*

### Tuần 1 (ngày ***/***/___→ ***/***/___)

| Mã | Nội dung | Hệ thống cũ | MiniERP | Sai lệch (VND) | Kết quả |
| --- | --- | --- | --- | --- | --- |
| W-01 | CĐPS cân đối | — | Cân/Không cân | — | ☐ OK ☐ FAIL |
| W-02 | TK 131 tổng | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-03 | TK 331 tổng | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-04 | TK 334 PS kỳ | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-05 | TK 152/153/156 | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-06 | TK 211/2141 | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-07 | TK 242 | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-08 | Chi tiết = Tổng hợp | — | Khớp/Lệch | — | ☐ OK ☐ FAIL |

**Người đối chiếu:** _______________ **Kế toán trưởng:** _______________ **Ngày:** ***/***/___

### Tuần 2 (ngày ***/***/___→ ***/***/___)

| Mã | Nội dung | Hệ thống cũ | MiniERP | Sai lệch (VND) | Kết quả |
| --- | --- | --- | --- | --- | --- |
| W-01 | CĐPS cân đối | — | Cân/Không cân | — | ☐ OK ☐ FAIL |
| W-02 | TK 131 tổng | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-03 | TK 331 tổng | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-04 | TK 334 PS kỳ | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-05 | TK 152/153/156 | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-06 | TK 211/2141 | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-07 | TK 242 | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-08 | Chi tiết = Tổng hợp | — | Khớp/Lệch | — | ☐ OK ☐ FAIL |

**Người đối chiếu:** _______________ **Kế toán trưởng:** _______________ **Ngày:** ***/***/___

### Tuần 3 (ngày ***/***/___→ ***/***/___)

| Mã | Nội dung | Hệ thống cũ | MiniERP | Sai lệch (VND) | Kết quả |
| --- | --- | --- | --- | --- | --- |
| W-01 | CĐPS cân đối | — | Cân/Không cân | — | ☐ OK ☐ FAIL |
| W-02 | TK 131 tổng | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-03 | TK 331 tổng | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-04 | TK 334 PS kỳ | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-05 | TK 152/153/156 | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-06 | TK 211/2141 | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-07 | TK 242 | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-08 | Chi tiết = Tổng hợp | — | Khớp/Lệch | — | ☐ OK ☐ FAIL |

**Người đối chiếu:** _______________ **Kế toán trưởng:** _______________ **Ngày:** ***/***/___

### Tuần 4 / Cuối kỳ (ngày ***/***/___→ ***/***/___)

| Mã | Nội dung | Hệ thống cũ | MiniERP | Sai lệch (VND) | Kết quả |
| --- | --- | --- | --- | --- | --- |
| W-01 | CĐPS cân đối | — | Cân/Không cân | — | ☐ OK ☐ FAIL |
| W-02 | TK 131 tổng | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-03 | TK 331 tổng | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-04 | TK 334 PS kỳ | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-05 | TK 152/153/156 | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-06 | TK 211/2141 | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-07 | TK 242 | _____________ | _____________ | _____________ | ☐ OK ☐ FAIL |
| W-08 | Chi tiết = Tổng hợp | — | Khớp/Lệch | — | ☐ OK ☐ FAIL |

**Người đối chiếu:** _______________ **Kế toán trưởng:** _______________ **Ngày:** ***/***/___

---

## BẢNG S — NHẬT KÝ SAI LỆCH

> **Bắt buộc ghi cho mọi ô FAIL ở Bảng D, W, A.** Không bỏ qua bất kỳ dòng nào chưa RESOLVED.

| STT | Ngày phát hiện | Mã kiểm tra | Loại | Mô tả sai lệch | Số tiền lệch (VND) | TK liên quan | Người phát hiện |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 001 | ***/***/___ | | ☐ C ☐ M ☐ m | | | | |
| 002 | ***/***/___ | | ☐ C ☐ M ☐ m | | | | |
| 003 | ***/***/___ | | ☐ C ☐ M ☐ m | | | | |
| 004 | ***/***/___ | | ☐ C ☐ M ☐ m | | | | |
| 005 | ***/***/___ | | ☐ C ☐ M ☐ m | | | | |
| 006 | ***/***/___ | | ☐ C ☐ M ☐ m | | | | |
| 007 | ***/***/___ | | ☐ C ☐ M ☐ m | | | | |
| 008 | ***/***/___ | | ☐ C ☐ M ☐ m | | | | |
| 009 | ***/***/___ | | ☐ C ☐ M ☐ m | | | | |
| 010 | ***/***/___ | | ☐ C ☐ M ☐ m | | | | |

*Thêm dòng khi cần. Loại: C = Critical, M = Major, m = Minor.*

---

## BẢNG R — CHI TIẾT XỬ LÝ SAI LỆCH

*Điền chi tiết cho từng STT ở Bảng S.*

---

### Mẫu sai lệch 1

| Trường | Nội dung |
| --- | --- |
| **STT** | |
| **Ngày phát hiện** | |
| **Người phát hiện** | |
| **Loại** | ☐ Critical ☐ Major ☐ Minor |
| **Mô tả** | |
| **Số tiền lệch** | VND |
| **TK liên quan** | |
| **Hệ thống cũ ghi nhận** | |
| **MiniERP ghi nhận** | |
| **Nguyên nhân xác định** | |
| **Hành động sửa trong hệ thống cũ** | |
| **Hành động sửa trong MiniERP** | |
| **Ngày sửa xong** | |
| **Người xác nhận đã sửa** | |
| **Kiểm tra lại sau sửa** | ☐ Khớp ☐ Vẫn lệch → ghi tiếp |
| **Trạng thái** | ☐ RESOLVED ☐ PENDING ☐ ESCALATED |
| **Kế toán trưởng ký** | _______________________ Ngày: ***/***/___ |

---

### Mẫu sai lệch 2

| Trường | Nội dung |
| --- | --- |
| **STT** | |
| **Ngày phát hiện** | |
| **Người phát hiện** | |
| **Loại** | ☐ Critical ☐ Major ☐ Minor |
| **Mô tả** | |
| **Số tiền lệch** | VND |
| **TK liên quan** | |
| **Hệ thống cũ ghi nhận** | |
| **MiniERP ghi nhận** | |
| **Nguyên nhân xác định** | |
| **Hành động sửa trong hệ thống cũ** | |
| **Hành động sửa trong MiniERP** | |
| **Ngày sửa xong** | |
| **Người xác nhận đã sửa** | |
| **Kiểm tra lại sau sửa** | ☐ Khớp ☐ Vẫn lệch → ghi tiếp |
| **Trạng thái** | ☐ RESOLVED ☐ PENDING ☐ ESCALATED |
| **Kế toán trưởng ký** | _______________________ Ngày: ***/***/___ |

*Copy block trên cho mỗi sai lệch phát sinh.*

---

## BẢNG X — XÁC NHẬN KẾT THÚC CHẠY SONG SONG

*Điền sau khi hoàn thành Bảng A và tất cả sai lệch RESOLVED.*

| # | Điều kiện kết thúc | Kết quả | Người xác nhận | Ngày | Chữ ký |
| --- | --- | --- | --- | --- | --- |
| 1 | Không còn sai lệch chưa giải thích | ☐ ĐẠT ☐ CHƯA | | | |
| 2 | Sổ cái cân Nợ/Có | ☐ ĐẠT ☐ CHƯA | | | |
| 3 | Số dư chi tiết khớp tổng hợp | ☐ ĐẠT ☐ CHƯA | | | |
| 4 | BCTC TT99 khớp hệ thống cũ | ☐ ĐẠT ☐ CHƯA | | | |
| 5 | Không còn lỗi P0/P1 | ☐ ĐẠT ☐ CHƯA | | | |
| 6 | Người dùng nghiệp vụ ký xác nhận | ☐ ĐẠT ☐ CHƯA | | | |
| 7 | Tất cả M-01→M-14 PASS | ☐ ĐẠT ☐ CHƯA | | | |

### Quyết định

☐ **CHUYỂN CHÍNH THỨC** — Tất cả điều kiện đạt. MiniERP thay thế hệ thống cũ từ kỳ kế toán tiếp theo.

☐ **KÉO DÀI** — Điều kiện ___chưa đạt. Tiếp tục chạy song song kỳ ***/***/___ → ***/***/___.

☐ **DỪNG KHẨN CẤP** — Lý do: _______________ Cần xử lý: _______________

**Kế toán trưởng:**

Họ tên: _______________ Chữ ký: _______________ Ngày: ***/***/___

**Giám đốc / Người có thẩm quyền:**

Họ tên: _______________ Chữ ký: _______________ Ngày: ***/***/___

---

## PHỤ LỤC — BẢNG KÝ XÁC NHẬN NGƯỜI DÙNG NGHIỆP VỤ

*Mỗi kế toán viên ký xác nhận đã thao tác thành thạo trên MiniERP.*

| STT | Họ tên | Phần hành phụ trách | Chức năng đã thao tác | Đánh giá | Chữ ký | Ngày |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | | Kế toán tiền mặt | PT1, PC1, Sổ quỹ | ☐ Thành thạo ☐ Cần hỗ trợ | | |
| 2 | | Kế toán ngân hàng | BC1, BN1, UNC, Sổ NH | ☐ Thành thạo ☐ Cần hỗ trợ | | |
| 3 | | Kế toán công nợ | PK1, Sổ chi tiết 131/331 | ☐ Thành thạo ☐ Cần hỗ trợ | | |
| 4 | | Kế toán lương | Chấm công, Tính lương, BHXH | ☐ Thành thạo ☐ Cần hỗ trợ | | |
| 5 | | Kế toán TSCĐ | TSCĐ, CCDC, Khấu hao | ☐ Thành thạo ☐ Cần hỗ trợ | | |
| 6 | | Kế toán tổng hợp | CĐPS, NKC, Kết chuyển, BCTC | ☐ Thành thạo ☐ Cần hỗ trợ | | |
| 7 | | Kế toán trưởng | Khóa kỳ, Duyệt, Báo cáo TT99 | ☐ Thành thạo ☐ Cần hỗ trợ | | |
