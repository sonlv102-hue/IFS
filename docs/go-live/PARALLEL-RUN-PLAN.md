# Kế hoạch Chạy Song song (Parallel Run)

**Phiên bản:** 1.0
**Ngày lập:** 2026-07-05
**Kỳ chạy song song đề xuất:** 1 kỳ kế toán đầy đủ (1 tháng, hoặc 1 quý nếu doanh nghiệp hạch toán theo quý)
**Trạng thái tiên quyết:** MiniERP đạt PILOT READY (3 lỗi P0 đã sửa, voucher + BCTC đã nghiệm thu)

---

## 1. Mục tiêu

| Mục tiêu | Tiêu chí thành công |
| --- | --- |
| Xác nhận số liệu MiniERP khớp hệ thống hiện tại | Sai lệch = 0 VND sau giải thích |
| Xác nhận bút toán hạch toán đúng nghiệp vụ | Nợ = Có, đúng TK, đúng kỳ |
| Xác nhận BCTC TT99 lập được và khớp | B01 + B02 + B03 cân đối |
| Đánh giá tốc độ, độ ổn định vận hành | Không sập trong giờ làm việc, response < 3s |
| Huấn luyện người dùng thực tế | 100% kế toán viên tự thao tác được |

---

## 2. Điều kiện tiên quyết trước khi bắt đầu chạy song song

> [!IMPORTANT]
> Tất cả điều kiện dưới đây phải PASS trước ngày D (ngày bắt đầu kỳ song song). Nếu chưa đạt, hoãn kỳ song song sang tháng tiếp theo.

| # | Điều kiện | Kiểm tra | Người xác nhận |
| --- | --- | --- | --- |
| 1 | **3 lỗi P0 đã sửa**: khóa kỳ vô hiệu, admin bypass, TK tổng hợp không validate | Test regression pass | Trưởng phòng IT |
| 2 | **UNIQUE constraint** trên `acc_events(source_module, source_ref)` đã thêm | Migration pass | DBA |
| 3 | **Migration DB** đã chạy thành công trên môi trường production | 43/43 test PASS | DBA |
| 4 | **Số dư đầu kỳ** (cdtk/cdkh) nhập đúng khớp sổ cái hệ thống cũ | Đối chiếu Opening Balance | Kế toán trưởng |
| 5 | **Danh mục tài khoản** (dmtk) khớp hệ thống cũ | So sánh danh mục | Kế toán trưởng |
| 6 | **Danh mục đối tác** (dmkh) đầy đủ KH + NCC | Kiểm tra dữ liệu | Kế toán tổng hợp |
| 7 | **Thiết lập doanh nghiệp** điền đủ (tên, MST, địa chỉ, người ký BCTC) | Xem trang thiết lập | Ban lãnh đạo |
| 8 | **Khóa kỳ trước** đã lock trong MiniERP | API period check | Kế toán trưởng |
| 9 | **Tài khoản người dùng** và phân quyền đã cấu hình | Đăng nhập thử | Quản trị viên |
| 10 | **Backup hệ thống cũ** trước ngày D | Backup confirm | IT |

---

## 3. Dữ liệu cần nhập vào CẢ HAI hệ thống

> [!IMPORTANT]
> Quy tắc: **Mọi nghiệp vụ phát sinh trong kỳ song song** phải được nhập vào **cả hai hệ thống trong cùng ngày làm việc**, chậm nhất trước 17:00 ngày hôm đó.

### 3.1 Nghiệp vụ nhập song song hàng ngày

| Loại chứng từ | Hệ thống cũ | MiniERP | Ghi chú |
| --- | --- | --- | --- |
| **Phiếu thu tiền mặt (PT1)** | Nhập vào sổ quỹ | Nhập PT1 → Post | Khớp số CT, ngày, số tiền, TK đối ứng |
| **Phiếu chi tiền mặt (PC1)** | Nhập vào sổ quỹ | Nhập PC1 → Post | Tương tự PT1 |
| **Báo Có ngân hàng (BC1)** | Nhập vào sổ NH | Nhập BC1 → Post | Số CK, ngân hàng, TK thụ hưởng |
| **Báo Nợ ngân hàng (BN1)** | Nhập vào sổ NH | Nhập BN1 → Post | Số CK, ngân hàng, nội dung |
| **Phiếu kế toán (PK1)** | Nhập bút toán định kỳ | Nhập PK1 → Post | Khấu hao, phân bổ, điều chỉnh |
| **Ủy nhiệm chi (UNC)** | Nhập lệnh CK | Nhập UNC → Approve → Post | Khớp số tiền, TK ngân hàng |

### 3.2 Nghiệp vụ nhập song song theo sự kiện

| Sự kiện | Thời điểm | Hành động |
| --- | --- | --- |
| Ghi tăng TSCĐ | Ngay khi phát sinh | Nhập vào module TSCĐ MiniERP + hệ thống cũ |
| Ghi tăng CCDC | Ngay khi phát sinh | Tương tự |
| Tính lương tháng | Đầu tháng tiếp theo | Tính trong MiniERP + hệ thống cũ, đối chiếu trước khi duyệt |
| BHXH tháng | Sau kết quả lương | Tính trong MiniERP + hệ thống cũ |
| Khấu hao TSCĐ | Cuối tháng | Chạy trong MiniERP + hệ thống cũ |
| Phân bổ CCDC | Cuối tháng | Tương tự |
| Kết chuyển cuối kỳ | Cuối tháng | Kết chuyển trong MiniERP, đối chiếu với hệ thống cũ |

### 3.3 Dữ liệu KHÔNG cần nhập song song (workaround)

> [!NOTE]
> Các module chưa có trong MiniERP — kế toán nhập vào hệ thống cũ như bình thường, sau đó tổng kết vào MiniERP bằng PK1 (phiếu tổng hợp).

| Nghiệp vụ | Cách xử lý trong MiniERP |
| --- | --- |
| Đề nghị mua / PO / Nhập kho | PK1 tổng hợp cuối ngày: Nợ 152/153/156 / Có 331 |
| Hóa đơn bán hàng | PK1 tổng hợp: Nợ 131 / Có 511+3331 và Nợ 632 / Có 155 |
| Xuất kho / COGS | Bao gồm trong PK1 bán hàng |
| Thanh toán lương | PC1 hoặc BN1 tổng hợp: Nợ 334 / Có 111/112 |

---

## 4. Lịch đối chiếu

### 4.1 Đối chiếu HÀNG NGÀY (trước 08:30 sáng hôm sau)

| # | Nội dung đối chiếu | Công cụ MiniERP | Ngưỡng cảnh báo |
| --- | --- | --- | --- |
| D-01 | **Tổng PS Nợ = Tổng PS Có** trong ngày | GET /api/v1/reports/trial-balance (fromDate=toDate=hôm qua) | ≠ 0 → báo ngay |
| D-02 | **Số dư TK tiền mặt (111)** khớp sổ quỹ | Account Ledger TK 111 | Sai lệch > 0 VND |
| D-03 | **Số dư TK tiền gửi NH (112)** khớp sao kê NH | Account Ledger TK 112 | Sai lệch > 0 VND |
| D-04 | **Số lượng chứng từ** nhập trong ngày khớp 2 hệ thống | Đếm voucher theo ngày | Lệch ≥ 1 chứng từ |
| D-05 | **Không có chứng từ draft** chưa ghi sổ cuối ngày | Lọc status='0' | Tồn tại draft |

**Người thực hiện:** Kế toán tổng hợp (mỗi sáng)
**Ghi vào:** RECONCILIATION-TEMPLATE.md (Bảng D — Hàng ngày)
**Thời hạn xử lý sai lệch:** Trong ngày làm việc hiện tại

---

### 4.2 Đối chiếu HÀNG TUẦN (thứ Sáu 16:00)

| # | Nội dung đối chiếu | Công cụ MiniERP | Ngưỡng cảnh báo |
| --- | --- | --- | --- |
| W-01 | **Bảng cân đối phát sinh** toàn kỳ đến tuần | CĐPS | Lệch TK bất kỳ |
| W-02 | **Số dư TK 131** (công nợ phải thu) theo từng KH | Account Ledger 131 | Sai lệch > 1,000 VND |
| W-03 | **Số dư TK 331** (công nợ phải trả) theo từng NCC | Account Ledger 331 | Sai lệch > 1,000 VND |
| W-04 | **Phát sinh TK 334** (lương) khớp bảng tính lương | Account Ledger 334 | Sai lệch > 0 VND |
| W-05 | **Số dư TK 152/153/156** khớp kiểm kê kho | Account Ledger 152 | Sai lệch > 0 VND |
| W-06 | **Số dư TK 211/2141** khớp sổ TSCĐ | Account Ledger 211 | Sai lệch > 0 VND |
| W-07 | **Số dư TK 242** khớp bảng phân bổ CCDC | Account Ledger 242 | Sai lệch > 0 VND |
| W-08 | **Số chi tiết NV khớp tổng hợp** TK 334/338 | CĐPS + ledger | Lệch bất kỳ |

**Người thực hiện:** Kế toán trưởng chủ trì, kế toán phần hành phối hợp
**Ghi vào:** RECONCILIATION-TEMPLATE.md (Bảng W — Hàng tuần)
**Thời hạn xử lý sai lệch:** Thứ Hai tuần sau trước 12:00

---

### 4.3 Đối chiếu CUỐI KỲ (ngày cuối tháng + 3 ngày làm việc)

| # | Nội dung đối chiếu | Công cụ MiniERP | Tiêu chí pass |
| --- | --- | --- | --- |
| M-01 | **B01 — Bảng cân đối kế toán** | GET /api/v1/reports/fs?report=B01 | Tổng TS = Tổng NV; khớp hệ thống cũ ≤ 1,000 VND |
| M-02 | **B02 — Kết quả kinh doanh** | GET /api/v1/reports/fs?report=B02 | Lợi nhuận trước thuế khớp ≤ 1,000 VND |
| M-03 | **B03 — Lưu chuyển tiền tệ** | GET /api/v1/reports/fs?report=B03 | Tiền cuối kỳ (line 70) = thực tế |
| M-04 | **CĐPS — Bảng cân đối số phát sinh** | Trial Balance | Tổng PS Nợ = PS Có; Tổng dư Nợ = dư Có |
| M-05 | **Sổ cái TK 111 vs sổ quỹ** | Account Ledger | Khớp 100% |
| M-06 | **Sổ cái TK 112 vs sao kê NH** | Account Ledger | Khớp 100% (trừ giao dịch chưa báo) |
| M-07 | **Sổ cái TK 131 vs sổ chi tiết KH** | Account Ledger | Tổng hợp = Chi tiết, 0 sai lệch chưa giải thích |
| M-08 | **Sổ cái TK 331 vs sổ chi tiết NCC** | Account Ledger | Tương tự TK 131 |
| M-09 | **Sổ cái TK 334 vs bảng lương** | Account Ledger | Khớp 100% |
| M-10 | **Sổ cái TK 338 vs bảng BHXH** | Account Ledger | Khớp 100% |
| M-11 | **Sổ cái TK 211/2141 vs sổ TSCĐ** | Account Ledger | Khớp 100% |
| M-12 | **Sổ cái TK 242 vs bảng phân bổ CCDC** | Account Ledger | Khớp 100% |
| M-13 | **Kết chuyển cuối kỳ** TK 5xx/6xx → 4212 | Closing entries | Sau kết chuyển: TK 5xx/6xx dư = 0 |
| M-14 | **Số dư đầu kỳ sau = cuối kỳ trước** | cdtk năm+1 | Khớp 100% |

**Người thực hiện:** Kế toán trưởng chủ trì
**Thời hạn:** Ngày cuối tháng + 3 ngày làm việc
**Điều kiện pass cuối kỳ:** Tất cả M-01 → M-14 đều PASS

---

## 5. Phân công trách nhiệm

| Vai trò | Họ tên | Trách nhiệm | Liên hệ |
| --- | --- | --- | --- |
| **Kế toán trưởng** | _________________ | Xác nhận mọi sai lệch, ký biên bản cuối kỳ, quyết định kéo dài/kết thúc song song | ________ |
| **Kế toán tổng hợp** | _________________ | Đối chiếu hàng ngày D-01→D-05, nhập PK1 tổng hợp | ________ |
| **Kế toán tiền mặt** | _________________ | Nhập PT1/PC1 song song, đối chiếu TK 111 | ________ |
| **Kế toán ngân hàng** | _________________ | Nhập BC1/BN1/UNC song song, đối chiếu TK 112 | ________ |
| **Kế toán công nợ** | _________________ | Đối chiếu TK 131/331 hàng tuần | ________ |
| **Kế toán lương** | _________________ | Tính lương song song, đối chiếu TK 334/338 | ________ |
| **Kế toán TSCĐ/CCDC** | _________________ | Nhập TSCĐ/CCDC song song, đối chiếu TK 211/242 | ________ |
| **Quản trị viên IT** | _________________ | Backup hàng ngày, xử lý sự cố kỹ thuật | ________ |
| **Trưởng phòng IT** | _________________ | Xác nhận các lỗi P0/P1, deploy bản vá | ________ |

---

## 6. Quy trình xử lý sai lệch

> [!CAUTION]
> **TUYỆT ĐỐI KHÔNG** được bỏ qua sai lệch chưa có giải thích chính thức bằng văn bản. Mọi sai lệch phải được ghi vào RECONCILIATION-TEMPLATE.md trong vòng 2 giờ phát hiện.

### 6.1 Phân loại sai lệch

| Loại | Định nghĩa | Thời hạn xử lý |
| --- | --- | --- |
| **Critical (C)** | Sai lệch tiền mặt/ngân hàng > 0 VND; CĐPS mất cân; B01 mất cân đối | **Trong ngày, dừng nhập nếu cần** |
| **Major (M)** | Sai lệch công nợ 131/331 > 1,000 VND; lương 334 bất kỳ | **2 ngày làm việc** |
| **Minor (m)** | Sai lệch làm tròn ≤ 1,000 VND đã giải thích được | **Cuối kỳ trước ký biên bản** |

### 6.2 Luồng xử lý

```
Phát hiện sai lệch
        ↓
Ghi ngay vào RECONCILIATION-TEMPLATE.md (< 2 giờ)
        ↓
Phân loại: Critical / Major / Minor
        ↓
Điều tra nguyên nhân (kế toán phần hành)
        ↓
Xác nhận nguyên nhân (kế toán trưởng)
        ↓
Sửa lỗi: trong hệ thống nào? Cả hai? Ghi rõ
        ↓
Xác nhận đã sửa và đối chiếu lại
        ↓
Đánh dấu RESOLVED trong RECONCILIATION-TEMPLATE.md
        ↓
Kế toán trưởng ký xác nhận
```

### 6.3 Nguyên nhân sai lệch điển hình và cách xử lý

| Nguyên nhân | Xử lý |
| --- | --- |
| Nhập vào hệ thống cũ nhưng quên nhập MiniERP | Nhập bổ sung MiniERP, ghi rõ lý do delay |
| Ngày hạch toán khác nhau (ví dụ: nhập trước/sau 24:00) | Điều chỉnh ngày trong MiniERP để khớp |
| TK sử dụng khác nhau | Xác nhận TK nào đúng nghiệp vụ, cập nhật mapping |
| Làm tròn số (đồng lẻ) | Ghi nhận là Minor, PK1 điều chỉnh cuối tháng |
| Lỗi phần mềm MiniERP | Ghi ticket, IT xử lý, không dùng workaround không kiểm soát |
| Hạch toán kép trong MiniERP mất cân | Dừng, báo IT ngay, không tiếp tục đến khi fix |

---

## 7. Điều kiện kết thúc chạy song song

### 7.1 Kết thúc đúng hạn (sau 1 kỳ)

**MiniERP đủ điều kiện thay thế hệ thống cũ khi ĐẦY ĐỦ các điều kiện sau:**

| # | Điều kiện | Người xác nhận | Chữ ký |
| --- | --- | --- | --- |
| 1 | **Không còn sai lệch tiền, kho, công nợ chưa giải thích** — tất cả sai lệch đã RESOLVED | Kế toán trưởng | _______ |
| 2 | **Sổ cái cân Nợ/Có** — CĐPS: Tổng PS Nợ = PS Có, Tổng dư Nợ = dư Có | Kế toán trưởng | _______ |
| 3 | **Số dư chi tiết khớp tổng hợp** — TK 111, 112, 131, 331, 334, 338, 211, 242 | Kế toán trưởng | _______ |
| 4 | **B01 (BCTC) khớp** hệ thống cũ ≤ 1,000 VND và lý do lệch đã giải thích | Kế toán trưởng | _______ |
| 5 | **B02, B03 lập được** và số liệu hợp lý | Kế toán trưởng | _______ |
| 6 | **Không còn lỗi P0/P1** — GO-LIVE-READINESS.md cập nhật PRODUCTION READY | Trưởng IT | _______ |
| 7 | **Người dùng nghiệp vụ ký xác nhận** đã thao tác thành thạo, không cần hỗ trợ liên tục | Từng kế toán viên | _______ |
| 8 | **Tất cả M-01→M-14** cuối kỳ đều PASS | Kế toán trưởng | _______ |

### 7.2 Kéo dài sang kỳ 2 nếu

- Còn sai lệch Critical chưa giải thích tại ngày cuối kỳ
- Lỗi P0 mới phát sinh trong kỳ
- Người dùng chưa thao tác độc lập được sau 3 tuần
- Kế toán trưởng không ký xác nhận

### 7.3 Dừng khẩn cấp nếu

- Phát hiện dữ liệu ct00 bị corrupt
- Sổ cái mất cân đối và không xác định được nguyên nhân trong 4 giờ
- Có giao dịch được post trong kỳ đã khóa mà không qua thủ tục mở kỳ

---

## 8. Lịch tổng thể kỳ song song

| Tuần | Hoạt động chính | Mốc quan trọng |
| --- | --- | --- |
| **T-2 (trước 2 tuần)** | Kiểm tra điều kiện tiên quyết, nhập số dư đầu kỳ | ✅ Sign-off điều kiện tiên quyết |
| **T-1 (tuần trước)** | Nhập danh mục, test nghiệm thu cuối, huấn luyện | ✅ Tập huấn xong |
| **Ngày D** | Bắt đầu kỳ song song, nhập song song từ ngày đầu tiên | ✅ Kick-off meeting |
| **D+7 (tuần 1)** | Đối chiếu W-01 lần đầu | ✅ Báo cáo tuần 1 |
| **D+14 (tuần 2)** | Đối chiếu W-02, review sai lệch tích lũy | ✅ Báo cáo tuần 2 |
| **D+21 (tuần 3)** | Đối chiếu W-03, tính lương song song | ✅ Lương đối chiếu |
| **D+30 (cuối kỳ)** | Kết chuyển cuối kỳ, đối chiếu M-01→M-14 | ✅ Biên bản cuối kỳ |
| **D+33** | Ký biên bản kết thúc song song / quyết định kéo dài | ✅ Go/No-Go decision |

---

## 9. Rủi ro và phương án dự phòng

| Rủi ro | Xác suất | Ảnh hưởng | Phương án xử lý |
| --- | --- | --- | --- |
| Lỗi P0 mới phát sinh | Thấp | Cao | Dừng song song, fix, restart |
| Kế toán viên nhập thiếu vào MiniERP | Cao | Trung bình | Checklist cuối ngày, supervisor review |
| Hệ thống MiniERP chậm giờ cao điểm | Trung bình | Thấp | Tối ưu query, thêm index |
| Sai lệch không tìm được nguyên nhân | Thấp | Cao | Escalate ngay lên kế toán trưởng + IT |
| Kế toán trưởng không có thời gian | Trung bình | Cao | Bổ nhiệm người thay thế trước kỳ |
| Dữ liệu đầu kỳ nhập sai | Trung bình | Cao | Kiểm tra lại số dư trước D, có thủ tục hiệu chỉnh |

---

*Tài liệu liên quan:*

- [RECONCILIATION-TEMPLATE.md](file:///f:/MiniERP/docs/go-live/RECONCILIATION-TEMPLATE.md) — Mẫu ghi nhận sai lệch
- [GO-LIVE-READINESS.md](file:///f:/MiniERP/docs/project-audit/GO-LIVE-READINESS.md) — Chốt tình trạng sẵn sàng
- [CHECKPOINT.md](file:///f:/MiniERP/docs/project-audit/CHECKPOINT.md) — Lịch sử audit
