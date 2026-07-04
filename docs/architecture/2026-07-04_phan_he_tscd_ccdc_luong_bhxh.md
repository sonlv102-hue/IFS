# Phân hệ TSCĐ, CCDC, Tiền lương, BHXH & Posting Engine

- **Ngày:** 2026-07-04 — **Căn cứ:** IFRS.docx chương 6, 18, 19, 20, 21
- **Môi trường:** MinERP_DEV (migration 004/005/006, có rollback tương ứng `*_down.sql`)

## Hiện trạng trước khi làm

Khảo sát MinERP xác nhận dữ liệu phân hệ của phần mềm cũ **rỗng hoàn toàn**
(`dmts` = 0 dòng, `dmcc` = 0, `dmnv` = 3, các bảng khấu hao/phân bổ/BHXH = 0):
doanh nghiệp quản lý tài sản, lương, bảo hiểm ngoài Excel, chỉ hạch toán bút toán
tổng hợp vào sổ cái (số dư 2141x/242/334/338x có trong `cdtk`, không có sổ chi tiết).
→ Không có gì để migrate; xây mới kèm chức năng **nhập số dư đầu kỳ từ Excel**
(mục 18.11, 19.23: lệch NG − KH lũy kế ≠ GTCL hoặc số âm bắt buộc giải trình `adj_note`).

## Phương án đã chọn

1. **Accounting Posting Engine tập trung** (`src/services/postingEngine.js`, ch.6):
   mọi bút toán phân hệ đi qua `postEvent(event, transaction)` — kiểm tra `posting_rules`
   (tiền tố TK Nợ/Có hợp lệ theo sự kiện, có ngày hiệu lực), kiểm tra TK chi tiết
   (TK không có TK con trong `dmtk` — không dùng cờ `tk_sc` vì sổ cái thật ghi cả vào 141),
   ghi cặp dòng Nợ/Có vào `ct00` cùng chuẩn VoucherService, lưu `acc_events`
   (stt_rec 11 ký tự: `MaCt + YYMM + seq`). `reverseEvent` hoàn tác (trigger cũ tự backup ct00history).
2. **TSCĐ** (ch.19): `fa_assets` + `fa_books` (ACCOUNTING ghi sổ, TAX để so sánh — 3 lớp khấu hao
   rút gọn), `fa_dep_schedules` theo kỳ (nháp → ghi sổ `KH1` → hoàn tác), `fa_movements`
   (điều chuyển/tạm dừng/tiếp tục/thanh lý `TL1`, bắt buộc lý do). Khấu hao đường thẳng,
   tháng lẻ tính theo ngày; dừng khi đủ giá trị phải KH; số dư chuyển đổi chốt tại `opening_period`.
   Thanh lý: Nợ 214x + Nợ 8111 (GTCL) / Có 211x; thu nhập/chi phí tiền thanh lý lập phiếu thu/chi.
3. **CCDC** (ch.18): `tool_items` + `tool_alloc_schedules` (Nợ CP / Có 242, `PB1`) + `tool_movements`
   (báo mất `LOST`: Nợ 1381 hoặc TK phải thu cá nhân / Có 242). Phân bổ 1 lần hoặc theo số kỳ;
   CCDC phân bổ hết vẫn theo dõi hiện vật (18.17).
4. **Tiền lương** (ch.20): `hr_employees` (labor_type quyết định nhánh TK 622/627/641/642),
   `hr_attendance_codes` + `hr_attendance` (khóa khi kỳ lương đã duyệt), `pr_components`
   (công thức chuỗi, đánh giá bằng parser riêng — không eval; trace lưu công thức + giá trị biến),
   `pr_runs` nháp → duyệt → ghi sổ (`LG1`: Nợ CP theo bộ phận / Có 3341x; khấu trừ Nợ 334 / Có 141...).
5. **BHXH & Công đoàn** (ch.21): `ins_rule_versions` (mức đóng 21.3 seed làm cấu hình có ngày hiệu lực:
   NLĐ 10,5% + DPCD 1% đoàn viên; DN 21,5% + KPCĐ 2%), `ins_expense_map` (TK chi phí phần DN theo
   labor_type × khoản, khớp dmtk thật: 62212/627121/641121/642122...), `ins_runs/lines`
   (KL ≥ 14 ngày → không đóng, ghi dòng SKIP), ghi sổ `BH1` 2 sự kiện (DN, NLĐ),
   đối chiếu danh sách với bảng lương (21.22). Đoàn phí (33888) tách riêng KPCĐ (3382).

## Kiểm chứng (bằng chứng)

- Bộ test FA/CCDC 32/32 PASS; Lương/BHXH 35/35 PASS (scratchpad `verify_fa_tool.mjs`, `verify_payroll_ins.mjs`).
- Đối chiếu sổ phụ = sổ cái từng TK: diff = 0 (214x, 242x).
- Số kiểm nghiệm: KH 1,2 tỷ/60 tháng = 20tr/kỳ; vào 16/06 → 15/30 ngày; BHXH 8%/14% của 13tr
  = 1.040.000/1.820.000; KPCĐ 2% = 260.000; đoàn phí chỉ trích của đoàn viên.
- Hồi quy toàn hệ thống sau khi thêm 3 phân hệ: testVouchers, testStability, testReports,
  verify_all, verify_tt99_fs (B01 vẫn cân), verify_users — ALL PASS.

## Ảnh hưởng

- `ct00` có thêm 5 mã chứng từ mới (KH1/PB1/TL1/LG1/BH1) — các báo cáo TT99/TT200, sổ sách
  tự nhận vì đọc từ ct00. Chưa đăng ký vào `dmct` (không ảnh hưởng app; ghi nhận nếu cần in phiếu).
- 6 quyền mới; user phải đăng nhập lại để nhận quyền.

## Rollback

Chạy `006_insurance_down.sql` → `005_payroll_down.sql` → `004_fa_tool_down.sql`
(sau khi hoàn tác hết bút toán qua API unpost — script không tự xóa ct00).

## Điểm chờ dữ liệu/nghiệp vụ từ doanh nghiệp

1. **File chấm công Excel mẫu** — để dựng cấu hình nhập tự động (20.2–20.4);
   hiện nhập bằng dán TSV `emp_code / mã công / số lượng`.
2. Danh sách TSCĐ + bảng khấu hao Excel hiện hành (đối chiếu tổng với 211/214 trong cdtk).
3. Danh sách CCDC đang phân bổ (đối chiếu 24211/24221...).
4. Thang bảng lương, phụ cấp, quy chế OT thực tế → chỉnh `pr_components`.
5. Sàn/trần đóng BHXH theo lương cơ sở/lương tối thiểu vùng hiện hành → điền
   `floor_amount/cap_amount` trong `ins_rule_versions` (đang để trống).
6. Thuế TNCN (lũy tiến, giảm trừ gia cảnh) — chưa làm ở đợt này, sẽ là khoản DEDUCTION
   cấu hình + bảng thuế suất riêng.
