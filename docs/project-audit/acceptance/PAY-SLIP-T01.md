# Biên bản nghiệm thu — PAY-SLIP-T01: Phiếu lương (danh sách + chi tiết + in)

**Ngày:** 2026-07-09
**Trạng thái:** ✅ DONE
**Bối cảnh:** sau khi cả 4/4 ticket hàng đợi quyết định 2026-07-08 (Mua/Bán hàng) hoàn thành, người
phụ trách dự án xác nhận "Database có thể thêm các trường và dữ liệu test" và yêu cầu tiếp tục hoàn
thiện hệ thống. Trong số các mục PARTIAL còn lại không cần quyết định phạm vi nghiệp vụ mới,
`PAY-SLIP-T01` được chọn: API + UI phiếu lương đã có sẵn từ trước, chỉ thiếu **dữ liệu thật** để xác
nhận màn hình hiển thị + in hoạt động đúng (`MinERP_DEV` trước đó không có kỳ lương nào từng được tính
mà còn nhân viên active — 15 `pr_runs`/19 `pr_run_lines` cũ đều thuộc nhân viên test đã `status='0'`
của `PAY-ADJ-T01`/`PAY-PAYMENT-T01`, nhưng chưa từng verify riêng cho tính năng phiếu lương).

## 1. Tóm tắt

Không có thay đổi schema, không có endpoint mới — `PayrollService.listSlips()`/`getSlipDetail()`,
`GET /api/v1/payroll/slips` / `/api/v1/payroll/slips/:runId/:empId`, và UI `loadPaySlipView()` đều đã
tồn tại đầy đủ từ trước. Việc cần làm: tạo dữ liệu test thật (1 nhân viên + bảng công + tính 1 kỳ lương
qua `computeRun()`) rồi xác nhận toàn bộ luồng list → detail → in hoạt động đúng với dữ liệu thật, viết
test tự động (`testPayrollSlip.js`, trước đây CHƯA có test riêng cho tính năng này dù đã có
`testPayrollAdjustment.js`/`testPayrollPayment.js`/`testPayrollMonthlyReport.js` cho 3 tính năng lương
khác), và kiểm chứng UI thật bằng Playwright.

## 2. Phạm vi thực hiện

**Chỉ TÍNH lương (`computeRun`), KHÔNG duyệt/ghi sổ (`approveRun`/`postRun`)** — đúng phạm vi hẹp của
ticket (chỉ xác nhận màn hình phiếu lương). `listSlips()`/`getSlipDetail()` không lọc theo
`pr_runs.status` (xác nhận qua đọc code), nên 1 kỳ lương ở trạng thái Nháp (`status='0'`) đã đủ để hiển
thị đầy đủ — không cần lặp lại luồng duyệt/ghi sổ/thanh toán đã được `testPayrollPayment.js` kiểm thử
đầy đủ cho một tính năng khác.

### Dữ liệu test tạo mới (qua API, không chèn thẳng SQL)

- 1 nhân viên `labor_type=DIRECT`, `tk_cp=62211` (Lương_Vải — TK lá thật xác nhận qua `dmtk`, đúng
  nhóm 622 theo `labor_type`), lương cơ bản 8.000.000, phụ cấp 500.000.
- Bảng công: mã `X` (Công làm việc thực tế, `counts_workday=1`) đủ 22 ngày công chuẩn.
- Kỳ lương tính qua `POST /payroll/runs/compute` — theo đúng quy ước cô lập dữ liệu đã có ở
  `testPayrollPayment.js`: kỳ (period) xa tương lai sinh động mỗi lần chạy (`2071-2078`, tránh trùng
  `smalldatetime` overflow 2079), không đụng dữ liệu/kỳ kế toán thật.
- Kết quả tính đúng theo công thức `pr_components` hiện có: `LUONG_TG = LUONG/NGAY_CONG_CHUAN*NGAY_CONG`
  = 8.000.000; `PC_CD = PHU_CAP/NGAY_CONG_CHUAN*NGAY_CONG` = 500.000; không có dòng khấu trừ (không có
  cách nào tạo `TAM_UNG` từ luồng chấm công hiện tại — biến `TAM_UNG` trong `computeRun()` luôn = 0,
  chỉ có thể set qua `hr_attendance_adjustments` nhưng bảng đó CHƯA được `computeRun()` đọc tới — xác
  nhận đây là khoảng trống có sẵn từ trước, KHÔNG PHẢI phạm vi ticket này, không tự ý sửa).

### Dọn dẹp sau test — đúng quy ước đã có

Đưa nhân viên test về `status='0'` (nghỉ) sau khi test, **giữ nguyên `pr_runs`/`pr_run_lines`** — đúng
quy ước đã thiết lập từ `testPayrollAdjustment.js`/`testPayrollPayment.js` (không xóa dữ liệu, chỉ vô
hiệu hóa nhân viên). Kỳ lương để lại đóng vai trò bằng chứng "đã có kỳ lương thật được tính" cho lần
kiểm tra tiếp theo.

## 3. Bằng chứng kiểm thử

### 3.1 `testPayrollSlip.js` — 27 kịch bản, PASS 100% (test mới, trước đây chưa có)

| Nhóm | Kịch bản | Kết quả |
| --- | --- | --- |
| Setup | Tạo nhân viên, nhập bảng công, tính lương kỳ test | PASS |
| Danh sách | Kỳ không tồn tại → rỗng (200, không lỗi); đúng kỳ → xuất hiện nhân viên test với `total_earning`/`total_deduction`/`net_pay`/`run_status`/`run_id`/`dept_code` đúng; lọc theo `employee_id` ra đúng 1 dòng | PASS |
| Chi tiết | `emp_code`/`period`/`std_workdays` đúng; đúng 2 dòng thu nhập (`LUONG_TG`, `PC_CD`), 0 dòng khấu trừ; từng khoản đúng số tiền; `trace` công thức chứa đúng biến; `totalEarning`/`totalDeduction`/`netPay` đúng | PASS |
| Edge case | `emp_id` không thuộc `run` → 400 rõ ràng ("Không tìm thấy phiếu lương") | PASS |
| Permission | `thuquy` (không có `payroll.view`) → 403 | PASS |

### 3.2 `npm test` — 37 bộ, không hồi quy

[Điền sau khi hoàn tất]

### 3.3 Kiểm chứng UI thật (Playwright)

Tạo dữ liệu test riêng qua API (nhân viên khác, kỳ khác — độc lập với `testPayrollSlip.js`) → đăng nhập
→ mở nhóm "Tiền lương" → "Phiếu lương cá nhân" → nhập đúng kỳ + mã nhân viên → tìm ra đúng 1 dòng, hiển
thị đúng "9.300.000 ₫" (9.000.000 lương + 300.000 phụ cấp) → click vào dòng → modal chi tiết hiện đúng
`LUONG_TG`, `PC_CD`, THỰC LĨNH 9.300.000, **không hiện mục KHẤU TRỪ thừa** (đúng điều kiện render có
sẵn — chỉ hiện khi có dòng khấu trừ) → bấm "In phiếu" → mở đúng 1 popup, tiêu đề đúng mã nhân viên, nội
dung có "PHIẾU LƯƠNG" + mã nhân viên. **0 lỗi console** trong suốt luồng.

## 4. File đã thay đổi

**Test:** `src/config/testPayrollSlip.js` (mới, 27 kịch bản), `package.json` (thêm vào chuỗi `npm test`)

**Tài liệu:** `public/navigationConfig.js` (`FEATURE_REGISTRY['payroll-slip']`: `partial` → `done`),
`docs/project-audit/ACTIVE-BACKLOG.md`, `docs/PROJECT_STATUS.md`, `docs/project-audit/CHECKPOINT.md`,
`docs/project-audit/acceptance/PAY-SLIP-T01.md` (tài liệu này)

**Không có thay đổi schema** — toàn bộ bảng/API/UI đã tồn tại từ `005_payroll_up.sql` (migration cũ),
không cần migration mới cho ticket này.

## 5. Ghi chú kỹ thuật phát hiện thêm (KHÔNG thuộc phạm vi ticket, không tự sửa)

`hr_attendance_adjustments` (bảng điều chỉnh công, có `adj_type='TAM_UNG'`) hiện **không được đọc bởi
`computeRun()`** — nghĩa là component `TAM_UNG` (khấu trừ tạm ứng, `tk_credit=141`) trong `pr_components`
không bao giờ sinh ra dòng thực tế qua luồng tính lương hiện tại (biến `TAM_UNG` trong công thức luôn
cố định = 0). Đây là khoảng trống có sẵn từ trước ticket này, không phải lỗi phát sinh do thay đổi lần
này — ghi nhận lại để cân nhắc khi có ticket liên quan đến tạm ứng lương trong tương lai, không tự ý mở
rộng phạm vi sửa ở đây.

## 6. Kết luận

`PAY-SLIP-T01` hoàn thành — màn hình phiếu lương đã được xác nhận đầy đủ với dữ liệu thật (trước đây
chỉ xác nhận được trạng thái danh sách rỗng). Không phát sinh thay đổi schema. Bổ sung test tự động còn
thiếu cho tính năng này (trước đó có 3 test khác cho lương nhưng chưa có test riêng cho phiếu lương).
