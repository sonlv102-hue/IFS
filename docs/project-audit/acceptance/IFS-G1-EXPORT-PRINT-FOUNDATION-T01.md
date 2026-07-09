# Biên bản nghiệm thu — IFS-G1-EXPORT-PRINT-FOUNDATION-T01

**Ngày:** 2026-07-10
**Bối cảnh:** Ticket tiếp theo theo đúng thứ tự Giai đoạn 1 đã chốt (sau `IFS-G1-AUDIT-LOG-T01`) —
hạ tầng export/in dùng chung. Không thay đổi schema/dữ liệu.

## 1. Hiện trạng trước khi sửa (đã khảo sát, có bằng chứng)

- **Excel export:** chỉ 2 API (`/export/fs`, `/export/tb`), service `reportExportService.js`
  không có helper "gửi workbook" dùng chung — `exportController.js` lặp lại y hệt logic set
  `Content-Type`/`Content-Disposition`/`wb.xlsx.write(res)`/`res.end()` ở cả 2 route.
- **Print:** 3 cơ chế độc lập không dùng chung:
  1. `printController.js:printVoucher()` (PT1/BC1/PC1/BN1/PK1) — có `PRINT_CSS` chung nhưng tự
     dựng khung HTML (`<!DOCTYPE>`/toolbar/script autoprint) trực tiếp trong hàm.
  2. `uncController.js:printUnc()` — **copy nguyên khung HTML** từ `printVoucher()` (chỉ đổi
     nội dung), không gọi lại hàm chung.
  3. **Phiếu lương** — không có route backend nào; toàn bộ HTML in dựng ở frontend
     (`app.js:10564-10578` cũ), CSS/style khác hẳn `PRINT_CSS`.

## 2. Phương án đã duyệt (không có phương án khác được đề xuất/loại bỏ)

1. Excel: thêm `sendExcelWorkbook(res, workbook, fileName)` (`reportExportService.js`), refactor
   2 route export gọi lại.
2. Print: thêm `renderPrintShell({title, bodyContent, extraCss, toolbarLabel, hint, autoPrint})`
   (`printController.js`), refactor `printVoucher()` và `printUnc()` gọi lại — bỏ code khung HTML
   trùng lặp ở `printUnc()`.
3. Phiếu lương: thêm `printPayslip()` (`printController.js`) dùng `PayrollService.getSlipDetail()`
   có sẵn (không đổi service), route mới `GET /api/v1/print/payslip/:runId/:empId`
   (`payroll.view`, đúng quyền JSON endpoint hiện có); frontend đổi nút "In phiếu" sang gọi
   `window.MiniERPPrint('payslip', \`${runId}/${empId}\`)` giống các chứng từ khác, bỏ code
   `window.open`/`document.write` tự viết riêng.

## 3. Bảng đọc/ghi

| Loại | Đối tượng |
| --- | --- |
| Đọc | `dmtk`/`ct00` (qua service tính báo cáo có sẵn), `pr_run_lines`/`hr_employees`/`pr_runs` (qua `PayrollService.getSlipDetail()` có sẵn), `dm_dvcs`/company info (có sẵn) |
| Ghi | Không ghi bảng nào — chỉ trả HTML/Excel response |
| Schema | Không đổi |

## 4. File đã sửa

- `src/services/reportExportService.js` — thêm `sendExcelWorkbook()`.
- `src/controllers/exportController.js` — 2 route export dùng `sendExcelWorkbook()`.
- `src/controllers/printController.js` — thêm `renderPrintShell()`, `printPayslip()`; refactor
  `printVoucher()` dùng `renderPrintShell()`.
- `src/controllers/uncController.js` — `printUnc()` dùng `renderPrintShell()`, bỏ khung HTML copy.
- `server.js` — thêm route `GET /api/v1/print/payslip/:runId/:empId` (`payroll.view`).
- `public/app.js` — nút in phiếu lương đổi sang `window.MiniERPPrint('payslip', ...)`.
- `src/config/testExportPrintFoundation.js` (mới).
- `package.json` (thêm test vào `npm test`).

## 5. Test

`testExportPrintFoundation.js` (mới, 18/18 PASS) — gọi thẳng API, không mock:
1. Export B01/TB vẫn trả 200, đúng `Content-Type`/`Content-Disposition` sau refactor.
2. In PK1 vẫn trả 200, đúng nội dung (tiêu đề, toolbar, `stt_rec`) sau khi dùng `renderPrintShell()`.
3. In UNC vẫn trả 200, đúng nội dung + CSS riêng (`extraCss`) sau khi bỏ code trùng lặp.
4. Route mới in phiếu lương: 200 + nội dung đúng cho cặp `run_id`/`emp_id` thật, 404 khi không
   tồn tại, 403 khi thiếu `payroll.view` (treasurer), 401 khi không token.

`npm test` — 44 bộ. Chỉ 1 FAIL đã biết trước, không liên quan (`testLimitTruncationAudit.js`,
xem `ACC-PAGINATION-TIEBREAK-T01`). Toàn bộ test khác — bao gồm mọi test hiện có đụng đến
print/export (`testAuthT01PermissionFailClosed.js`, `testPayrollSlip.js`) — PASS 100%, xác nhận
refactor không gây hồi quy.

## 6. Kết luận

Đạt mục tiêu ticket: 1 helper Excel dùng chung, 1 khung HTML in dùng chung (3 nơi print đều gọi
lại thay vì tự viết), phiếu lương có route in backend nhất quán với các chứng từ khác. Không mở
rộng export Excel cho module mới (ngoài phạm vi ticket này, để dành cho từng module sau tái sử
dụng `sendExcelWorkbook()`).
