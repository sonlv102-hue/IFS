# UAT-PLAN — Kế hoạch Kiểm thử Chấp nhận Người dùng (UAT)

**Dự án:** MiniERP
**Phiên bản:** 1.0
**Ngày lập:** 2026-07-05
**Người lập:** Nhóm kiểm thử
**Môi trường:** Staging / UAT Database (`MinERP_DEV`)
**Cơ sở pháp lý:** TT200/2014/TT-BTC, TT99/2016/TT-BTC

> [!CAUTION]
> **Toàn bộ UAT phải thực hiện trên môi trường Staging / Database UAT.**
> **TUYỆT ĐỐI KHÔNG thao tác trên database Production.**

---

## 1. Phạm vi & Mục tiêu

### 1.1 Mục tiêu

- Xác nhận các chức năng cốt lõi của MiniERP hoạt động đúng theo nghiệp vụ kế toán thực tế.
- Phát hiện lỗi logic, sai hạch toán, mất dữ liệu, lỗi phân quyền trước khi go-live.
- Cung cấp bằng chứng kiểm thử có chữ ký cho từng chức năng (PASS vs FAIL).

### 1.2 Phạm vi 10 chu trình

| # | Chu trình | Trạng thái hiện tại | Ưu tiên UAT |
| --- | --- | --- | --- |
| 1 | Mua hàng | TODO (workaround PK1/BN1) | P2 |
| 2 | Bán hàng | TODO (workaround PK1/BC1) | P2 |
| 3 | Kho | TODO | P3 |
| 4 | Ngân hàng & Quỹ | PARTIAL | **P0** |
| 5 | Công nợ | PARTIAL (AR/AP dashboard) | P1 |
| 6 | Tài sản cố định | DONE | **P0** |
| 7 | Công cụ dụng cụ & Chi phí trả trước | DONE | **P0** |
| 8 | Sản xuất & Giá thành | TODO | P3 |
| 9 | Nhân sự & Tiền lương | DONE (core) / TODO (payment, report) | **P0** |
| 10 | Thuế & Báo cáo TT99 | DONE (B01/B02/B03) | **P0** |

> [!IMPORTANT]
> Chu trình 1, 2, 3, 8 chưa có backend đầy đủ. UAT sẽ kiểm thử **workaround bằng chứng từ kế toán thủ công** (PK1, BC1, BN1, PC1, PT1). Ghi nhận trạng thái SKIP kèm lý do tại UAT-RESULTS.md.

### 1.3 Ngoài phạm vi UAT lần này

- Module sản xuất (chờ Blueprint ERP dệt-may).
- Module mua hàng / bán hàng đầy đủ (PO, SO, GRN — chờ Blueprint ERP).
- Ngân sách (chưa thiết kế).
- B05-DN Thuyết minh BCTC (chưa có template).

---

## 2. Điều kiện tiên quyết

| # | Điều kiện | Kiểm tra bằng |
| --- | --- | --- |
| 1 | Server MiniERP chạy ổn định (`npm start`) | `curl http://localhost:3000/health` |
| 2 | Database `MinERP_DEV` (staging) sẵn sàng | Kết nối từ db.js |
| 3 | Migration `010_bank_accounts_up.sql`, `011_unc_up.sql` đã chạy | `node src/config/testBankMigration.js` |
| 4 | Tài khoản test: `admin`, `accountant`, `viewer` đã tạo | Đăng nhập thử |
| 5 | Danh mục tài khoản (`dmtk`) đã seed đầy đủ | `GET /api/v1/accounts` |
| 6 | Danh mục KH/NCC (`dmkh`) có ≥2 bản ghi | `GET /api/v1/partners` |
| 7 | Danh mục nhân viên (`hr_employees`) có ≥2 nhân viên active | `GET /api/v1/hr/employees` |
| 8 | Kỳ kế toán tháng 6/2026 đang mở | UI: Kế toán tổng hợp → Kỳ kế toán |
| 9 | TSCĐ: ≥1 tài sản active với đủ dữ liệu khấu hao | `GET /api/v1/fixed-assets` |
| 10 | CCDC: ≥1 công cụ active với lịch phân bổ | `GET /api/v1/tools` |

---

## 3. Dữ liệu mẫu chuẩn hóa (Master Data cho UAT)

### 3.1 Doanh nghiệp UAT

| Trường | Giá trị |
| --- | --- |
| Tên công ty | Công ty TNHH Dệt May UAT |
| Mã số thuế | 0123456789-UAT |
| Kỳ kế toán UAT | 01/06/2026 – 30/06/2026 |
| Đơn vị tiền tệ | VNĐ |
| Chế độ kế toán | TT200/2014/TT-BTC |

### 3.2 Tài khoản ngân hàng UAT

| Mã | Tên ngân hàng | Số tài khoản | TK sổ cái | Hạn mức |
| --- | --- | --- | --- | --- |
| BK001 | Vietcombank Hà Nội | 0011004545454 | 1121 | 500,000,000 |
| BK002 | BIDV TP.HCM | 1234567890 | 1122 | 200,000,000 |

### 3.3 Đối tác UAT

| Mã | Tên | Loại | TK đối ứng |
| --- | --- | --- | --- |
| KH001 | Công ty ABC (khách hàng) | Khách hàng | 131 |
| NCC001 | Công ty XYZ (nhà cung cấp) | Nhà cung cấp | 331 |

### 3.4 Nhân viên UAT

| Mã NV | Họ tên | Bộ phận | Lương CB | TK lương | BHXH base | Union |
| --- | --- | --- | --- | --- | --- | --- |
| NV001 | Nguyễn Văn An | Sản xuất | 10,000,000 | 3341 | 10,000,000 | Có |
| NV002 | Trần Thị Bình | Quản lý | 15,000,000 | 3341 | 15,000,000 | Không |

### 3.5 Tài sản cố định UAT

| Mã TS | Tên tài sản | Nguyên giá | Ngày mua | Thời gian KH | TK nguyên giá | TK KH lũy kế |
|---|---|---|---|---|---|---|
| TS001 | Máy may công nghiệp A1 | 120,000,000 | 01/01/2026 | 60 tháng | 2131 | 2141 |

### 3.6 Công cụ dụng cụ UAT

| Mã CCDC | Tên | Nguyên giá | Số tháng phân bổ | TK gốc | TK chi phí |
|---|---|---|---|---|---|
| CC001 | Bộ dụng cụ cơ khí B2 | 24,000,000 | 12 tháng | 153 | 6273 |

---

## 4. Chu trình UAT Chi tiết

---

### CY04 — Ngân hàng & Quỹ

**Ưu tiên: P0 | Trạng thái cần đạt: DONE | Người nghiệm thu: ___________**

---

#### UAT-04-01 — Tạo tài khoản ngân hàng mới

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-04-01 |
| **Chức năng** | Danh mục tài khoản ngân hàng (BANK-MASTER) |
| **Điều kiện tiên quyết** | Migration 010 đã chạy; user có quyền `bank.manage` |
| **Dữ liệu đầu vào** | Tên: "Vietcombank HN"; Số TK: "0011004545454"; TK sổ cái: 1121; Hạn mức: 500,000,000 VNĐ |
| **Các bước thao tác** | 1. Đăng nhập role `accountant` → Ngân hàng → Danh mục TK NH; 2. Nhấn "Thêm mới"; 3. Điền dữ liệu; 4. Lưu |
| **Kết quả mong đợi** | Bản ghi BK001 xuất hiện trong danh sách; TK sổ cái 1121 liên kết; Số dư hiển thị = số dư sổ cái TK 1121 |
| **Bút toán phát sinh** | Không |
| **Báo cáo bị tác động** | Màn hình số dư TK ngân hàng |
| **Test tự động** | `node src/config/testBankMigration.js` — 16/16 PASS |

---

#### UAT-04-02 — Lập phiếu thu tiền mặt (PT1) — Thu từ khách hàng

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-04-02 |
| **Chức năng** | Phiếu thu (PT1) |
| **Điều kiện tiên quyết** | KH001 tồn tại; kỳ 06/2026 mở |
| **Dữ liệu đầu vào** | Ngày: 15/06/2026; Đối tác: KH001; Số tiền: 50,000,000 VNĐ; TK Nợ: 1111; TK Có: 131 |
| **Các bước thao tác** | 1. Quỹ tiền mặt → Phiếu thu; 2. Tạo mới PT1; 3. Nhập dữ liệu; 4. Lưu nháp; 5. Ghi sổ (Post) |
| **Kết quả mong đợi** | Status = Posted; `ct00` có 2 dòng: Nợ 1111 / Có 131 = 50,000,000; Sổ quỹ tiền mặt tăng 50tr |
| **Bút toán mong đợi** | **Nợ 1111 / Có 131: 50,000,000** |
| **Báo cáo bị tác động** | Sổ quỹ tiền mặt; CĐPS TK 131 (giảm); CĐPS TK 1111 (tăng); B01 |

---

#### UAT-04-03 — Lập phiếu chi tiền mặt (PC1) — Chi trả nhà cung cấp

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-04-03 |
| **Chức năng** | Phiếu chi (PC1) |
| **Điều kiện tiên quyết** | NCC001 tồn tại; kỳ 06/2026 mở; quỹ đủ số dư |
| **Dữ liệu đầu vào** | Ngày: 20/06/2026; Đối tác: NCC001; Số tiền: 30,000,000 VNĐ; TK Nợ: 331; TK Có: 1111 |
| **Các bước thao tác** | 1. Quỹ → Phiếu chi; 2. Tạo mới PC1; 3. Nhập; 4. Post |
| **Kết quả mong đợi** | Status = Posted; `ct00`: Nợ 331 / Có 1111 = 30tr; Sổ quỹ giảm 30tr |
| **Bút toán mong đợi** | **Nợ 331 / Có 1111: 30,000,000** |
| **Báo cáo bị tác động** | Sổ quỹ tiền mặt; CĐPS TK 331; B01 |

---

#### UAT-04-04 — Báo Có ngân hàng (BC1) — Thu tiền chuyển khoản từ KH

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-04-04 |
| **Chức năng** | Báo Có (BC1) |
| **Điều kiện tiên quyết** | BK001 tồn tại; KH001 tồn tại |
| **Dữ liệu đầu vào** | Ngày: 18/06/2026; Đối tác: KH001; TK ngân hàng: BK001; Số tiền: 100,000,000 VNĐ; TK Nợ: 1121; TK Có: 131 |
| **Các bước thao tác** | 1. Ngân hàng → Báo Có; 2. Tạo BC1; 3. Nhập; 4. Post |
| **Kết quả mong đợi** | Status = Posted; `ct00`: Nợ 1121 / Có 131 = 100tr; Sổ TGNH tăng 100tr |
| **Bút toán mong đợi** | **Nợ 1121 / Có 131: 100,000,000** |
| **Báo cáo bị tác động** | Sổ TGNH; CĐPS TK 1121 (tăng); CĐPS TK 131 (giảm thêm); B01 |

---

#### UAT-04-05 — Lập Ủy nhiệm chi (UNC) — Thanh toán NCC qua ngân hàng

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-04-05 |
| **Chức năng** | Ủy nhiệm chi (BANK-UNC) |
| **Điều kiện tiên quyết** | Migration 011 đã chạy; BK001 tồn tại; NCC001 tồn tại; TK 1121 đủ số dư |
| **Dữ liệu đầu vào** | TK NH: BK001 (1121); Đối tác: NCC001; Số tiền: 80,000,000 VNĐ; Ngày: 25/06/2026; Diễn giải: "Thanh toán hàng tháng 6" |
| **Các bước thao tác** | 1. Ngân hàng → UNC → Tạo mới; 2. Submit (draft→pending); 3. Approve (pending→approved); 4. Mark Sent (approved→sent); 5. Mark Paid (sent→paid); 6. Post (paid→posted) |
| **Kết quả mong đợi** | UNC status = posted; `ct00`: Nợ 331 / Có 1121 = 80tr; `acc_events` có bản ghi `UNC_PAID`; Không có bản ghi trùng |
| **Bút toán mong đợi** | **Nợ 331 / Có 1121: 80,000,000** |
| **Báo cáo bị tác động** | Sổ TGNH (giảm 80tr); CĐPS TK 331; CĐPS TK 1121; B01 |
| **Test tự động** | `node src/config/testBankMigrationAcceptance.js` — 27/27 PASS |

---

### CY06 — Tài sản cố định (TSCĐ)

**Ưu tiên: P0 | Trạng thái cần đạt: DONE | Người nghiệm thu: ___________**

---

#### UAT-06-01 — Ghi nhận tài sản mới vào danh mục

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-06-01 |
| **Chức năng** | Thêm mới TSCĐ |
| **Dữ liệu đầu vào** | TS001: Máy may công nghiệp A1; Nguyên giá: 120,000,000; Ngày mua: 01/01/2026; Thời gian KH: 60 tháng; TK 2131/2141; Bộ phận: SX |
| **Các bước thao tác** | 1. TSCĐ → Danh mục; 2. Thêm mới; 3. Nhập dữ liệu; 4. Lưu |
| **Kết quả mong đợi** | TS001 xuất hiện trong danh mục; Trạng thái = active; Giá trị còn lại = 120,000,000; KH tháng = 2,000,000 |
| **Bút toán phát sinh** | Không (ghi nhận nguyên giá bằng PK1 riêng) |
| **Báo cáo bị tác động** | Danh mục TSCĐ; Sổ TSCĐ |

---

#### UAT-06-02 — Tính và hạch toán khấu hao tháng 6/2026

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-06-02 |
| **Chức năng** | Tính khấu hao định kỳ |
| **Điều kiện tiên quyết** | TS001 tồn tại và active; kỳ 06/2026 mở |
| **Dữ liệu đầu vào** | Kỳ: 06/2026; Tài sản: TS001 |
| **Các bước thao tác** | 1. TSCĐ → Khấu hao → Tính khấu hao; 2. Chọn kỳ 06/2026; 3. Preview; 4. Xác nhận; 5. Post |
| **Kết quả mong đợi** | KH tháng = 120,000,000 / 60 = **2,000,000**; `ct00`: Nợ 6274 / Có 2141 = 2,000,000; Giá trị còn lại TS001 = 118,000,000 |
| **Bút toán mong đợi** | **Nợ 6274 / Có 2141: 2,000,000** |
| **Báo cáo bị tác động** | CĐPS TK 2141 (tăng lũy kế KH); CĐPS TK 6274 (tăng chi phí); B01 (TS ròng giảm); B02 (chi phí KH tăng) |

---

#### UAT-06-03 — Thanh lý tài sản

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-06-03 |
| **Chức năng** | Thanh lý TSCĐ |
| **Dữ liệu đầu vào** | Tài sản có giá trị còn lại; Giá thanh lý thu hồi: 50,000,000; TK thu: 1111 |
| **Các bước thao tác** | 1. TSCĐ → Thanh lý; 2. Chọn tài sản; 3. Nhập giá thu hồi; 4. Xác nhận và Post |
| **Kết quả mong đợi** | TS = inactive; `ct00` có bút toán xóa sổ TS (Nợ 2141, Nợ/Có 811/711) + ghi nhận thu tiền |
| **Bút toán mong đợi** | Nợ 2141 (KH lũy kế) + Nợ 1111 (thu hồi) / Có 2131 (nguyên giá) ± Nợ 811 hoặc Có 711 (lỗ/lãi) |
| **Báo cáo bị tác động** | Danh mục TSCĐ; CĐPS TK 211/214/811/711; B01; B02 |

---

### CY07 — Công cụ dụng cụ & Chi phí trả trước (CCDC)

**Ưu tiên: P0 | Trạng thái cần đạt: DONE | Người nghiệm thu: ___________**

---

#### UAT-07-01 — Ghi nhận CCDC mới

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-07-01 |
| **Chức năng** | Thêm mới CCDC |
| **Dữ liệu đầu vào** | CC001: Bộ dụng cụ cơ khí B2; Nguyên giá: 24,000,000; Số tháng phân bổ: 12; TK 153/6273; Ngày đưa vào sử dụng: 01/06/2026 |
| **Các bước thao tác** | 1. CCDC → Danh mục; 2. Thêm mới; 3. Lưu |
| **Kết quả mong đợi** | CC001 trong danh sách; Phân bổ tháng = 24,000,000 / 12 = 2,000,000; Giá trị còn lại = 24,000,000 |
| **Bút toán phát sinh** | Không (ghi nhận qua PK1 riêng) |

---

#### UAT-07-02 — Phân bổ CCDC tháng 6/2026

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-07-02 |
| **Chức năng** | Phân bổ chi phí CCDC/Chi phí trả trước |
| **Điều kiện tiên quyết** | CC001 tồn tại; kỳ 06/2026 mở |
| **Dữ liệu đầu vào** | Kỳ: 06/2026; CCDC: CC001 |
| **Các bước thao tác** | 1. CCDC → Phân bổ; 2. Chọn kỳ; 3. Tính; 4. Preview; 5. Post |
| **Kết quả mong đợi** | Phân bổ tháng = 24,000,000 / 12 = **2,000,000**; `ct00`: Nợ 6273 / Có 2423 = 2,000,000 |
| **Bút toán mong đợi** | **Nợ 6273 / Có 2423: 2,000,000** |
| **Báo cáo bị tác động** | CĐPS TK 242 (giảm); CĐPS TK 627 (tăng); B01; B02 |

---

### CY09 — Nhân sự & Tiền lương

**Ưu tiên: P0 | Trạng thái cần đạt: DONE (core) | Người nghiệm thu: ___________**

---

#### UAT-09-01 — Import chấm công tháng 6/2026

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-09-01 |
| **Chức năng** | Import chấm công (`hr_attendance`) |
| **Điều kiện tiên quyết** | NV001, NV002 active; kỳ 06/2026 chưa approved |
| **Dữ liệu đầu vào** | NV001: 22X + 2OT150; NV002: 20X + 2P (paste-from-Excel, tab-separated) |
| **Các bước thao tác** | 1. Nhân sự → Chấm công; 2. Chọn kỳ 06/2026; 3. Paste dữ liệu vào text area; 4. Nhấn Import |
| **Kết quả mong đợi** | `hr_attendance` có 4 bản ghi; 0 lỗi validate; Không trùng (MERGE idempotent) |
| **Bút toán phát sinh** | Không |

---

#### UAT-09-02 — Tính lương tháng 6/2026

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-09-02 |
| **Chức năng** | Tính lương (`pr_runs` compute) |
| **Điều kiện tiên quyết** | UAT-09-01 PASS; `pr_components` đã seed |
| **Dữ liệu đầu vào** | Kỳ: 06/2026; NGAY_CONG_CHUAN: 26 ngày |
| **Các bước thao tác** | 1. Lương → Tính lương; 2. Chọn kỳ 06/2026; 3. Compute; 4. Kiểm tra trace từng dòng |
| **Kết quả mong đợi** | `pr_runs` status='0' (draft); NV001: LUONG_TG ≈ 10,000,000/26×22 = **8,461,538** + OT150; NV002: 15,000,000/26×20 = **11,538,462**; Trace = formula + giá trị biến |
| **Bút toán phát sinh** | Không (chưa post) |

---

#### UAT-09-03 — Tính BHXH & Công đoàn tháng 6/2026

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-09-03 |
| **Chức năng** | Tính bảo hiểm (`ins_runs` compute) |
| **Điều kiện tiên quyết** | `ins_rule_versions` đã seed; NV001, NV002 có `insurance_salary` |
| **Dữ liệu đầu vào** | Kỳ: 06/2026 |
| **Các bước thao tác** | 1. BHXH → Tính; 2. Chọn kỳ; 3. Compute |
| **Kết quả mong đợi** | NV001: DN nộp = 10tr × 21.5% = **2,150,000**; NLĐ nộp = 10tr × 10.5% = **1,050,000**; NV002: DN = 15tr × 21.5% = **3,225,000**; NLĐ = 15tr × 10.5% = **1,575,000**; KPCD: (10tr+15tr) × 2% = **500,000** |

---

#### UAT-09-04 — Duyệt và hạch toán bảng lương

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-09-04 |
| **Chức năng** | Approve + Post bảng lương và BHXH |
| **Điều kiện tiên quyết** | UAT-09-02, UAT-09-03 PASS |
| **Các bước thao tác** | 1. Lương → Bảng lương → Approve; 2. Post lương; 3. BHXH → Post BHXH |
| **Kết quả mong đợi** | `pr_runs` status='2'; `ins_runs` status='2'; `ct00` có bút toán 4 event: PR_SALARY, PR_DEDUCT, INS_EMPLOYER, INS_EMPLOYEE; `acc_events` ghi đủ 4 bản ghi; KHÔNG có bản ghi trùng |
| **Bút toán mong đợi** | PR_SALARY: **Nợ 622/642 / Có 334**; PR_DEDUCT: **Nợ 334 / Có 141/3335/338x**; INS_EMPLOYER: **Nợ 622/642 / Có 3383/3384/3386/3382**; INS_EMPLOYEE: **Nợ 334 / Có 3383/3384/3386** |
| **Báo cáo bị tác động** | CĐPS TK 334, 338, 622, 642, 141; B01; B02 |

---

#### UAT-09-05 — Thanh toán lương (Workaround PC1)

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-09-05 |
| **Chức năng** | Thanh toán lương qua PC1/BN1 (PAY-01 — TODO) |
| **Điều kiện tiên quyết** | UAT-09-04 PASS; TK 1111 đủ số dư |
| **Dữ liệu đầu vào** | Tổng lương thực lĩnh: tính từ bảng lương (lương gross − BHXH NLĐ − TNCN − tạm ứng) |
| **Các bước thao tác** | 1. Quỹ → PC1 mới; 2. TK Nợ: 334; TK Có: 1111; Số tiền: tổng thực lĩnh; 3. Post |
| **Kết quả mong đợi** | PC1 posted; `ct00`: Nợ 334 / Có 1111; Sổ quỹ giảm |
| **Bút toán mong đợi** | **Nợ 334 / Có 1111: [tổng thực lĩnh]** |
| **Ghi chú** | **PAY-01 workaround** — không có file chuyển khoản tự động; không matching bảng lương ↔ thanh toán |

---

### CY05 — Công nợ

**Ưu tiên: P1 | Người nghiệm thu: ___________**

---

#### UAT-05-01 — Đối chiếu công nợ phải thu (AR) TK 131

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-05-01 |
| **Chức năng** | Sổ chi tiết công nợ phải thu KH001 |
| **Điều kiện tiên quyết** | UAT-04-02 (PT1 50tr) và UAT-04-04 (BC1 100tr) đã PASS |
| **Các bước thao tác** | 1. Báo cáo → Sổ chi tiết TK; 2. TK: 131; 3. Kỳ: 06/2026; 4. Lọc KH: KH001 |
| **Kết quả mong đợi** | TK 131 phát sinh Có tổng 150tr (50tr + 100tr) cho KH001; Số dư khớp với bút toán gốc |
| **Báo cáo bị tác động** | Sổ chi tiết TK 131; CĐPS TK 131; B01 |

---

#### UAT-05-02 — Đối chiếu công nợ phải trả (AP) TK 331

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-05-02 |
| **Chức năng** | Sổ chi tiết công nợ phải trả NCC001 |
| **Điều kiện tiên quyết** | UAT-04-03 (PC1 30tr) và UAT-04-05 (UNC 80tr) đã PASS |
| **Các bước thao tác** | 1. Báo cáo → Sổ chi tiết TK; 2. TK: 331; 3. Kỳ: 06/2026; 4. Lọc NCC: NCC001 |
| **Kết quả mong đợi** | TK 331 phát sinh Nợ tổng 110tr (30tr + 80tr) cho NCC001; Số dư khớp |
| **Báo cáo bị tác động** | Sổ chi tiết TK 331; CĐPS TK 331; B01 |

---

### CY10 — Thuế & Báo cáo TT99

**Ưu tiên: P0 | Người nghiệm thu: ___________**

---

#### UAT-10-01 — Bảng cân đối phát sinh (CĐPS)

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-10-01 |
| **Chức năng** | CĐPS tháng 6/2026 |
| **Điều kiện tiên quyết** | Tất cả UAT-04-xx, UAT-06-xx, UAT-07-xx, UAT-09-xx đã post |
| **Các bước thao tác** | 1. Báo cáo → Cân đối phát sinh; 2. Kỳ: 06/2026; 3. Xem |
| **Kết quả mong đợi** | Tổng phát sinh Nợ = Tổng phát sinh Có; Không có TK tổng hợp mang số dư; Các TK đã kiểm thử khớp với tổng bút toán |
| **Kiểm tra cân đối** | Σ Nợ phát sinh = Σ Có phát sinh (bắt buộc) |

---

#### UAT-10-02 — Nhật ký chung (NKC)

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-10-02 |
| **Chức năng** | Sổ nhật ký chung tháng 6/2026 |
| **Các bước thao tác** | 1. Báo cáo → Nhật ký chung; 2. Kỳ: 06/2026; 3. Xem |
| **Kết quả mong đợi** | Tất cả chứng từ đã post xuất hiện theo thứ tự thời gian; Σ Nợ = Σ Có trên NKC |

---

#### UAT-10-03 — Sổ chi tiết TK 1111

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-10-03 |
| **Chức năng** | Sổ chi tiết tài khoản |
| **Các bước thao tác** | 1. Báo cáo → Sổ chi tiết; 2. TK: 1111; 3. Kỳ: 06/2026 |
| **Kết quả mong đợi** | Hiển thị PT1 +50tr và PC1 -30tr; Số dư cuối = Số dư đầu + 50tr − 30tr = Số dư đầu + 20tr |

---

#### UAT-10-04 — Bảng cân đối kế toán B01-DN

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-10-04 |
| **Chức năng** | BCTC B01-DN |
| **Các bước thao tác** | 1. Báo cáo → B01-DN; 2. Kỳ: 06/2026; 3. Xem; 4. Kiểm tra Tổng Tài sản = Tổng Nguồn vốn |
| **Kết quả mong đợi** | Tổng Tài sản = Tổng Nguồn vốn; Tiền mặt (1111) khớp sổ quỹ; TSCĐ ròng = Nguyên giá − Lũy kế KH; CCDC khớp 242 |

---

#### UAT-10-05 — Báo cáo KQKD B02-DN

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-10-05 |
| **Chức năng** | BCTC B02-DN |
| **Các bước thao tác** | 1. Báo cáo → B02-DN; 2. Kỳ: 06/2026; 3. Xem |
| **Kết quả mong đợi** | Chi phí lương (TK 622/642) khớp UAT-09-04; Chi phí KH (TK 627/6274) khớp UAT-06-02; Chi phí CCDC (TK 6273) khớp UAT-07-02 |

---

#### UAT-10-06 — Kết chuyển cuối kỳ tháng 6/2026

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-10-06 |
| **Chức năng** | Bút toán kết chuyển (closing entries) |
| **Điều kiện tiên quyết** | Tất cả chứng từ tháng 6 đã post; CĐPS cân đối |
| **Các bước thao tác** | 1. Kế toán tổng hợp → Kết chuyển cuối kỳ; 2. Chọn kỳ 06/2026; 3. Preview; 4. Post |
| **Kết quả mong đợi** | Bút toán kết chuyển doanh thu/chi phí về 911; Sau kết chuyển: TK 511, 632, 641, 642, 627 = 0; TK 421 = lợi nhuận ròng |
| **Bút toán mong đợi** | Nợ 511/711/... / Có 911; Nợ 911 / Có 632/641/642/627/... |
| **Báo cáo bị tác động** | CĐPS (TK 911 = 0 sau kết chuyển); B01 (TK 421); B02 |

---

#### UAT-10-07 — Kiểm thử Khóa kỳ & Phát hiện P0 ACC-P0-01

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-10-07 |
| **Chức năng** | Khóa sổ kỳ kế toán đã qua |
| **Mục đích đặc biệt** | Xác nhận lỗi P0 ACC-P0-01 (khóa kỳ vô hiệu) có tồn tại không |
| **Các bước thao tác** | 1. Kế toán tổng hợp → Khóa sổ; 2. Khóa kỳ 05/2026; 3. Thử tạo chứng từ PK1 với ngày 15/05/2026; 4. Ghi nhận HTTP response |
| **Kết quả mong đợi (đúng)** | HTTP 400 với message "Kỳ kế toán đã khóa sổ" |
| **Kết quả thực tế nếu FAIL** | HTTP 201 hoặc chứng từ được tạo → FAIL → Tạo issue UAT-ISSUE-ACC-P0-01 |
| **Ghi chú** | Theo GO-LIVE-READINESS §1: ACC-P0-01 là lỗi P0 chưa sửa. Kỳ vọng kịch bản này **FAIL** — cần tạo ticket. |

---

### CY01 — Mua hàng (Workaround PK1)

**Ưu tiên: P2 | Module chưa triển khai.**

---

#### UAT-01-01 — Ghi nhận hóa đơn mua hàng bằng PK1

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-01-01 |
| **Chức năng** | PK1 — Ghi nhận công nợ mua hàng (workaround cho module PUR) |
| **Dữ liệu đầu vào** | Ngày: 10/06/2026; NCC: NCC001; Hàng hóa: 200,000,000; Thuế GTGT 10%: 20,000,000 |
| **Các bước thao tác** | 1. Kế toán → PK1 mới; 2. Dòng 1: Nợ 156 / 200tr; 3. Dòng 2: Nợ 133 / 20tr; 4. Dòng 3: Có 331 / 220tr; 5. Post |
| **Kết quả mong đợi** | `ct00`: 3 dòng; Nợ 156 + Nợ 133 = Có 331 = 220tr |
| **Bút toán mong đợi** | **Nợ 156: 200,000,000 + Nợ 133: 20,000,000 / Có 331: 220,000,000** |
| **Ghi chú** | Module PUR chưa có — workaround thủ công. Không có PO, GRN, 3-way match. |

---

### CY02 — Bán hàng (Workaround PK1)

**Ưu tiên: P2 | Module chưa triển khai.**

---

#### UAT-02-01 — Ghi nhận doanh thu bán hàng bằng PK1

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-02-01 |
| **Chức năng** | PK1 — Ghi nhận doanh thu (workaround cho module SAL) |
| **Dữ liệu đầu vào** | Ngày: 12/06/2026; KH: KH001; Doanh thu: 300,000,000; Thuế GTGT 10%: 30,000,000 |
| **Các bước thao tác** | 1. PK1 mới; 2. Nợ 131 / 330tr; 3. Có 511 / 300tr; 4. Có 3331 / 30tr; 5. Post |
| **Kết quả mong đợi** | `ct00`: Nợ 131 = Có 511 + Có 3331 = 330tr |
| **Bút toán mong đợi** | **Nợ 131: 330,000,000 / Có 511: 300,000,000 + Có 3331: 30,000,000** |

---

### CY03 — Kho (Workaround PK1)

**Ưu tiên: P3 | Module chưa triển khai.**

---

#### UAT-03-01 — Ghi nhận giá vốn hàng bán bằng PK1

| Trường | Nội dung |
| --- | --- |
| **Mã** | UAT-03-01 |
| **Chức năng** | PK1 — Ghi nhận giá vốn (workaround cho module INV) |
| **Dữ liệu đầu vào** | Ngày: 12/06/2026; Giá vốn: 180,000,000 |
| **Các bước thao tác** | 1. PK1 mới; 2. Nợ 632 / 180tr; 3. Có 156 / 180tr; 4. Post |
| **Kết quả mong đợi** | `ct00`: Nợ 632 / Có 156 = 180tr |
| **Bút toán mong đợi** | **Nợ 632 / Có 156: 180,000,000** |
| **Ghi chú** | Module tồn kho chưa triển khai — không có phiếu xuất kho, kiểm kê, FIFO/LIFO |

---

### CY08 — Sản xuất & Giá thành

**Ưu tiên: P3 | 8/10 bước TODO — SKIP.**

> [!NOTE]
> Module Sản xuất & Giá thành chưa triển khai (chờ Blueprint ERP dệt-may).  
> Toàn bộ kịch bản CY08 được ghi nhận trạng thái **SKIP** trong UAT-RESULTS.md.  
> Closing engine sẵn sàng nhưng module nguồn (lệnh SX, phiếu xuất NVL, tập hợp CP) chưa tồn tại.

---

## 5. Ma trận phủ tầng nghiệp vụ

| Chu trình | # Kịch bản | P0 | P1 | P2 | P3 | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- |
| CY04 Ngân hàng & Quỹ | 5 | 5 | — | — | — | |
| CY06 TSCĐ | 3 | 3 | — | — | — | |
| CY07 CCDC | 2 | 2 | — | — | — | |
| CY09 Nhân sự & Lương | 5 | 4 | 1 | — | — | PAY-01 workaround |
| CY05 Công nợ | 2 | — | 2 | — | — | Thiếu sổ chi tiết theo đối tác |
| CY10 Báo cáo TT99 | 7 | 7 | — | — | — | UAT-10-07 xác nhận P0 ACC-P0-01 |
| CY01 Mua hàng | 1 | — | — | 1 | — | Workaround |
| CY02 Bán hàng | 1 | — | — | 1 | — | Workaround |
| CY03 Kho | 1 | — | — | 1 | — | Workaround |
| CY08 Sản xuất | 0 | — | — | — | SKIP | Chờ Blueprint |
| **Tổng** | **27** | **21** | **3** | **3** | **0** | |

---

## 6. Tiêu chí nghiệm thu tổng thể (Exit Criteria)

| # | Tiêu chí | Ngưỡng |
| --- | --- | --- |
| 1 | Tất cả kịch bản P0 PASS | 100% (21/21) |
| 2 | Kịch bản P1 PASS | ≥ 80% (≥ 2/3) |
| 3 | Không có lỗi sai hạch toán chưa có ticket | 0 lỗi |
| 4 | Không có lỗi mất dữ liệu | 0 lỗi |
| 5 | CĐPS: Σ Nợ = Σ Có | Bắt buộc |
| 6 | B01: Tổng Tài sản = Tổng Nguồn vốn | Bắt buộc |
| 7 | Mỗi lỗi phát hiện có ticket trong UAT-ISSUES.md | 100% lỗi có ticket |

---

## 7. Phân công & Lịch thực hiện UAT

| Giai đoạn | Chu trình | Thời gian dự kiến |
| --- | --- | --- |
| Giai đoạn 1 | CY04 (NH & Quỹ) | 0.5 ngày |
| Giai đoạn 2 | CY06 (TSCĐ) + CY07 (CCDC) | 0.5 ngày |
| Giai đoạn 3 | CY09 (Lương) | 0.5 ngày |
| Giai đoạn 4 | CY05 (Công nợ) + CY10 (Báo cáo) | 1 ngày |
| Giai đoạn 5 | CY01, CY02, CY03 (Workaround) | 0.5 ngày |
| Tổng hợp & Defect triage | — | 0.5 ngày |
| **Tổng** | | **~3.5 ngày** |

---

## 8. Quy tắc thực hiện UAT

1. **Không tự sửa lỗi** trong lúc chạy UAT — ghi nhận và tạo ticket.
2. **Mỗi lỗi = 1 ticket** trong UAT-ISSUES.md với đầy đủ thông tin.
3. **Chụp ảnh màn hình** (screenshot) hoặc ghi log API response làm bằng chứng.
4. **Ký tên nghiệm thu** trên từng kịch bản trong UAT-RESULTS.md.
5. **Chỉ dùng database Staging** — cấm tuyệt đối thao tác trên Production.

---

*Tài liệu lưu tại: `docs/uat/UAT-PLAN.md` | Kết quả ghi tại: `docs/uat/UAT-RESULTS.md` | Lỗi ghi tại: `docs/uat/UAT-ISSUES.md`*
