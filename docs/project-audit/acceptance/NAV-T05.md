# Biên bản nghiệm thu — NAV-T05: Race condition ghi đè tabContent khi chuyển tab nhanh

**Ngày:** 2026-07-08

## Hiện trạng trước khi sửa (theo mô tả gốc trong ACTIVE-BACKLOG.md)

`loadDashboardView()` (và các view loader bất đồng bộ khác) không kiểm tra "view này còn
đang active không" trước khi ghi `tabContent.innerHTML` sau khi fetch resolve. Nếu người
dùng chuyển sang menu khác trong lúc fetch dashboard (chậm — truy vấn tổng hợp SQL) còn
đang chạy, nội dung dashboard cũ ghi đè lên view mới khi fetch xong.

Bằng chứng gốc (Playwright, NAV-T04): click `unposted-vouchers` ngay sau đăng nhập (trước
khi `.metrics-grid` render) → nội dung hiển thị là dashboard, không phải bảng chứng từ.

**Phát hiện lại độc lập (2026-07-08):** trong lúc kiểm chứng UI thật cho G1-06-T01, mở form
tạo Hóa đơn bán hàng ngay sau đăng nhập rồi lưu — modal đóng, danh sách bị dashboard đè mất,
gây crash `TypeError: Cannot set properties of null (setting 'innerHTML') at renderTable`
(vì `#svinv-table-wrap` đã biến mất khỏi DOM). Xác nhận qua log tuần tự
(`__mon` — theo dõi `tabContent` mỗi 50ms): nội dung `tabContent` đổi từ hóa đơn bán hàng
sang `<div class="metrics-grid">` dù URL/sidebar active menu KHÔNG đổi — đúng cơ chế đã mô
tả trong NAV-T05, không phải lỗi riêng của G1-06-T01.

## Phương án đã chọn (đúng như đề xuất gốc trong ticket)

Cơ chế "generation counter" dùng chung, áp dụng nhất quán:

- `activeViewGen` (biến module-level) tăng mỗi lần `renderViewContent()` được gọi (mỗi lần
  chuyển màn hình, kể cả chuyển sang chính view đang xem).
- Mọi loader bất đồng bộ ghi `const myGen = activeViewGen;` ngay khi bắt đầu, và kiểm tra
  `if (myGen !== activeViewGen) return;` **trước mỗi lần ghi `tabContent.innerHTML`** xảy ra
  sau một `await`. Nếu người dùng đã chuyển màn hình trong lúc chờ, kết quả trả về muộn bị
  bỏ qua thay vì ghi đè.
- Cùng nguyên tắc `requestGen` đã dùng trong `createAsyncSearchSelect()` (G1-06-T01).

## Phạm vi đã rà soát (toàn bộ, không phải chỉ dashboard)

Rà soát toàn bộ 37 hàm `load*View()` bất đồng bộ + dispatcher `renderViewContent()` trong
`public/app.js`. Phân loại theo cơ chế ghi:

**Nhóm A — có nguy cơ thật (ghi `tabContent.innerHTML` sau `await`), đã thêm guard:**
`loadDashboardView`, `loadAccountsView`, `loadPartnersView`, `loadVouchersView`,
`loadTrialBalanceView`, `loadCashLedgerView`, `loadGeneralJournalView`, `loadTT200View`,
`renderSubledgerView` (dùng chung bởi `loadFaView`/`loadCcdcView`/`loadPayrollView`/
`loadInsuranceView` — sửa 1 chỗ, có hiệu lực cho cả 4), `loadUsersView`,
`loadAuditLogsView`, `loadBankAccountsView`, `loadBankStmtView`, `loadBankReconView`,
`loadUncView`, `loadCompanySettingsView`, `loadClosingEntriesView`, và
`renderViewContent()`'s `VIEW_LOADERS` error handler (dùng chung bởi 4 view đăng ký qua
registry: `payroll-adjustment`, `payroll-slip`, `pending-vouchers`, `unposted-vouchers`).
**19 điểm sửa** (một số hàm có nhiều điểm ghi — cả nhánh thành công lẫn nhánh lỗi).

**Nhóm B — an toàn theo thiết kế, không cần sửa:** các hàm ghi `tabContent.innerHTML`
**đồng bộ** (không có `await` trước đó) rồi chỉ tiếp tục ghi vào **phần tử con đã scope**
(`document.getElementById('xxx-result')`/`'xxx-table-wrap')` lấy tại thời điểm gọi — nếu
người dùng đã chuyển view, phần tử con đó bị tách khỏi DOM cùng với `tabContent` cũ, nên ghi
vào nó không còn ảnh hưởng gì tới view mới (không phải "an toàn vì may mắn", mà an toàn vì
kiến trúc: viết vào tham chiếu DOM đã detach là no-op về mặt hiển thị). Gồm:
`loadBatchPostView`, `loadReversalHistoryView`, `loadPeriodView`, `loadCurrencyView`,
`loadFxRateView`, `loadExceptionCenterView`, `loadPayrollMonthlyReportView`,
`loadReportDisclosuresView`, `loadSalesInvoiceView`, `loadBctcB02View`, `loadBctcB03View`,
`loadArApLedgerView` (+ 2 hàm bọc `loadArLedgerView`/`loadApLedgerView`),
`loadApprovalPendingView`, `loadUnpostedVouchersView`, `loadPayAdjView`, `loadPaySlipView`,
`loadAccountingFlowView`, `loadReconcileCloseView` (2 hàm cuối không phải `async`, không có
await nào). **`loadApprovalPendingView`/`loadUnpostedVouchersView` chính là 2 view "nạn
nhân" trong kịch bản tái hiện gốc của ticket — bản thân chúng không có lỗi, lỗi nằm hoàn
toàn ở phía `loadDashboardView` (nguồn ghi đè), đã sửa ở Nhóm A.**

## Test

**`_tmp_verify_navt05.spec.cjs`** (Playwright, chạy thủ công — xem ghi chú cuối):
tái hiện đúng kịch bản gốc — đăng nhập xong bấm ngay `unposted-vouchers` (không đợi
dashboard tải), chờ 2.5s (dài hơn thời gian dashboard fetch từng quan sát ~1-1.5s):

```
OK  : KHÔNG hiện lại nội dung dashboard (.metrics-grid) sau khi dashboard fetch chậm resolve trễ
OK  : Vẫn hiển thị đúng màn hình unposted-vouchers (#uv-search còn tồn tại)
OK  : Sidebar active menu vẫn là unposted-vouchers
KẾT QUẢ: 3 PASS / 0 FAIL
```

Trước khi sửa, bước 1 FAIL (tabContent bị thay bằng `.metrics-grid`) — xác nhận qua log
`__mon` thu được lúc điều tra G1-06-T01 (xem chi tiết trong "Phát hiện lại độc lập" ở trên).

`npm test` toàn bộ 34 bộ — không hồi quy (chạy lại sau khi sửa toàn bộ 19 điểm, PASS 100%).

**Ghi chú công cụ:** test Playwright này KHÔNG nằm trong chuỗi `npm test` (dự án hiện chỉ
dùng test tầng API bằng `fetch`, không có Playwright trong `package.json`). Đây là kiểm
chứng thủ công một lần để xác nhận hành vi UI thật — script tạm đã xóa sau khi ghi nhận kết
quả vào biên bản này. Nếu muốn kiểm chứng lại, cài `playwright` + chromium rồi viết lại kịch
bản tương tự (đăng nhập → điều hướng nhanh giữa 2 view → xác nhận `tabContent` không bị view
cũ ghi đè).

## Giới hạn

- Guard chỉ chặn ĐÚNG race condition mô tả trong ticket (view A rời đi trong lúc đang tải,
  fetch của A resolve muộn ghi đè view B). KHÔNG xử lý race condition khác trong cùng 1 view
  (vd người dùng bấm nút "Tra cứu" 2 lần liên tiếp trước khi lần đầu trả lời xong) — đó là
  vấn đề khác, chưa có bằng chứng gây lỗi thật, không thuộc phạm vi NAV-T05.
- `activeViewGen` là biến trong closure của `DOMContentLoaded`, reset về 0 mỗi lần tải lại
  trang — đúng ý đồ (không cần bền vững qua lượt tải trang).
