# Kiểm thử Tích hợp — Chu trình Tiền lương

**Ngày:** 2026-07-05
**Phạm vi:** Import chấm công → Điều chỉnh công → Tính lương → BHXH → Công đoàn → Duyệt bảng lương → Hạch toán lương → Thanh toán → Phiếu lương → Báo cáo

---

## Tổng quan

Chu trình lương là **chu trình hoàn chỉnh nhất** trong MiniERP. Các bước cốt lõi (1, 3–7) hoạt động end-to-end với posting engine tích hợp. Tuy nhiên còn 3 bước quan trọng chưa hoàn thiện: điều chỉnh công (PARTIAL), thanh toán lương (TODO), phiếu lương (PARTIAL).

```mermaid
flowchart LR
    A["1. Import công"] --> B["2. Điều chỉnh"]
    B --> C["3. Tính lương"]
    C --> D["4. BHXH"]
    C --> E["5. Công đoàn"]
    D --> F["6. Duyệt"]
    E --> F
    F --> G["7. Hạch toán"]
    G --> H["8. Thanh toán"]
    H --> I["9. Phiếu lương"]
    G --> J["10. Báo cáo"]

    style A fill:#51cf66,color:#fff
    style B fill:#ffa94d,color:#fff
    style C fill:#51cf66,color:#fff
    style D fill:#51cf66,color:#fff
    style E fill:#51cf66,color:#fff
    style F fill:#51cf66,color:#fff
    style G fill:#51cf66,color:#fff
    style H fill:#ff6b6b,color:#fff
    style I fill:#ffa94d,color:#fff
    style J fill:#ff6b6b,color:#fff
```

---

## Chi tiết từng bước

### 1. Import chấm công (Attendance Import)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ✅ **EXISTS** |
| File | [payrollService.js](file:///f:/MiniERP/src/services/payrollService.js) L160-204, [payrollController.js](file:///f:/MiniERP/src/controllers/payrollController.js) L42-55 |
| DB | `hr_attendance` (period, emp_id, code, qty), `hr_attendance_codes` (10 mã) |
| API | `POST /api/v1/hr/attendance/import` (max 20,000 dòng), `GET /api/v1/hr/attendance?period=&branch=` |
| Permission | `payroll.manage` |
| Frontend | Modal paste-from-Excel (tab-separated) |

**Mã chấm công seeded:**

| Mã | Ý nghĩa |
| --- | --- |
| X | Ngày công thường |
| P | Phép năm |
| L | Nghỉ lễ |
| CT | Công tác |
| KL | Không lương |
| OM | Ốm (BHXH) |
| TS | Thai sản (BHXH) |
| OT150 | Tăng ca 150% |
| OT200 | Tăng ca 200% |
| OT300 | Tăng ca 300% |

**Logic:**

- ✅ Validate nhân viên tồn tại + active
- ✅ Validate mã chấm công theo `hr_attendance_codes`
- ✅ MERGE (upsert on period+emp_id+code)
- ✅ Khóa import nếu `pr_runs` cho kỳ đã approved/posted

**Vấn đề:**

- ⚠️ Chỉ hỗ trợ paste thủ công — không import file Excel/CSV trực tiếp
- ⚠️ MERGE ghi đè không giữ audit trail

---

### 2. Điều chỉnh công (Adjustment)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ⚠️ **PARTIAL** (schema only) |
| DB | `pr_run_lines.adjustment` (NUMERIC 19,4), `pr_run_lines.adjustment_reason` (NVARCHAR 300) |
| API | ❌ **Không có endpoint** để set adjustment |
| Frontend | ❌ Không có UI |
| Đọc khi posting | ✅ `parseFloat(l.adjustment | | 0)` tại L381 |

**Vấn đề:**

- 🔴 Schema cột tồn tại nhưng **không có API và UI** để nhập adjustment
- 🔴 Chỉ có thể điều chỉnh bằng SQL trực tiếp

---

### 3. Tính lương (Payroll Calculation)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ✅ **EXISTS** |
| File | [payrollService.js](file:///f:/MiniERP/src/services/payrollService.js) L221-335 |
| DB | `pr_runs`, `pr_run_lines`, `pr_components` |
| API | `POST /api/v1/payroll/runs/compute` |
| Permission | `payroll.manage` |

**Engine tính lương:**

- ✅ Đọc `pr_components` (formula-driven, theo calc_order, effective by date)
- ✅ Safe expression parser `evalFormula()` — không dùng `eval()`
- ✅ Biến hỗ trợ: `LUONG, PHU_CAP, LUONG_BH, NGAY_CONG_CHUAN, NGAY_CONG, NGAY_KL, GIO_OT150/OT200/OT300, TAM_UNG`
- ✅ Nhân viên không có chấm công → bỏ qua (không default full tháng)
- ✅ Mỗi dòng lưu `trace` = formula + giá trị biến (audit per IFRS 20.18)
- ✅ Recompute xóa lines cũ nếu status='0' (draft)
- ✅ Transaction-wrapped

**Thành phần seeded:**

| Mã | Công thức | TK Nợ | TK Có |
| --- | --- | --- | --- |
| LUONG_TG | `LUONG / NGAY_CONG_CHUAN * NGAY_CONG` | tk_cp (622/627/641/642) | 334 |
| PC_CD | `PHU_CAP` (chức danh) | tk_cp | 334 |
| OT150 | `LUONG / NGAY_CONG_CHUAN / 8 * GIO_OT150 * 1.5` | tk_cp | 334 |
| OT200 | tương tự × 2.0 | tk_cp | 334 |
| OT300 | tương tự × 3.0 | tk_cp | 334 |
| TAM_UNG | `TAM_UNG` (khấu trừ) | 334 | 141 |

**Trạng thái:** Tạo `pr_runs` với `status = '0'` (draft)

**Vấn đề:**

- ⚠️ Thuế TNCN (TK 3335) chưa có trong seeded components — cần bổ sung
- ⚠️ BHXH khấu trừ không tính trong payroll (xử lý riêng bởi insurance module — đúng theo thiết kế 21.4)

---

### 4. BHXH (Social Insurance)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ✅ **EXISTS** |
| File | [insuranceService.js](file:///f:/MiniERP/src/services/insuranceService.js) L34-139 |
| DB | `ins_rule_versions`, `ins_runs`, `ins_run_lines`, `ins_expense_map` |
| API | `POST /api/v1/insurance/runs/compute` |
| Permission | `insurance.manage` |

**Tỷ lệ seeded (`ins_rule_versions`):**

| Mã | NLĐ | DN | TK Có |
| --- | --- | --- | --- |
| BHXH_HT (hưu trí, tử tuất) | 8% | 14% | 3383 |
| BHXH_ODTS (ốm đau, thai sản) | 0% | 3% | 3383 |
| TNLD (tai nạn LĐ) | 0% | 0.5% | 3383 |
| BHYT | 1.5% | 3% | 3384 |
| BHTN | 1% | 1% | 3386 |
| **Tổng** | **10.5%** | **21.5%** | |

**Logic:**

- ✅ Rates từ `ins_rule_versions` với version-effective dating (không hard-code)
- ✅ Base = `insurance_salary` từ hr_employees, có floor/cap
- ✅ ≥14 ngày không lương → skip nhân viên (21.10) với SKIP record
- ✅ Employer expense TK mapped qua `ins_expense_map` (theo labor_type)

---

### 5. Công đoàn (Trade Union)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ✅ **EXISTS** |
| Tích hợp | Chung module insurance |

**Tỷ lệ seeded:**

| Mã | NLĐ | DN | TK Có | Áp dụng |
| --- | --- | --- | --- | --- |
| KPCD (kinh phí CĐ) | 0% | 2% | 3382 | Tất cả NLĐ |
| DPCD (đoàn phí) | 1% | 0% | 33888 | Chỉ union_member |

- ✅ DPCD chỉ áp dụng nếu `emp.union_member = true`
- ✅ DPCD có `cap_employee_amount` (trần đoàn phí)
- ✅ Expense mapping: KPCD → 62215/627125/641125/642125 theo labor_type

---

### 6. Duyệt bảng lương (Approval)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ✅ **EXISTS** |
| File | [payrollService.js](file:///f:/MiniERP/src/services/payrollService.js) L358-370 |
| API | `POST /api/v1/payroll/runs/:id/approve` |
| Permission | `payroll.manage` |
| Trạng thái | `'0'` (draft) → `'1'` (approved) |
| Unpost | `'1'` → `'0'` (xóa approved_by/at) |

**Vấn đề:**

- ⚠️ Self-approval có comment nhưng **không enforce** — cho phép tự duyệt
- ⚠️ Insurance runs (`ins_runs`) không có bước approve — trực tiếp 0→2

---

### 7. Hạch toán lương (Posting)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ✅ **EXISTS** |
| File | [payrollService.js](file:///f:/MiniERP/src/services/payrollService.js) L373-433, [insuranceService.js](file:///f:/MiniERP/src/services/insuranceService.js) L160-221 |
| API | `POST /api/v1/payroll/runs/:id/post`, `POST /api/v1/insurance/runs/:id/post` |
| Trạng thái | Payroll: `'1'` → `'2'`; Insurance: `'0'` → `'2'` |

**Bút toán phát sinh (4 events qua PostingEngine):**

#### Event PR_SALARY — Lương phải trả

| Nợ | Có | Ghi chú |
|---|---|---|
| 622xx/627xx/641xx/642xx (tk_cp per employee) | 334xx (tk_334 per employee) | Theo loại lao động |

#### Event PR_DEDUCT — Khấu trừ lương

| Nợ | Có | Ghi chú |
|---|---|---|
| 334xx | 141 (tạm ứng), 3335 (thuế), 1388/338xx | Theo comp_type = deduction |

#### Event INS_EMPLOYER — Trích BH phần doanh nghiệp

| Nợ | Có | Ghi chú |
|---|---|---|
| 622xx/627xx/641xx/642xx (ins_expense_map.tk_cp) | 3383/3384/3386/3382/33888 (tk_payable) | Theo ins_code |

#### Event INS_EMPLOYEE — Khấu trừ BH phần người lao động

| Nợ | Có | Ghi chú |
|---|---|---|
| 334xx (emp.tk_334) | 3383/3384/3386/3382/33888 (tk_payable) | Theo ins_code |

**Posting rules seeded:**

| Event | dr_prefixes | cr_prefixes |
| --- | --- | --- |
| PR_SALARY | 622,627,641,642,154 | 334 |
| PR_DEDUCT | 334 | 141,138,333,338 |
| INS_EMPLOYER | 622,627,641,642,154 | 338 |
| INS_EMPLOYEE | 334 | 338 |

- ✅ Transaction + rollback
- ✅ Reversible (unpost xóa ct00, reset status)
- ✅ acc_events tracking

---

### 8. Thanh toán (Payment)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Event code | ❌ Không có `PR_PAY` |
| API | ❌ Không có endpoint thanh toán lương |
| UNC tích hợp | ❌ `uncService.js` không tham chiếu payroll/334 |
| Menu | `payroll-sheet` ("Bảng thanh toán lương") — **chỉ có menu, không có handler** |
| Bút toán kỳ vọng | Nợ 334 / Có 111 hoặc 112 |

**Vấn đề:**

- 🔴 **Gap nghiêm trọng:** Sau khi ghi sổ, không có cách nào record thanh toán lương
- 🔴 Không tạo file chuyển khoản hàng loạt cho ngân hàng
- 🔴 Phải nhập thủ công bằng PC1/BN1 → Nợ 334/Có 111/112

---

### 9. Phiếu lương (Payslip)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ⚠️ **PARTIAL** (API only) |
| File | [payrollService.js](file:///f:/MiniERP/src/services/payrollService.js) L464-476 |
| API | `GET /api/v1/payroll/runs/:id/payslip/:empId` |
| Permission | `payroll.view` |
| Dữ liệu trả về | comp_code, comp_type, amount, adjustment, trace + thông tin NV |
| Frontend | ❌ **Không có UI** — menu `payroll-slip` không có handler |
| PDF / In | ❌ Không có |
| Self-service | ❌ Không có portal cho NV xem lương |

---

### 10. Báo cáo

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu stubs | `payroll-report` ("Báo cáo tổng hợp"), `ins-report` ("Báo cáo BH tháng") — không có code |
| Report controller | Không tham chiếu payroll/lương/334/338 |
| Reconciliation | ✅ `reconcileWithPayroll()` trong insurance service — có UI |

**Chức năng menu chưa triển khai:**

| Menu ID | Tên | Trạng thái |
| --- | --- | --- |
| `payroll-shift` | Thiết lập ca làm việc | ❌ TODO |
| `payroll-components` | Thành phần thu nhập/khấu trừ | ❌ TODO (data in DB, no CRUD UI) |
| `payroll-bonus` | Thưởng | ❌ TODO |
| `payroll-sheet` | Bảng thanh toán lương | ❌ TODO |
| `payroll-slip` | Phiếu lương cá nhân | ⚠️ PARTIAL (API, no UI) |
| `payroll-report` | Báo cáo tổng hợp tiền lương | ❌ TODO |
| `ins-change` | Tăng, giảm lao động | ❌ TODO |
| `ins-retro` | Truy thu bảo hiểm | ❌ TODO |
| `ins-report` | Báo cáo bảo hiểm theo tháng | ❌ TODO |
| `ins-tracking` | Theo dõi số phải nộp và đã nộp | ❌ TODO |

---

## Bảng tổng hợp

| # | Bước | Trạng thái | Backend | Frontend | Bút toán |
| --- | --- | --- | --- | --- | --- |
| 1 | Import chấm công | ✅ EXISTS | Full API+service | Paste-from-Excel | N/A |
| 2 | Điều chỉnh công | ⚠️ PARTIAL | Schema only, no API | Không có | Đọc khi posting |
| 3 | Tính lương | ✅ EXISTS | Full compute engine | Full UI | N/A |
| 4 | BHXH | ✅ EXISTS | Full compute engine | Full UI | N/A |
| 5 | Công đoàn | ✅ EXISTS | Tích hợp BHXH | Tích hợp BHXH | N/A |
| 6 | Duyệt | ✅ EXISTS | Approve API | Nút duyệt | 0→1 |
| 7 | Hạch toán | ✅ EXISTS | PostingEngine | Post/Unpost | ✅ 4 events đầy đủ |
| 8 | Thanh toán | ❌ TODO | Không có | Menu stub | Nợ 334/Có 111 (chưa impl) |
| 9 | Phiếu lương | ⚠️ PARTIAL | API exists | Không có UI/print | N/A |
| 10 | Báo cáo | ❌ TODO | Không có | Menu stubs | N/A |

---

## Vấn đề nghiêm trọng

| Mã | Mức | Mô tả |
| --- | --- | --- |
| PAY-01 | 🔴 P1 | **Thanh toán lương chưa triển khai** — không thể record Nợ 334/Có 111/112 tự động |
| PAY-02 | 🔴 P1 | **Điều chỉnh công chỉ có schema** — không có API/UI để nhập adjustment |
| PAY-03 | 🔴 P1 | **Phiếu lương không có UI** — API tồn tại nhưng NV không xem được |
| PAY-04 | 🔴 P1 | **Báo cáo lương = 0** — không có tổng hợp, so sánh, phân tích |
| PAY-05 | ⚠️ P2 | **Thuế TNCN chưa có component** — TK 3335 chưa tự động tính |
| PAY-06 | ⚠️ P2 | **Insurance runs không có bước approve** — 0→2 trực tiếp |
| PAY-07 | ⚠️ P2 | **Self-approval lương không bị chặn** — comment nhưng không enforce |
| PAY-08 | ⚠️ P2 | **Import chấm công chỉ paste thủ công** — không import file Excel/CSV |

---

## Workaround cho thanh toán lương

1. **Lương tiền mặt:** PC1 → Nợ 334 / Có 111
2. **Lương chuyển khoản:** BN1 → Nợ 334 / Có 112 (từng NV hoặc gộp)
3. **BHXH nộp:** BN1 → Nợ 3383/3384/3386 / Có 112

> [!WARNING]
> Workaround không có: file chuyển khoản ngân hàng, matching bảng lương↔thanh toán, reconciliation tự động.
