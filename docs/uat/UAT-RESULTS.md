# UAT-RESULTS — Kết quả Kiểm thử Chấp nhận Người dùng

**Dự án:** MiniERP
**Phiên bản:** 1.0
**Ngày bắt đầu UAT:** ___________
**Ngày kết thúc UAT:** ___________
**Môi trường:** Staging (`MinERP_DEV`)
**Kế hoạch gốc:** [UAT-PLAN.md](./UAT-PLAN.md)
**Danh sách lỗi:** [UAT-ISSUES.md](./UAT-ISSUES.md)

> [!CAUTION]
> Tài liệu này chỉ ghi nhận kết quả thực tế. Không sửa code trong quá trình UAT.
> Mỗi lỗi phát hiện phải được tạo thành ticket riêng trong UAT-ISSUES.md.

---

## Tổng quan kết quả

| Tổng kịch bản | PASS | FAIL | SKIP | Tỷ lệ PASS |
|---|---|---|---|---|
| 27 | ___ | ___ | ___ | ___% |

| Ưu tiên | Tổng | PASS | FAIL | SKIP |
| --- | --- | --- | --- | --- |
| P0 | 21 | ___ | ___ | ___ |
| P1 | 3 | ___ | ___ | ___ |
| P2 | 3 | ___ | ___ | ___ |
| P3 | 0 | — | — | — |

**Kết luận sơ bộ:** [ ] PILOT READY &nbsp;&nbsp; [ ] NOT READY &nbsp;&nbsp; [ ] CẦN THÊM THÔNG TIN

---

## Mẫu điền kết quả từng kịch bản

```
Trạng thái: [ ] PASS  [ ] FAIL  [ ] SKIP
Kết quả thực tế: 
Sai lệch so với kỳ vọng:
Bằng chứng (screenshot/log): 
Ticket lỗi (nếu FAIL): UAT-ISSUE-xxx
Người nghiệm thu:
Ngày:
```

---

## CY04 — Ngân hàng & Quỹ

---

### UAT-04-01 — Tạo tài khoản ngân hàng mới

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Dữ liệu đầu vào thực tế** | ___________ |
| **Kết quả mong đợi** | BK001 xuất hiện trong danh sách; TK sổ cái 1121 liên kết; Số dư = số dư TK 1121 |
| **Kết quả thực tế** | ___________ |
| **Sai lệch (nếu có)** | ___________ |
| **Bút toán phát sinh thực tế** | Không |
| **Test tự động** | `node src/config/testBankMigration.js` → ___ / 16 PASS |
| **Bằng chứng** | [ ] Screenshot | [ ] Log API | [ ] Không có |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-04-02 — Phiếu thu tiền mặt (PT1)

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Dữ liệu đầu vào thực tế** | Ngày: 15/06/2026; KH001; 50,000,000 VNĐ |
| **Kết quả mong đợi** | Status=Posted; ct00: Nợ 1111/Có 131=50tr |
| **Kết quả thực tế** | ___________ |
| **Bút toán phát sinh thực tế** | Nợ _____ / Có _____ : ___________ |
| **Khớp kỳ vọng?** | `[ ] Khớp hoàn toàn  [ ] Sai TK  [ ] Sai số tiền  [ ] Lỗi khác` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-04-03 — Phiếu chi tiền mặt (PC1)

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | Status=Posted; ct00: Nợ 331/Có 1111=30tr |
| **Kết quả thực tế** | ___________ |
| **Bút toán phát sinh thực tế** | Nợ _____ / Có _____ : ___________ |
| **Khớp kỳ vọng?** | `[ ] Khớp  [ ] Sai` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-04-04 — Báo Có ngân hàng (BC1)

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | Status=Posted; ct00: Nợ 1121/Có 131=100tr |
| **Kết quả thực tế** | ___________ |
| **Bút toán phát sinh thực tế** | Nợ _____ / Có _____ : ___________ |
| **Khớp kỳ vọng?** | `[ ] Khớp  [ ] Sai` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-04-05 — Ủy nhiệm chi (UNC)

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | UNC status=posted; ct00: Nợ 331/Có 1121=80tr; acc_events ghi UNC_PAID |
| **Kết quả thực tế** | ___________ |
| **Vòng đời UNC** | draft→pending: `[ ]OK` → approved: `[ ]OK` → sent: `[ ]OK` → paid: `[ ]OK` → posted: `[ ]OK` |
| **acc_events ghi nhận** | `[ ] Có bản ghi UNC_PAID  [ ] Không có  [ ] Bị trùng` |
| **Bút toán phát sinh thực tế** | Nợ _____ / Có _____ : ___________ |
| **Test tự động** | `node src/config/testBankMigrationAcceptance.js` → ___ / 27 PASS |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

## CY06 — Tài sản cố định (TSCĐ)

---

### UAT-06-01 — Ghi nhận TSCĐ mới

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | TS001 active; KH tháng = 2,000,000; Giá trị còn lại = 120,000,000 |
| **Kết quả thực tế** | ___________ |
| **KH tháng tính ra** | ___________ |
| **Giá trị còn lại hiển thị** | ___________ |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-06-02 — Tính và hạch toán khấu hao tháng 6/2026

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | KH = 2,000,000; ct00: Nợ 6274/Có 2141=2tr; Còn lại TS001=118tr |
| **KH thực tế tính ra** | ___________ |
| **Kết quả thực tế** | ___________ |
| **Bút toán phát sinh thực tế** | Nợ _____ / Có _____ : ___________ |
| **Khớp kỳ vọng?** | `[ ] Khớp  [ ] Sai số tiền  [ ] Sai TK  [ ] Lỗi khác` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-06-03 — Thanh lý TSCĐ

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | TS=inactive; Bút toán xóa sổ + lãi/lỗ thanh lý |
| **Kết quả thực tế** | ___________ |
| **Bút toán phát sinh thực tế** | ___________ |
| **Lãi/Lỗ thanh lý** | ___________ |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

## CY07 — Công cụ dụng cụ & CPTT (CCDC)

---

### UAT-07-01 — Ghi nhận CCDC mới

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | CC001 trong danh sách; Phân bổ tháng = 2,000,000 |
| **Phân bổ tháng tính ra** | ___________ |
| **Kết quả thực tế** | ___________ |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-07-02 — Phân bổ CCDC tháng 6/2026

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | Phân bổ=2,000,000; ct00: Nợ 6273/Có 2423=2tr |
| **Phân bổ thực tế** | ___________ |
| **Kết quả thực tế** | ___________ |
| **Bút toán phát sinh thực tế** | Nợ _____ / Có _____ : ___________ |
| **Khớp kỳ vọng?** | `[ ] Khớp  [ ] Sai` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

## CY09 — Nhân sự & Tiền lương

---

### UAT-09-01 — Import chấm công

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | 4 bản ghi trong hr_attendance; 0 lỗi |
| **Số bản ghi thực tế** | ___________ |
| **Lỗi validate (nếu có)** | ___________ |
| **Idempotent (import lại)** | `[ ] OK (không trùng)  [ ] Bị trùng` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-09-02 — Tính lương tháng 6/2026

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | NV001 LUONG_TG≈8,461,538; NV002≈11,538,462; status='0' |
| **NV001 lương TG thực tế** | ___________ |
| **NV002 lương TG thực tế** | ___________ |
| **Trace có đầy đủ?** | `[ ] Có  [ ] Không` |
| **Chênh lệch (nếu có)** | ___________ |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-09-03 — Tính BHXH & Công đoàn

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | NV001 DN=2,150,000; NLĐ=1,050,000; NV002 DN=3,225,000; NLĐ=1,575,000; KPCD=500,000 |
| **NV001 DN thực tế** | ___________ |
| **NV001 NLĐ thực tế** | ___________ |
| **NV002 DN thực tế** | ___________ |
| **NV002 NLĐ thực tế** | ___________ |
| **KPCD thực tế** | ___________ |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-09-04 — Duyệt và hạch toán bảng lương

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | pr_runs status='2'; ins_runs status='2'; 4 event trong ct00 |
| **pr_runs status thực tế** | ___________ |
| **ins_runs status thực tế** | ___________ |
| **PR_SALARY** | Nợ ___/ Có___ : ___ | `[ ] PASS  [ ] FAIL` |
| **PR_DEDUCT** | Nợ ___/ Có___ : ___ | `[ ] PASS  [ ] FAIL` |
| **INS_EMPLOYER** | Nợ ___/ Có___ : ___ | `[ ] PASS  [ ] FAIL` |
| **INS_EMPLOYEE** | Nợ ___/ Có___ : ___ | `[ ] PASS  [ ] FAIL` |
| **acc_events trùng?** | `[ ] Không trùng  [ ] Bị trùng` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-09-05 — Thanh toán lương (Workaround PC1)

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Tổng lương thực lĩnh tính được** | ___________ |
| **Kết quả mong đợi** | PC1 posted; ct00: Nợ 334/Có 1111 |
| **Kết quả thực tế** | ___________ |
| **Ghi chú workaround** | PAY-01 chưa triển khai — dùng PC1 thủ công |
| **Ticket tham chiếu** | PAY-01 |
| **Người nghiệm thu** | ___________ |

---

## CY05 — Công nợ

---

### UAT-05-01 — Công nợ phải thu TK 131

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | TK 131 Có 150tr cho KH001; Số dư khớp |
| **Phát sinh Có KH001 thực tế** | ___________ |
| **Số dư TK 131 cuối kỳ** | ___________ |
| **Khớp kỳ vọng?** | `[ ] Khớp  [ ] Sai` |
| **Ghi chú** | RPT-20: Sổ chi tiết AR theo đối tác chưa có → dùng sổ chi tiết TK thay thế |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-05-02 — Công nợ phải trả TK 331

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | TK 331 Nợ 110tr cho NCC001; Số dư khớp |
| **Phát sinh Nợ NCC001 thực tế** | ___________ |
| **Số dư TK 331 cuối kỳ** | ___________ |
| **Khớp kỳ vọng?** | `[ ] Khớp  [ ] Sai` |
| **Ghi chú** | RPT-22: Sổ chi tiết AP theo đối tác chưa có → dùng sổ chi tiết TK thay thế |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

## CY10 — Thuế & Báo cáo TT99

---

### UAT-10-01 — Bảng cân đối phát sinh (CĐPS)

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Tổng phát sinh Nợ** | ___________ |
| **Tổng phát sinh Có** | ___________ |
| **Cân đối Nợ = Có?** | `[ ] CÓ (PASS)  [ ] KHÔNG (FAIL — tạo ticket ngay)` |
| **TK tổng hợp có số dư?** | `[ ] Không có  [ ] Có (liệt kê): ___________` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-10-02 — Nhật ký chung (NKC)

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Tổng Nợ NKC** | ___________ |
| **Tổng Có NKC** | ___________ |
| **Tất cả chứng từ posted xuất hiện?** | `[ ] Có  [ ] Thiếu (liệt kê): ___________` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-10-03 — Sổ chi tiết TK 1111

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Số dư đầu kỳ** | ___________ |
| **PT1 +50tr hiển thị?** | `[ ] Có  [ ] Không` |
| **PC1 -30tr hiển thị?** | `[ ] Có  [ ] Không` |
| **Số dư cuối kỳ thực tế** | ___________ |
| **Số dư cuối kỳ tính toán** | Số dư đầu + 50tr - 30tr = ___________ |
| **Khớp?** | `[ ] Có  [ ] Không` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-10-04 — Bảng cân đối kế toán B01-DN

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Tổng Tài sản** | ___________ |
| **Tổng Nguồn vốn** | ___________ |
| **Cân đối TS = NV?** | `[ ] CÓ (PASS)  [ ] KHÔNG (FAIL — tạo ticket ngay)` |
| **Tiền mặt B01 khớp sổ quỹ?** | `[ ] Có  [ ] Không` |
| **TSCĐ ròng khớp CĐPS?** | `[ ] Có  [ ] Không` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-10-05 — Báo cáo KQKD B02-DN

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Chi phí lương (622/642) trên B02** | ___________ |
| **Chi phí lương theo CĐPS** | ___________ |
| **Khớp?** | `[ ] Có  [ ] Không` |
| **Chi phí KH (627) trên B02** | ___________ |
| **Chi phí KH theo CĐPS** | ___________ |
| **Khớp?** | `[ ] Có  [ ] Không` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-10-06 — Kết chuyển cuối kỳ tháng 6/2026

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Bút toán kết chuyển thực tế** | ___________ |
| **TK 511 sau KC = 0?** | `[ ] Có  [ ] Không` |
| **TK 632 sau KC = 0?** | `[ ] Có  [ ] Không` |
| **TK 641/642 sau KC = 0?** | `[ ] Có  [ ] Không` |
| **TK 911 sau KC = 0?** | `[ ] Có  [ ] Không` |
| **TK 421 = lợi nhuận ròng?** | `[ ] Có  [ ] Không` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

### UAT-10-07 — Kiểm thử Khóa kỳ (ACC-P0-01)

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kỳ đã khóa** | 05/2026 |
| **Thử tạo chứng từ ngày** | 15/05/2026 |
| **HTTP Response nhận được** | ___________ |
| **Kết quả thực tế** | `[ ] HTTP 400 (PASS — khóa kỳ hoạt động)  [ ] HTTP 201/200 (FAIL — ACC-P0-01 xác nhận)` |
| **Chứng từ có được tạo không?** | `[ ] Không (tốt)  [ ] Có (lỗi nghiêm trọng)` |
| **Bằng chứng** | ___________ |
| **Ticket lỗi** | Nếu FAIL → tạo UAT-ISSUE-001 (ACC-P0-01) |
| **Người nghiệm thu** | ___________ |

> [!WARNING]
> Theo phân tích GO-LIVE-READINESS, ACC-P0-01 được xác nhận là lỗi P0 chưa sửa. Kịch bản này có khả năng cao sẽ FAIL.

---

## CY01 — Mua hàng (Workaround)

---

### UAT-01-01 — Hóa đơn mua hàng bằng PK1

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | ct00: Nợ 156+133=Có 331=220tr |
| **Kết quả thực tế** | ___________ |
| **Bút toán thực tế** | ___________ |
| **Bằng chứng** | ___________ |
| **Ghi chú workaround** | PUR module TODO — workaround thủ công |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

## CY02 — Bán hàng (Workaround)

---

### UAT-02-01 — Doanh thu bán hàng bằng PK1

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | ct00: Nợ 131=Có 511+Có 3331=330tr |
| **Kết quả thực tế** | ___________ |
| **Bút toán thực tế** | ___________ |
| **Bằng chứng** | ___________ |
| **Ghi chú workaround** | SAL module TODO — workaround thủ công |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

## CY03 — Kho (Workaround)

---

### UAT-03-01 — Giá vốn hàng bán bằng PK1

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[ ] PASS  [ ] FAIL  [ ] SKIP` |
| **Ngày thực hiện** | ___________ |
| **Người thực hiện** | ___________ |
| **Kết quả mong đợi** | ct00: Nợ 632/Có 156=180tr |
| **Kết quả thực tế** | ___________ |
| **Bút toán thực tế** | ___________ |
| **Bằng chứng** | ___________ |
| **Ghi chú workaround** | INV module TODO — workaround thủ công |
| **Ticket lỗi** | ___________ |
| **Người nghiệm thu** | ___________ |

---

## CY08 — Sản xuất & Giá thành

| Trường | Nội dung |
| --- | --- |
| **Trạng thái** | `[x] SKIP` |
| **Lý do** | Module sản xuất chưa triển khai — chờ Blueprint ERP dệt-may |
| **Ngày ghi nhận** | ___________ |
| **Người ghi nhận** | ___________ |

---

## Bảng tổng hợp kết quả cuối

| # | Mã kịch bản | Chu trình | Ưu tiên | Trạng thái | Ticket lỗi |
| --- | --- | --- | --- | --- | --- |
| 1 | UAT-04-01 | Ngân hàng & Quỹ | P0 | ___ | ___ |
| 2 | UAT-04-02 | Ngân hàng & Quỹ | P0 | ___ | ___ |
| 3 | UAT-04-03 | Ngân hàng & Quỹ | P0 | ___ | ___ |
| 4 | UAT-04-04 | Ngân hàng & Quỹ | P0 | ___ | ___ |
| 5 | UAT-04-05 | Ngân hàng & Quỹ | P0 | ___ | ___ |
| 6 | UAT-06-01 | TSCĐ | P0 | ___ | ___ |
| 7 | UAT-06-02 | TSCĐ | P0 | ___ | ___ |
| 8 | UAT-06-03 | TSCĐ | P0 | ___ | ___ |
| 9 | UAT-07-01 | CCDC | P0 | ___ | ___ |
| 10 | UAT-07-02 | CCDC | P0 | ___ | ___ |
| 11 | UAT-09-01 | Nhân sự & Lương | P0 | ___ | ___ |
| 12 | UAT-09-02 | Nhân sự & Lương | P0 | ___ | ___ |
| 13 | UAT-09-03 | Nhân sự & Lương | P0 | ___ | ___ |
| 14 | UAT-09-04 | Nhân sự & Lương | P0 | ___ | ___ |
| 15 | UAT-09-05 | Nhân sự & Lương | P1 | ___ | PAY-01 |
| 16 | UAT-05-01 | Công nợ | P1 | ___ | ___ |
| 17 | UAT-05-02 | Công nợ | P1 | ___ | ___ |
| 18 | UAT-10-01 | Báo cáo TT99 | P0 | ___ | ___ |
| 19 | UAT-10-02 | Báo cáo TT99 | P0 | ___ | ___ |
| 20 | UAT-10-03 | Báo cáo TT99 | P0 | ___ | ___ |
| 21 | UAT-10-04 | Báo cáo TT99 | P0 | ___ | ___ |
| 22 | UAT-10-05 | Báo cáo TT99 | P0 | ___ | ___ |
| 23 | UAT-10-06 | Báo cáo TT99 | P0 | ___ | ___ |
| 24 | UAT-10-07 | Báo cáo TT99 | P0 | ___ | ___ |
| 25 | UAT-01-01 | Mua hàng | P2 | ___ | ___ |
| 26 | UAT-02-01 | Bán hàng | P2 | ___ | ___ |
| 27 | UAT-03-01 | Kho | P2 | ___ | ___ |

---

## Chữ ký nghiệm thu UAT

| Vai trò | Họ tên | Ngày | Chữ ký |
| --- | --- | --- | --- |
| Kế toán trưởng | ___________ | ___________ | ___________ |
| Trưởng nhóm IT | ___________ | ___________ | ___________ |
| Đại diện ban lãnh đạo | ___________ | ___________ | ___________ |

---

*Tài liệu lưu tại: `docs/uat/UAT-RESULTS.md`*
