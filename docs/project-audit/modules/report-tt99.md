# Rà soát Báo cáo Tài chính & Sổ kế toán theo TT99/2025

**Ngày:** 2026-07-05
**Phạm vi:** Kiểm tra mapping tài khoản, nguồn dữ liệu, công thức, số đầu kỳ, phát sinh trong kỳ, số cuối kỳ, quan hệ sổ chi tiết ↔ sổ cái ↔ BCTC, mẫu Excel/PDF, phần ký báo cáo.
**Tham chiếu:** TT99/2025/TT-BTC (có hiệu lực từ 01/01/2026), TT200/2014/TT-BTC (trước 2026)

---

## 1. Bảng cân đối số phát sinh (CĐPS)

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| Nguồn dữ liệu | ✅ OK | `cdtk` (số dư đầu năm) + `ct00` (phát sinh `status='2'`). Hỗ trợ lọc `ma_dvcs` |
| Số đầu kỳ | ✅ OK | `cdtk.du_no00 + ct00(đầu năm→trước fromDate)` — netting Nợ/Có |
| Phát sinh trong kỳ | ✅ OK | `ct00.ps_no/ps_co` trong [fromDate,toDate], status='2' |
| Số cuối kỳ | ✅ OK | `đầu kỳ + phát sinh` — netting tự động |
| API | ✅ OK | `GET /api/v1/reports/trial-balance?fromDate=&toDate=&branch=` |
| UI | ✅ DONE | View `trial-balance` hoạt động, FEATURE_REGISTRY = 'done' |
| Excel export | ✅ OK | `exportTrialBalanceToExcel()` — 8 cột chuẩn, header 2 tầng |
| Chữ ký | ✅ OK | 3 vị trí: Người lập biểu, Kế toán trưởng, Giám đốc |
| **Vấn đề** | ⚠️ RPT-01 | Thiếu **dòng tổng cộng** ở cuối bảng CĐPS (tổng dư Nợ/Có đầu kỳ, PS Nợ/Có, dư Nợ/Có cuối kỳ) |
| **Vấn đề** | ⚠️ RPT-02 | Thiếu kiểm tra cân đối: `Tổng dư Nợ đầu kỳ = Tổng dư Có đầu kỳ`, `Tổng PS Nợ = Tổng PS Có` |
| **Vấn đề** | ⚠️ RPT-03 | Chưa phân cấp TK tổng hợp/chi tiết — hiển thị phẳng tất cả TK, không nhóm theo TK cha |

---

## 2. Sổ cái (General Ledger / Sổ chi tiết TK)

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| Nguồn dữ liệu | ✅ OK | `cdtk` (đầu kỳ) + `ct00` (phát sinh chi tiết) |
| Số dư đầu kỳ | ✅ OK | `cdtk(năm) + ct00(đầu năm→trước fromDate)` |
| Phát sinh | ✅ OK | Chi tiết từng bút toán: ngày, số CT, TK đối ứng, PS Nợ/Có, diễn giải |
| Số dư lũy kế | ✅ OK | Running balance tính đúng |
| API | ✅ OK | `GET /api/v1/reports/account-ledger?account=&fromDate=&toDate=&branch=` |
| UI | ✅ DONE | View `cash-ledger` hoạt động |
| Excel export | ❌ THIẾU | Chưa có hàm `exportAccountLedgerToExcel()` |
| **Vấn đề** | 🔴 RPT-04 | **Thiếu Excel export cho Sổ cái** — chỉ có export cho BCTC và CĐPS |
| **Vấn đề** | ⚠️ RPT-05 | Sổ cái hiện dùng chung view `cash-ledger` — tên menu "Sổ chi tiết tài khoản" đúng, nhưng không có view "Sổ cái" riêng (nhóm theo TK cha) |

---

## 3. Sổ nhật ký chung (General Journal)

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| Nguồn dữ liệu | ✅ OK | `ct00` theo ngày, số CT, stt_rec, status='2' |
| Phân trang | ✅ OK | OFFSET/FETCH, max 5000 rows |
| API | ✅ OK | `GET /api/v1/reports/general-journal?fromDate=&toDate=&branch=&page=&limit=` |
| UI | ✅ DONE | View `general-journal` hoạt động |
| Excel export | ❌ THIẾU | Chưa có hàm `exportGeneralJournalToExcel()` |
| **Vấn đề** | 🔴 RPT-06 | **Thiếu Excel export cho Sổ nhật ký chung** |
| **Vấn đề** | ⚠️ RPT-07 | Thiếu dòng tổng PS Nợ/PS Có tổng cộng — cần cho mẫu sổ chuẩn TT99 |

---

## 4. Bảng cân đối kế toán (B01-DN — Báo cáo tình hình tài chính)

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| Template | ✅ OK | 91 chỉ tiêu (line_code 100→440, gồm 411a, 411b, 420a, 420b) |
| Mapping TK | ✅ OK | Đọc từ `report_lines.tk_prefixes`, không hard-code |
| Công thức | ✅ OK | Iterative formula evaluation (guard 25 vòng) |
| Công nợ tách đối tác | ✅ OK | `per_partner=1` cho 131, 331, 336, 337, 338 — dùng `cdkh` |
| Clamp positive | ✅ OK | `clamp_positive=1` cho 1381, thuế 333x, 171 |
| Số đầu năm | ✅ OK | `cdtk` của năm báo cáo |
| Số cuối kỳ (năm đã khóa) | ✅ OK | Dùng `cdtk` năm+1 (official closing) |
| Số cuối kỳ (giữa năm) | ✅ OK | Đầu năm + PS + kết chuyển ảo (621/622/627→154, lớp 5-8→4212) |
| Cân đối 280=440 | ✅ OK | `balance_check` trong API response |
| Unmapped accounts | ✅ OK | Trả về danh sách TK có dư nhưng không khớp mẫu |
| API | ✅ OK | `GET /api/v1/reports/fs?report=B01&date=&branch=&period_type=` |
| UI | ✅ DONE | View `tt200` hiển thị B01 |
| Excel export | ✅ OK | Đúng mẫu TT99: header đơn vị/MST, mẫu số, tiêu đề, bảng 5 cột, chữ ký 3 vị trí |
| Mẫu giữa niên độ | ✅ OK | `B01a-DN` (đầy đủ) + `B01b-DN` (tóm lược) |
| **Vấn đề** | ⚠️ RPT-08 | 6 dòng `is_provisional=1` chưa được kế toán trưởng xác nhận: 135 (phải thu NH khác), 313 (cổ tức), 321 (vay NH), 339 (vay DH), 24 (chi phí đi vay B02) |
| **Vấn đề** | ⚠️ RPT-09 | Dòng 200 (Tài sản dài hạn) công thức `210+220+230+240+250+260+270` — nhưng 270 ở cấp VIII "Tài sản dài hạn khác", nên 280=100+200 là TỔNG TÀI SẢN, chính xác |
| **Vấn đề** | ⚠️ RPT-10 | Thiếu cột **Thuyết minh** (note_reference) — template có cột nhưng seed chưa gán giá trị `note_reference` cho bất kỳ dòng nào |
| **Vấn đề** | ⚠️ RPT-11 | TT200→TT99 chuyển tiếp: khi kỳ < 2026-01-01, API V2 fallback nhưng chưa có template TT200 trong `report_templates` — phải dùng API TT200 riêng (`/api/v1/reports/tt200/bs`) |

---

## 5. Báo cáo kết quả hoạt động kinh doanh (B02-DN)

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| Template | ✅ OK | 20 chỉ tiêu (01→71) |
| Mapping TK | ✅ OK | `pl_activity` dùng PS ròng theo `side` (credit cho doanh thu, debit cho chi phí) |
| Công thức | ✅ OK | `10=01-02`, `20=10-11`, `30=20+21+22-23-25-26`, `50=30+40`, `60=50-51-52` |
| Kỳ so sánh | ✅ OK | Hỗ trợ `compareFrom/compareTo`, default lùi 1 năm |
| API | ✅ OK | `GET /api/v1/reports/fs?report=B02&fromDate=&toDate=&branch=` |
| UI | ❌ PARTIAL | Menu item `rpt-income` trỏ tới placeholder — không có view riêng |
| Excel export | ✅ OK | Dùng chung `exportReportToExcel()` |
| **Vấn đề** | 🔴 RPT-12 | **B02 thiếu view giao diện riêng** — hiện chỉ truy cập qua tab `tt200` chung |
| **Vấn đề** | ⚠️ RPT-13 | Dòng 24 (chi phí đi vay) `tk: '6352'` — `is_provisional=1`, chưa xác nhận TK |
| **Vấn đề** | ⚠️ RPT-14 | TT200 engine B02 dùng logic cặp đối ứng (tk_no/tk_co/911) — TT99 engine B02 dùng PS ròng đơn giản hơn. Hai engine cho **kết quả khác nhau** nếu có bút toán phức tạp đa tài khoản |

---

## 6. Báo cáo lưu chuyển tiền tệ (B03a-DN — phương pháp trực tiếp)

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| Template | ✅ OK | 31 chỉ tiêu + 20 cashflow rules |
| Phân loại dòng tiền | ✅ OK | Rule-based: TK tiền × TK đối ứng → line_code, ưu tiên theo priority |
| SKIP nội bộ | ✅ OK | Chuyển tiền giữa 111↔112↔113 bỏ qua (không trùng đếm) |
| Tiền đầu kỳ (60) | ✅ OK | `cdtk + ct00` tính chính xác theo ngày |
| Kiểm tra 70 vs thực tế | ✅ OK | `meta.check_70_vs_actual` so sánh line_70 vs actual_closing_cash |
| API | ✅ OK | `GET /api/v1/reports/fs?report=B03&fromDate=&toDate=&branch=` |
| UI | ❌ PARTIAL | Menu item `rpt-cashflow` trỏ tới placeholder |
| Excel export | ✅ OK | Dùng chung `exportReportToExcel()` |
| **Vấn đề** | 🔴 RPT-15 | **B03 thiếu view giao diện riêng** |
| **Vấn đề** | ⚠️ RPT-16 | Chỉ tiêu 61 (Ảnh hưởng tỷ giá) = `calc_type: 'none'` — không tự động tính, phải nhập tay nhưng **chưa có giao diện nhập điều chỉnh** |
| **Vấn đề** | ⚠️ RPT-17 | Phương pháp gián tiếp (B03b-DN) chưa có template |
| **Vấn đề** | ⚠️ RPT-18 | Rule outflow 635 (chi phí đi vay) đặt ở line_code 04 — đúng. Nhưng 635 gồm nhiều khoản (lãi vay, phí bảo lãnh...), chưa tách riêng chi phí lãi vay |

---

## 7. Thuyết minh báo cáo tài chính (B05-DN)

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| Template | ❌ THIẾU | Không có template B05-DN trong seed |
| API | ❌ THIẾU | Không có API riêng cho thuyết minh |
| UI | ❌ THIẾU | Menu item `rpt-notes` trỏ tới placeholder |
| **Vấn đề** | 🔴 RPT-19 | **Toàn bộ B05-DN (Thuyết minh BCTC) chưa triển khai** |
| **Vấn đề** | ⚠️ RPT-10 | Cột `note_reference` trong `report_lines` tồn tại nhưng chưa gán giá trị → liên kết B01→B05 chưa hoạt động |

---

## 8. Công nợ phải thu (AR)

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| Sổ chi tiết TK 131 | ✅ OK | Dùng view `cash-ledger` với TK=131x |
| Tách theo đối tác | ✅ PARTIAL | B01 line 131 dùng `per_partner=1` trên `cdkh` — nhưng **sổ chi tiết theo đối tác** chưa có view/API riêng |
| Báo cáo tuổi nợ | ❌ THIẾU | Menu `rpt-ar-aging` trỏ tới placeholder |
| **Vấn đề** | 🔴 RPT-20 | **Thiếu sổ chi tiết công nợ theo đối tác** — TT99 yêu cầu Sổ chi tiết TK 131 tách theo từng khách hàng |
| **Vấn đề** | ⚠️ RPT-21 | Thiếu báo cáo tuổi nợ phải thu (aging report) |

---

## 9. Công nợ phải trả (AP)

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| Sổ chi tiết TK 331 | ✅ OK | Dùng view `cash-ledger` với TK=331x |
| Tách theo đối tác | ✅ PARTIAL | B01 line 311 dùng `per_partner=1` — sổ chi tiết theo NCC chưa có view riêng |
| **Vấn đề** | 🔴 RPT-22 | **Thiếu sổ chi tiết công nợ phải trả theo đối tác** |

---

## 10. Tiền mặt và tiền gửi

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| Sổ quỹ tiền mặt (111) | ✅ OK | View `cash-ledger` TK=1111 |
| Sổ tiền gửi NH (112) | ✅ OK | View `cash-ledger` TK=1121 |
| B01 mapping | ✅ OK | Line 111: `tk: '111,112,113'` |
| B03 tiền đầu/cuối kỳ | ✅ OK | Line 60: `tk: '111,112,113,12811,12881'` |
| Sổ quỹ mẫu riêng | ❌ THIẾU | Menu `rpt-cash-book` trỏ placeholder |
| Sổ TGNH mẫu riêng | ❌ THIẾU | Menu `rpt-bank-ledger` trỏ placeholder |
| **Vấn đề** | ⚠️ RPT-23 | Sổ quỹ tiền mặt và Sổ TGNH dùng chung view `cash-ledger` — thiếu mẫu sổ riêng theo TT99 (có cột: Chứng từ Thu/Chi, Diễn giải, Thu vào, Chi ra, Tồn) |

---

## 11. Tài sản cố định

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| B01 mapping TSCĐ | ✅ OK | Lines 222(211), 223(2141), 225(212), 226(2142), 228(213), 229(2143) — nguyên giá + hao mòn |
| B01 mapping BĐS đầu tư | ✅ OK | Lines 241(217), 242(2147) |
| Sổ TSCĐ | ❌ THIẾU | Menu `rpt-fa-ledger` trỏ placeholder |
| **Vấn đề** | 🔴 RPT-24 | **Thiếu Sổ TSCĐ** theo mẫu TT99 (bảng theo dõi nguyên giá, khấu hao, giá trị còn lại theo từng TS) |
| **Vấn đề** | ⚠️ RPT-25 | Thiếu đối chiếu sổ TSCĐ ↔ sổ cái TK 211/2141 — accounting-core-audit lỗi #10 cũng đề cập |

---

## 12. Công cụ dụng cụ & Chi phí trả trước

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| B01 mapping | ✅ OK | Line 161: `tk: '2421'` (NH), line 271: `tk: '2422'` (DH) |
| Sổ CCDC | ❌ THIẾU | Chưa có API/view sổ theo dõi CCDC theo mẫu chuẩn |
| **Vấn đề** | 🔴 RPT-26 | **Thiếu Sổ theo dõi CCDC** theo mẫu TT99 |

---

## 13. Giá thành & Tồn kho

| Tiêu chí | Kết quả | Ghi chú |
| --- | --- | --- |
| B01 mapping | ✅ OK | Line 141: `tk: '151,152,153,154,155,156,157,158'` |
| Kết chuyển ảo | ✅ OK | 621/622/627 → 154 khi chưa khóa sổ |
| Sổ chi phí SX | ❌ THIẾU | Menu `rpt-prod-ledger` trỏ placeholder |
| **Vấn đề** | 🔴 RPT-27 | **Thiếu Sổ chi phí sản xuất** và **Thẻ tính giá thành** |
| **Vấn đề** | ⚠️ RPT-28 | Thiếu Thẻ kho / Sổ chi tiết vật tư (TK 152, 153, 155, 156) |

---

## Tổng hợp Vấn đề & Mức độ

### Lỗi nghiêm trọng (🔴 P1 — Thiếu chức năng bắt buộc)

| Mã | Mô tả | Ảnh hưởng |
| --- | --- | --- |
| RPT-04 | Thiếu Excel export Sổ cái | Không xuất được sổ kế toán bắt buộc |
| RPT-06 | Thiếu Excel export Sổ nhật ký chung | Tương tự |
| RPT-12 | B02 (KQKD) thiếu view giao diện riêng | Phải xem qua tab chung, không direct access |
| RPT-15 | B03 (LCTT) thiếu view giao diện riêng | Tương tự |
| RPT-19 | Toàn bộ Thuyết minh BCTC (B05-DN) chưa triển khai | Thiếu báo cáo bắt buộc theo TT99 |
| RPT-20 | Thiếu sổ chi tiết công nợ phải thu theo đối tác | Không đáp ứng yêu cầu TT99 |
| RPT-22 | Thiếu sổ chi tiết công nợ phải trả theo đối tác | Tương tự |
| RPT-24 | Thiếu Sổ TSCĐ theo mẫu | Tương tự |
| RPT-26 | Thiếu Sổ CCDC theo mẫu | Tương tự |
| RPT-27 | Thiếu Sổ chi phí SX / Thẻ giá thành | Tương tự |

### Lỗi trung bình (⚠️ P2 — Cần bổ sung/sửa)

| Mã | Mô tả |
| --- | --- |
| RPT-01 | CĐPS thiếu dòng tổng cộng |
| RPT-02 | CĐPS thiếu kiểm tra cân đối |
| RPT-03 | CĐPS chưa phân cấp TK |
| RPT-05 | Sổ cái chưa tách view riêng (nhóm TK cha) |
| RPT-07 | Sổ NKC thiếu dòng tổng PS |
| RPT-08 | 6 dòng provisional chưa xác nhận |
| RPT-10 | Cột Thuyết minh B01 chưa gán giá trị |
| RPT-11 | Chuyển tiếp TT200→TT99 chưa liền mạch |
| RPT-13 | B02 dòng 24 (chi phí đi vay) TK tạm |
| RPT-14 | TT200 vs TT99 engine B02 cho kết quả khác |
| RPT-16 | B03 chỉ tiêu 61 (tỷ giá) chưa có UI nhập điều chỉnh |
| RPT-17 | B03 phương pháp gián tiếp chưa có |
| RPT-18 | B03 rule 635 chưa tách lãi vay |
| RPT-21 | Thiếu báo cáo tuổi nợ (aging) |
| RPT-23 | Sổ quỹ / Sổ TGNH chưa có mẫu riêng |
| RPT-25 | Thiếu đối chiếu sổ TSCĐ ↔ sổ cái |
| RPT-28 | Thiếu Thẻ kho / Sổ chi tiết vật tư |

---

## Tickets

### RPT-T01: Bổ sung dòng tổng + kiểm tra cân đối cho CĐPS (RPT-01, RPT-02)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P2 |
| Phạm vi | Thêm dòng tổng cộng và check cân đối vào API trial-balance + Excel export |
| File tác động | `src/controllers/reportController.js` (getTrialBalance), `src/services/reportExportService.js` (exportTrialBalanceToExcel) |
| Database | Không |
| API bổ sung | Thêm `totals` object vào response |
| UI bổ sung | Hiển thị dòng tổng cuối bảng + warning nếu mất cân |
| Permission | Không thay đổi |
| Hạch toán | Không |
| Test | Kiểm tra tổng Nợ = tổng Có ở cả 3 cặp cột |
| Điều kiện nghiệm thu | Dòng tổng hiển thị đúng; cân đối Nợ=Có ở đầu kỳ, PS, cuối kỳ |
| Phụ thuộc | Không |
| Ước lượng | S |

---

### RPT-T02: Phân cấp TK tổng hợp/chi tiết trong CĐPS (RPT-03)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P2 |
| Phạm vi | Nhóm TK theo cấp cha (3 chữ số → 4 chữ số → chi tiết), tô đậm TK cấp 1, indent TK con |
| File tác động | `src/controllers/reportController.js`, `src/services/reportExportService.js`, `public/app.js` (view trial-balance) |
| Database | Tham chiếu `dmtk.cap_tk` hoặc logic length(tk) |
| API bổ sung | Thêm `level` / `is_parent` vào response rows |
| UI bổ sung | Indent, bold, collapsible groups |
| Permission | Không thay đổi |
| Hạch toán | Không |
| Test | TK 3 chữ số hiện bold, TK con indent đúng cấp |
| Điều kiện nghiệm thu | Hiển thị đúng phân cấp ≥ 2 cấp; collapse/expand hoạt động |
| Phụ thuộc | Không |
| Ước lượng | M |

---

### RPT-T03: Excel export Sổ cái (RPT-04)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P1 |
| Phạm vi | Tạo `exportAccountLedgerToExcel()`, route `GET /api/v1/export/ledger` |
| File tác động | `src/services/reportExportService.js` (thêm function), `src/controllers/exportController.js` (thêm route), `src/routes/` |
| Database | Không |
| API bổ sung | `GET /api/v1/export/ledger?account=&fromDate=&toDate=&branch=` |
| UI bổ sung | Nút "Xuất Excel" trên view cash-ledger |
| Permission | `reports.view` |
| Hạch toán | Không |
| Test | Export file .xlsx, mở được, dữ liệu khớp API, có chữ ký |
| Điều kiện nghiệm thu | File Excel đúng mẫu sổ cái TT99: header, bảng chi tiết, chữ ký |
| Phụ thuộc | Không |
| Ước lượng | M |

---

### RPT-T04: Excel export Sổ nhật ký chung (RPT-06)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P1 |
| Phạm vi | Tạo `exportGeneralJournalToExcel()`, route `GET /api/v1/export/gj` |
| File tác động | `src/services/reportExportService.js`, `src/controllers/exportController.js`, `src/routes/` |
| Database | Không |
| API bổ sung | `GET /api/v1/export/gj?fromDate=&toDate=&branch=` |
| UI bổ sung | Nút "Xuất Excel" trên view general-journal |
| Permission | `reports.view` |
| Hạch toán | Không |
| Test | Export file .xlsx khớp dữ liệu, có dòng tổng PS |
| Điều kiện nghiệm thu | File Excel đúng mẫu NKC TT99 |
| Phụ thuộc | Không |
| Ước lượng | M |

---

### RPT-T05: View giao diện riêng cho B02 KQKD (RPT-12)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P1 |
| Phạm vi | Tạo view/tab `rpt-income` trỏ API `/api/v1/reports/fs?report=B02`, cập nhật FEATURE_REGISTRY |
| File tác động | `public/app.js` (thêm view + registry entry), `public/style.css` |
| Database | Không |
| API bổ sung | Đã có — chỉ cần UI |
| UI bổ sung | Bảng B02 với filter kỳ, nút xuất Excel |
| Permission | `reports.view` |
| Hạch toán | Không |
| Test | View hiển thị đúng data B02; xuất Excel hoạt động |
| Điều kiện nghiệm thu | Menu `rpt-income` mở view thực, badge "Sắp có" bị xóa |
| Phụ thuộc | Không |
| Ước lượng | M |

---

### RPT-T06: View giao diện riêng cho B03 LCTT (RPT-15)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P1 |
| Phạm vi | Tạo view/tab `rpt-cashflow` trỏ API `/api/v1/reports/fs?report=B03`, cập nhật FEATURE_REGISTRY |
| File tác động | `public/app.js`, `public/style.css` |
| Database | Không |
| API bổ sung | Đã có |
| UI bổ sung | Bảng B03 với check 70 vs actual, nút xuất Excel |
| Permission | `reports.view` |
| Hạch toán | Không |
| Test | View hiển thị đúng; check_70 hiển thị chênh lệch |
| Điều kiện nghiệm thu | Menu `rpt-cashflow` mở view thực |
| Phụ thuộc | Không |
| Ước lượng | M |

---

### RPT-T07: Sổ chi tiết công nợ theo đối tác — AR/AP (RPT-20, RPT-22)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P1 |
| Phạm vi | API sổ chi tiết công nợ tách theo ma_kh cho TK 131 và 331, view/tab `rpt-ap-ledger` |
| File tác động | `src/controllers/reportController.js` (thêm endpoint), `public/app.js` (thêm view + registry) |
| Database | Đọc `cdkh` + `ct00` GROUP BY ma_kh |
| API bổ sung | `GET /api/v1/reports/partner-ledger?account=131&fromDate=&toDate=&branch=` |
| UI bổ sung | View sổ công nợ với filter TK 131/331, chọn đối tác, danh sách tổng hợp |
| Permission | `reports.view` |
| Hạch toán | Không |
| Test | Tổng sổ chi tiết theo KH = sổ cái TK 131; tương tự TK 331 |
| Điều kiện nghiệm thu | Sổ chi tiết theo KH khớp sổ cái; export Excel |
| Phụ thuộc | Không |
| Ước lượng | L |

---

### RPT-T08: Gán cột Thuyết minh cho template B01 (RPT-10)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P2 |
| Phạm vi | Cập nhật seed `002_seed_tt99_templates.js` gán `note_reference` cho các dòng B01 |
| File tác động | `scripts/migrations/002_seed_tt99_templates.js` |
| Database | UPDATE report_lines SET note_reference |
| API bổ sung | Không — đã có cột trong response |
| UI bổ sung | Không — cột đã hiển thị |
| Permission | Không |
| Hạch toán | Không |
| Test | API response có note_reference đúng; Excel cột C (Thuyết minh) có giá trị |
| Điều kiện nghiệm thu | ≥ 20 dòng B01 có note_reference theo TT99 |
| Phụ thuộc | Không |
| Ước lượng | S |

---

### RPT-T09: Xác nhận/sửa các dòng provisional (RPT-08, RPT-13)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P2 |
| Phạm vi | Rà soát 6 dòng `is_provisional=1` với kế toán trưởng, sửa mapping nếu cần |
| File tác động | `scripts/migrations/002_seed_tt99_templates.js`, chạy lại seed |
| Database | UPDATE report_lines |
| API bổ sung | Không |
| UI bổ sung | Không |
| Permission | Không |
| Hạch toán | Không |
| Test | Không còn dòng provisional sai; B01/B02 số liệu đúng |
| Điều kiện nghiệm thu | Kế toán trưởng ký xác nhận mapping; is_provisional=0 |
| Phụ thuộc | Cần input từ kế toán trưởng |
| Ước lượng | S |

---

### RPT-T10: Sổ TSCĐ theo mẫu TT99 (RPT-24)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P1 |
| Phạm vi | API + view sổ theo dõi TSCĐ từ bảng `fixed_assets`, đối chiếu sổ cái TK 211/2141 |
| File tác động | `src/controllers/reportController.js`, `public/app.js`, `src/services/reportExportService.js` |
| Database | Đọc `fixed_assets` + `ct00` TK 211/2141 |
| API bổ sung | `GET /api/v1/reports/fa-register?fromDate=&toDate=` |
| UI bổ sung | View `rpt-fa-ledger` + Excel export |
| Permission | `reports.view` |
| Hạch toán | Không |
| Test | Tổng nguyên giá sổ TSCĐ = sổ cái TK 211; tổng KH = TK 2141 |
| Điều kiện nghiệm thu | Sổ TSCĐ theo mẫu; đối chiếu khớp sổ cái |
| Phụ thuộc | Phân hệ TSCĐ đã DONE |
| Ước lượng | L |

---

### RPT-T11: Sổ quỹ tiền mặt và Sổ TGNH theo mẫu riêng (RPT-23)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P2 |
| Phạm vi | View riêng `rpt-cash-book` (TK 1111) và `rpt-bank-ledger` (TK 112x) với mẫu sổ chuẩn TT99 |
| File tác động | `public/app.js` (2 view mới + registry), `src/services/reportExportService.js` |
| Database | Không — dùng API account-ledger có sẵn |
| API bổ sung | Không — dùng API có sẵn, chỉ thêm UI |
| UI bổ sung | 2 view với format: Chứng từ Thu/Chi, Diễn giải, Thu vào, Chi ra, Tồn quỹ |
| Permission | `reports.view` |
| Hạch toán | Không |
| Test | Tồn quỹ cuối = sổ cái TK 1111 |
| Điều kiện nghiệm thu | 2 view hoạt động, Excel export đúng mẫu |
| Phụ thuộc | Không |
| Ước lượng | M |

---

### RPT-T12: Thuyết minh BCTC (B05-DN) — Phase 1 khung sườn (RPT-19)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P1 |
| Phạm vi | Tạo template B05, API, view cơ bản — phase 1 chỉ tạo khung các mục, pull dữ liệu tự động được từ engine |
| File tác động | `scripts/migrations/` (template mới), `src/services/financialReportService.js`, `src/controllers/reportController.js`, `public/app.js` |
| Database | Thêm template B05 vào report_templates/report_lines |
| API bổ sung | `GET /api/v1/reports/fs?report=B05` |
| UI bổ sung | View `rpt-notes` |
| Permission | `reports.view` |
| Hạch toán | Không |
| Test | Thuyết minh hiển thị đúng 15+ mục theo TT99 |
| Điều kiện nghiệm thu | View hoạt động; có ít nhất 10 mục thuyết minh với data |
| Phụ thuộc | RPT-T08 (note_reference) |
| Ước lượng | L |

---

### RPT-T13: Sổ CCDC và Sổ chi phí SX (RPT-26, RPT-27, RPT-28)

| Thuộc tính | Giá trị |
| --- | --- |
| Ưu tiên | P2 |
| Phạm vi | API + view sổ theo dõi CCDC từ bảng `prepaid_expenses`, sổ chi phí SX từ ct00 TK 621/622/627/154 |
| File tác động | `src/controllers/reportController.js`, `public/app.js` |
| Database | Đọc `prepaid_expenses` + `ct00` |
| API bổ sung | `GET /api/v1/reports/ccdc-register`, `GET /api/v1/reports/production-cost` |
| UI bổ sung | 2 view mới |
| Permission | `reports.view` |
| Hạch toán | Không |
| Test | Tổng phân bổ CCDC = sổ cái TK 242x |
| Điều kiện nghiệm thu | Sổ CCDC theo mẫu; Sổ chi phí SX tổng khớp sổ cái |
| Phụ thuộc | Phân hệ CCDC đã DONE |
| Ước lượng | L |

---

## Thứ tự thực hiện đề xuất

| Đợt | Tickets | Lý do |
| --- | --- | --- |
| 1 | RPT-T01, RPT-T08, RPT-T09 | Sửa nhanh data/format — size S, không thay đổi kiến trúc |
| 2 | RPT-T03, RPT-T04, RPT-T05, RPT-T06 | Excel export + view cho BCTC — P1, hoàn chỉnh bộ BCTC cốt lõi |
| 3 | RPT-T02, RPT-T07, RPT-T11 | Nâng cấp view: phân cấp, công nợ, sổ quỹ |
| 4 | RPT-T10, RPT-T12, RPT-T13 | Sổ TSCĐ, Thuyết minh, CCDC/SX — phụ thuộc phân hệ |
