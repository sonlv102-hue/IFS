# GO-LIVE READINESS — Chốt tình trạng sẵn sàng vận hành MiniERP

**Ngày đánh giá:** 2026-07-05
**Phiên bản:** Đánh giá lần 1
**Nguồn dữ liệu:** CHECKPOINT.md, 03-accounting-core-audit.md, 06-gap-analysis.md, modules/report-tt99.md, integration/*.md, acceptance/BK-T01.md

---

## 1. Lỗi P0 còn tồn tại

> [!CAUTION]
> 3 lỗi P0 chưa được sửa — tất cả nằm trong lõi hạch toán kế toán.

| # | Mã | Mô tả | Nguồn | Ảnh hưởng |
|---|---|---|---|---|
| 1 | ACC-P0-01 | **Khóa sổ (Period Lock) vô hiệu** đối với Sửa/Xóa/Post/Unpost chứng từ | 03-accounting-core-audit §2.1 | Số liệu kỳ đã khóa có thể bị sửa đổi → BCTC không đáng tin cậy |
| 2 | ACC-P0-02 | **Admin bypass khóa kỳ** — role admin bỏ qua kiểm tra period lock | 03-accounting-core-audit §2.2 | Admin sửa dữ liệu đã khóa mà không có audit trail |
| 3 | ACC-P0-03 | **Voucher Service không validate TK tổng hợp/TK rác** — cho phép hạch toán vào TK cha hoặc TK không tồn tại | 03-accounting-core-audit §2.3 | Sổ cái chứa dữ liệu không hợp lệ → CĐPS sai |

---

## 2. Lỗi P1 còn tồn tại

| # | Mã | Mô tả | Nguồn |
|---|---|---|---|
| 1 | ACC-P1-01 | Thiếu UNIQUE constraint `(source_module, source_ref)` trên `acc_events` → risk hạch toán trùng | 03-accounting-core-audit §2.4 |
| 2 | ACC-P1-02 | Hoàn tác hạch toán bằng DELETE trực tiếp ct00 — mất lịch sử sổ cái | 03-accounting-core-audit §2.5 |
| 3 | ACC-P1-03 | Thiếu FK giữa ct00 ↔ dmtk/dmkh | 03-accounting-core-audit §2.6 |
| 4 | RPT-04 | Thiếu Excel export Sổ cái | report-tt99.md |
| 5 | RPT-06 | Thiếu Excel export Sổ nhật ký chung | report-tt99.md |
| 6 | RPT-12 | B02 (KQKD) thiếu view giao diện riêng | report-tt99.md |
| 7 | RPT-15 | B03 (LCTT) thiếu view giao diện riêng | report-tt99.md |
| 8 | RPT-19 | Thuyết minh BCTC (B05-DN) chưa triển khai | report-tt99.md |
| 9 | RPT-20 | Thiếu sổ chi tiết công nợ phải thu theo đối tác | report-tt99.md |
| 10 | RPT-22 | Thiếu sổ chi tiết công nợ phải trả theo đối tác | report-tt99.md |
| 11 | RPT-24 | Thiếu Sổ TSCĐ theo mẫu TT99 | report-tt99.md |
| 12 | RPT-26 | Thiếu Sổ CCDC theo mẫu | report-tt99.md |
| 13 | RPT-27 | Thiếu Sổ chi phí SX / Thẻ giá thành | report-tt99.md |
| 14 | PAY-01 | Thanh toán lương chưa triển khai (Nợ 334/Có 111) | payroll-cycle.md |
| 15 | PAY-02 | Điều chỉnh công chỉ có schema, không có API/UI | payroll-cycle.md |
| 16 | PAY-03 | Phiếu lương không có UI (API tồn tại) | payroll-cycle.md |
| 17 | PAY-04 | Báo cáo lương = 0 | payroll-cycle.md |

---

## 3. Chức năng cốt lõi còn PARTIAL / BROKEN / TODO

### PARTIAL (có backend nhưng chưa đầy đủ)

| Chức năng | Thiếu gì |
|---|---|
| Danh mục TK ngân hàng (bank-accounts) | Thiếu test tích hợp (BK-T03) |
| Ủy nhiệm chi (bank-unc) | Thiếu test tích hợp (BK-T04) |
| Báo cáo B02/B03 | API hoạt động, thiếu view riêng |
| Sổ quỹ / Sổ TGNH | Dùng chung view cash-ledger, thiếu mẫu TT99 riêng |
| Phiếu lương | API tồn tại, không có UI/print |
| Điều chỉnh công | Schema tồn tại, không có API/UI |

### TODO (chưa có backend)

| Nhóm | Số mục menu | Ghi chú |
|---|---|---|
| Mua hàng (PR→PO→GR→Invoice) | — | Chưa thiết kế |
| Bán hàng (SO→Delivery→Invoice) | — | Chưa thiết kế |
| Công nợ phải thu (AR) | 16 mục | Chỉ có danh mục KH |
| Công nợ phải trả (AP) | 16 mục | Dashboard query 331 |
| Tồn kho & Kho | 17 mục | Chờ Blueprint ERP |
| Chi phí & Giá thành | 22 mục | Chờ Blueprint ERP |
| Sản xuất | 0 mục (logic) | Chờ Blueprint ERP |
| Ngân sách | 15 mục | Chưa thiết kế |
| Thuế | — | TNCN chưa có component |
| Thuyết minh BCTC (B05) | 1 mục | Chưa có template |

**Tổng:** 55 DONE / ~6 PARTIAL / 186 TODO trên 241 menu items.

---

## 4. Chức năng DONE chưa có biên bản nghiệm thu

| Chức năng | FEATURE_REGISTRY | Biên bản |
|---|---|---|
| Phiếu kế toán (PK1) | done | ❌ Chưa có |
| Phiếu thu (PT1) | done | ❌ Chưa có |
| Phiếu chi (PC1) | done | ❌ Chưa có |
| Báo Có (BC1) | done | ❌ Chưa có |
| Báo Nợ (BN1) | done | ❌ Chưa có |
| Bảng CĐPS | done | ❌ Chưa có |
| Sổ chi tiết TK | done | ❌ Chưa có |
| Sổ nhật ký chung | done | ❌ Chưa có |
| BCTC TT99 (B01) | done | ❌ Chưa có |
| Tài sản cố định | done | ❌ Chưa có |
| Công cụ dụng cụ | done | ❌ Chưa có |
| Tiền lương | done | ❌ Chưa có |
| BHXH & Công đoàn | done | ❌ Chưa có |
| Kết chuyển cuối kỳ | done | ❌ Chưa có |
| Thiết lập doanh nghiệp | done | ❌ Chưa có |
| Dashboard | done | ❌ Chưa có |
| BK-T01 (Migration NH) | done | ✅ [BK-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/BK-T01.md) |

> [!WARNING]
> 16/17 chức năng DONE chưa có biên bản nghiệm thu chính thức. Chỉ BK-T01 có biên bản.

---

## 5. Các test đang fail

| Test suite | Kết quả | Ghi chú |
|---|---|---|
| `testBankMigration.js` | ✅ 16/16 PASS | Schema test |
| `testBankMigrationAcceptance.js` | ✅ 27/27 PASS | Acceptance test |
| `testBankMenu.js` | ✅ 50/50 PASS | Navigation test |
| Full test suite | ❓ Chưa chạy | Không có lệnh `npm test` hoặc CI/CD |

> [!NOTE]
> Không phát hiện test fail. Tuy nhiên, test coverage rất thấp — chỉ có 93 test cho module Ngân hàng. Các module DONE khác (voucher, TSCĐ, CCDC, lương, BHXH, báo cáo) **chưa có test suite riêng** ngoài `testReports.js`.

---

## 6. Vấn đề CHẶN triển khai production

| # | Vấn đề | Lý do chặn | Hành động cần thiết |
|---|---|---|---|
| 1 | **3 lỗi P0 accounting core** | Dữ liệu kỳ đã khóa có thể bị sửa → BCTC không tin cậy | Sửa `checkDateLocked` trong voucherController + bỏ admin bypass + thêm validateDetailAccount vào VoucherService |
| 2 | **Thiếu UNIQUE acc_events** | Risk hạch toán trùng (lương, BHXH, khấu hao) | ALTER TABLE ADD UNIQUE constraint |
| 3 | **Voucher sử dụng TK tổng hợp** | Sổ cái chứa dữ liệu sai → CĐPS, BCTC lệch | Thêm validateDetailAccount vào voucherService.js |
| 4 | **Chưa có test cho modules DONE** | Không thể verify regression khi sửa P0 | Cần ít nhất smoke test cho 5 loại voucher + posting |
| 5 | **16 chức năng DONE thiếu biên bản** | Không có baseline nghiệm thu | Cần nghiệm thu trước go-live |

---

## 7. Vấn đề CÓ THỂ chuyển sang giai đoạn sau

| # | Vấn đề | Lý do có thể hoãn |
|---|---|---|
| 1 | Module mua/bán hàng (PUR-01, SAL-01) | Chờ Blueprint ERP, workaround bằng PK1/BC1/BN1 |
| 2 | Module sản xuất/tồn kho (PRD-01→06) | Chờ Blueprint ERP, workaround bằng PK1 |
| 3 | Ngân sách (15 mục menu) | Chưa thiết kế, không ảnh hưởng hạch toán |
| 4 | Thuyết minh BCTC B05-DN (RPT-19) | Có thể soạn ngoài hệ thống |
| 5 | Sổ TSCĐ/CCDC mẫu TT99 (RPT-24, 26) | View FA/CCDC hoạt động, thiếu mẫu in chuẩn |
| 6 | Báo cáo quản trị (7 mục) | Không bắt buộc pháp lý |
| 7 | B03 phương pháp gián tiếp (RPT-17) | Phương pháp trực tiếp đã hoạt động |
| 8 | Excel export sổ cái/NKC (RPT-04, 06) | Xem online hoạt động, in Excel chưa có |
| 9 | Sổ quỹ/TGNH mẫu riêng (RPT-23) | Dùng chung cash-ledger, đúng data |
| 10 | Tuổi nợ AR/AP (RPT-21) | Chưa có module AR/AP đầy đủ |
| 11 | View riêng B02/B03 (RPT-12, 15) | Truy cập qua tab tt200 chung vẫn được |
| 12 | Thanh toán lương tự động (PAY-01) | Workaround bằng PC1/BN1 |
| 13 | Phiếu lương UI/PDF (PAY-03) | API tồn tại, có thể bổ sung sau |
| 14 | Báo cáo lương/BHXH (PAY-04) | Xem trong modal run detail |
| 15 | Provisional lines B01 (RPT-08) | Cần input kế toán trưởng |

---

## 8. KẾT LUẬN

# ⚠️ NOT READY

**MiniERP chưa sẵn sàng triển khai production.**

### Lý do chính:

1. **3 lỗi P0 trong lõi hạch toán** — khóa kỳ vô hiệu, admin bypass, TK tổng hợp không validate. Dữ liệu sổ cái (ct00) không đảm bảo tính toàn vẹn → mọi BCTC dựa trên ct00 đều không đáng tin cậy.

2. **Risk hạch toán trùng** — thiếu UNIQUE constraint trên acc_events. Module lương, BHXH, khấu hao có thể ghi sổ 2 lần cho cùng một kỳ.

3. **16/17 chức năng DONE chưa nghiệm thu** — không có baseline để xác nhận chức năng hoạt động đúng.

### Điều kiện chuyển sang PILOT READY:

| # | Điều kiện | Ước lượng |
|---|---|---|
| 1 | Sửa 3 lỗi P0 (khóa kỳ + admin bypass + validate TK) | 1 ngày |
| 2 | Thêm UNIQUE constraint acc_events | 0.5 ngày |
| 3 | Nghiệm thu 5 loại voucher (PK1/PT1/PC1/BC1/BN1) | 2 ngày |
| 4 | Nghiệm thu posting engine + closing entries | 1 ngày |
| 5 | Nghiệm thu BCTC TT99 (B01/B02/B03) | 1 ngày |
| 6 | Smoke test toàn hệ thống | 1 ngày |
| **Tổng** | | **~6.5 ngày** |

### Điều kiện chuyển sang PRODUCTION READY:

Tất cả điều kiện PILOT + thêm:

| # | Điều kiện | Ước lượng |
|---|---|---|
| 7 | Nghiệm thu còn lại (TSCĐ, CCDC, Lương, BHXH, Dashboard, Thiết lập) | 4 ngày |
| 8 | Excel export sổ cái + NKC | 2 ngày |
| 9 | View riêng B02/B03 | 2 ngày |
| 10 | Sổ chi tiết công nợ theo đối tác (AR/AP) | 3 ngày |
| 11 | Test regression suite đầy đủ | 3 ngày |
| 12 | CI/CD pipeline | 2 ngày |
| **Tổng thêm** | | **~16 ngày** |

---

## Bản đồ trạng thái hệ thống

```mermaid
pie title "241 Menu Items — Trạng thái"
    "DONE (55)" : 55
    "PARTIAL (6)" : 6
    "TODO (180)" : 180
```

```mermaid
flowchart TB
    subgraph DONE["✅ DONE — Hoạt động"]
        V["5 loại Voucher<br/>PK1/PT1/PC1/BC1/BN1"]
        GL["Sổ cái ct00<br/>+ History"]
        POST["Posting Engine<br/>+ Voucher Service"]
        RPT["BCTC TT99<br/>B01/B02/B03"]
        TB["Bảng CĐPS<br/>+ Sổ chi tiết"]
        FA["TSCĐ + CCDC<br/>+ Khấu hao/Phân bổ"]
        PAY["Lương + BHXH<br/>+ Công đoàn"]
        CLOSE["Kết chuyển<br/>cuối kỳ"]
    end

    subgraph PARTIAL["⚠️ PARTIAL"]
        UNC["UNC (thiếu test)"]
        BANK["Danh mục TK NH"]
        B02["B02/B03 view"]
    end

    subgraph TODO["❌ TODO — Chưa triển khai"]
        PUR["Mua hàng"]
        SAL["Bán hàng"]
        INV["Tồn kho"]
        PROD["Sản xuất"]
        AR["Công nợ PT"]
        AP["Công nợ PP"]
        BUD["Ngân sách"]
    end

    subgraph BLOCKER["🔴 P0 BLOCKER"]
        P0["3 lỗi lõi<br/>hạch toán"]
    end

    P0 -->|chặn| GL
    GL --> RPT
    GL --> TB
    POST --> GL
    V --> POST
    FA --> POST
    PAY --> POST
    CLOSE --> GL
    UNC --> POST
```
