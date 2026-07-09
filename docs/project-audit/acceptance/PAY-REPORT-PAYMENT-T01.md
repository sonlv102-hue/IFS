# Biên bản nghiệm thu — PAY-REPORT-T01 + PAY-PAYMENT-T01

**Ngày:** 2026-07-07

## PAY-REPORT-T01 — Báo cáo lương/BHXH tháng

- Tính hoàn toàn từ dữ liệu có sẵn (`pr_run_lines`/`pr_runs`, `ins_run_lines`/`ins_runs`), **không tạo
  bảng mới**. `src/services/payrollReportService.js` — GROUP BY theo `dept_code` (bộ phận), theo loại
  bảo hiểm (`ins_code`), cùng công thức với `PayrollService.listSlips` đã có.
- API: `GET /api/v1/payroll/monthly-report?period=YYYYMM&branch=...`
- UI: menu có sẵn `payroll-report` ("Báo cáo tổng hợp tiền lương", trước là placeholder) — nay hiển thị
  tổng quan + bảng lương theo bộ phận + BHXH theo bộ phận + chi tiết theo loại bảo hiểm.
- **Sự cố phát hiện + sửa:** `ISNULL(NULLIF(RTRIM(e.dept_code), ''), N'(Chưa phân bộ phận)')` bị SQL
  Server cắt ngắn theo độ dài kiểu dữ liệu của **tham số đầu tiên** (`dept_code VARCHAR(16)`) — nhãn dài
  hơn 16 ký tự bị cắt và mất dấu tiếng Việt. Sửa: `CAST(RTRIM(e.dept_code) AS NVARCHAR(50))` trước khi
  đưa vào `ISNULL` để ép kiểu trả về đúng độ dài.
- **Test:** `testPayrollMonthlyReport.js` (14/14 PASS) — dùng dữ liệu thật kỳ `202606` (từ PAY-ADJ-T01),
  xác nhận: đủ nhóm bộ phận (kể cả nhân viên chưa gán bộ phận không bị rơi mất), tổng khớp, kỳ trống vẫn
  trả 200 với mảng rỗng (không lỗi 500).

## PAY-PAYMENT-T01 — Thanh toán lương (Nợ 334 / Có 111-112)

- **Xác minh trước khi code:** `pr_salary_payments`/`pr_payment_lines` được nhắc tới trong
  `docs/PROJECT_STATUS.md` (mục "Cấu trúc") nhưng **không hề tồn tại** trong `MinERP_DEV` — xác nhận
  qua `sys.columns`/query trực tiếp và đọc `005_payroll_up.sql` (chỉ tạo `pr_components`, `pr_runs`,
  `pr_run_lines`). Tài liệu cũ ghi sai — không dựa vào tài liệu, đã tự khảo sát DB thật trước khi thiết
  kế (đúng CLAUDE.md §1).
- **Thiết kế tối giản đã chọn:** không tạo bảng "phiếu thanh toán" riêng (khác UNC) — tái dùng chính
  `pr_runs` (đã là chứng từ nguồn) làm nơi lưu trạng thái thanh toán, tránh phình thêm 1 thực thể mới
  không cần thiết. Migration 018: thêm cột `payment_status/payment_tk/payment_date/payment_acc_event_id/
  paid_by/paid_at` vào `pr_runs`; seed posting rule `PR_PAYMENT` (Nợ 334 / Có 111,112).
- **Nghiệp vụ:** chỉ thanh toán được kỳ lương `status='2'` (đã ghi sổ) và `payment_status != 'paid'`.
  TK chi trả do kế toán nhập tay (không hard-code 111 hay 112 cụ thể). Gộp bút toán theo từng TK 334
  **thực tế đã cấu hình cho từng nhân viên** (`hr_employees.tk_334`, không giả định chỉ có 1 TK 334
  chung) — không giả định, tính từ dữ liệu cấu hình đã có. Chặn: thanh toán trùng, hủy ghi sổ khi đã
  thanh toán (phải hủy thanh toán trước).
- **Sự cố phát hiện + sửa (trong lúc code, trước khi test):** viết nhầm cột `tk_334` là thuộc tính của
  `pr_run_lines` (thực tế đó là thuộc tính của `hr_employees`, JOIN qua `emp_id`) — lỗi SQL "Invalid
  column name 'tk_334'" phát hiện ngay ở lần gọi API thật đầu tiên, đã sửa bằng JOIN đúng bảng.
- **File đã sửa:** `scripts/migrations/018_payroll_payment_up.sql`/`_down.sql`,
  `src/services/payrollService.js` (`payRun`, `unpayRun`, thêm guard trong `unpostRun`),
  `src/controllers/payrollController.js`, `server.js`, `public/app.js` (badge + nút Thanh toán/Hủy TT +
  modal `openPayRunModal`, trong màn hình "Hạch toán tiền lương" có sẵn — không tạo màn hình mới).
- **Test:** `testPayrollPayment.js` (19/19 PASS) — vòng đời đầy đủ: tạo NV test → chấm công → tính
  lương → duyệt → ghi sổ → chặn thanh toán thiếu dữ liệu → thanh toán → chặn thanh toán trùng → chặn
  hủy ghi sổ khi đã thanh toán → hủy thanh toán → hủy ghi sổ thành công → 403 cho người không có
  `payroll.manage`. Dùng kỳ (`period`) sinh động mỗi lần chạy (2070-2078, tránh tràn `smalldatetime`
  giới hạn tới 2079) để cô lập khỏi dữ liệu thật và giữa các lần chạy.

## Test tổng hợp

`npm test` toàn bộ — **29/29 bộ PASS**, exit code 0. Đã dọn dữ liệu test debris phát sinh trong lúc gỡ
lỗi (nhân viên/kỳ lương test còn sót từ các lần chạy thất bại trước khi sửa xong). [Đính chính
DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "33/33 bộ", số thật = 29.]
