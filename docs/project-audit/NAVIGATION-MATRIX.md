# NAVIGATION-MATRIX — Ma trận điều hướng toàn hệ thống

Ngày lập: 2026-07-06
Phạm vi: rà soát kiến trúc menu/route/view/tab toàn bộ MiniERP (247 menu item, 16 phân hệ) sau khi phát hiện lỗi "nhiều menu con mở cùng 1 màn hình" trong phân hệ Tài sản cố định.

> **Cập nhật NAV-T04 (2026-07-06):** `pending-vouchers`, `unposted-vouchers`, `payroll-adjustment`,
> `payroll-slip` từng bị đánh dấu `done`/`VALID` trong bảng dưới nhưng thực tế 4 view loader tương
> ứng (`loadApprovalPendingView`, `loadUnpostedVouchersView`, `loadPayAdjView`, `loadPaySlipView`)
> khai báo ngoài closure `DOMContentLoaded`, tham chiếu `tabContent`/`apiCall`/`showToast`/`menuNav`
> không tồn tại ở scope đó → `ReferenceError` khi mở. Đã sửa (xem
> `acceptance/NAV-T04-VIEW-SCOPE-FIX.md`). `pending-vouchers`/`unposted-vouchers` giữ nguyên `done`
> (nay thật sự đúng). `payroll-adjustment`/`payroll-slip` hạ xuống `partial` (bảng đã cập nhật) vì
> chưa xác nhận được luồng ghi dữ liệu thật đầu-cuối, không phải vì còn lỗi kỹ thuật.

> **Cập nhật API lịch sử TSCĐ/CCDC (2026-07-06):** đã triển khai
> `docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md` (4 API đọc mới, không migration). Nâng
> `fa-opening`/`fa-transfer`/`tool-opening`/`tool-transfer`/`tool-broken` từ `partial` → `done` (bảng
> đã cập nhật).
>
> **Cập nhật NAV-T06 (2026-07-07):** đã thêm ô nhập giá bán/chi phí thanh lý vào modal Thanh lý TSCĐ —
> `fa-disposal` nâng `partial` → `done` (test `testNavT06FaDisposal.js`, 5/5 PASS). `tool-disposal`
> **vẫn `partial`** nhưng vì lý do khác: xác minh lại schema xác nhận `tool_movements` KHÔNG có cột
> `disposal_proceeds`/`disposal_cost` (khác `fa_movements`) — thiếu ở tầng dữ liệu, không phải chỉ
> thiếu UI như ghi chú cũ. Cần đề xuất migration riêng nếu muốn bổ sung cho CCDC.

> **Cập nhật NAV-T03 (2026-07-06):** `cash-receipt`/`cash-payment`/`bank-credit`/`bank-debit` được
> phân loại lại từ `SHARED_VIEW_DEFERRED` → `VALID`. Khảo sát cho thấy đây **không cùng loại lỗi** với
> payroll/insurance (view dùng chung nhưng KHÔNG phân biệt nội dung) — cash/bank dùng `voucherType`
> làm tham số phân biệt nội dung thật (giống cơ chế `mode` của TSCĐ/CCDC), nên về bản chất đã đúng
> kiến trúc. Tuy nhiên phát hiện **3 lỗi thật cần sửa**, xem
> `acceptance/NAV-T03-VOUCHER-TYPE-MAPPING.md`: (1) `renderViewContent()` gọi hàm `getTypeName()` chưa
> từng tồn tại → mọi lượt click vào 4 menu này đều crash (`ReferenceError`), URL đổi nhưng nội dung/
> heading giữ nguyên màn hình cũ; (2) `voucherType` không có trong `NAVIGATION_REGISTRY` nên F5/Back/
> Forward (tra theo route) rơi vào "defaults" cứng, có thể hiển thị nhầm loại chứng từ; (3) backend
> `requireVoucherPermission()` so khớp phân biệt hoa/thường, khiến type lạ/biến thể chữ thường lọt qua
> kiểm tra quyền hoàn toàn. Cả 3 đã sửa, không migration.

---

## 1. Nguyên nhân gốc (đã xác nhận bằng bằng chứng)

Trong `public/app.js` (trước khi sửa), `MENU_CONFIG` dùng field `tabTarget` làm **cả hai việc cùng lúc**:

1. Khoá "active" của sidebar: `isActive = (item.tabTarget || item.id) === activeTab`.
2. Khoá dispatch nội dung trong `navigateTo(tabId, …)`.

Khi nhiều menu item con khai báo **cùng một `tabTarget`** (ví dụ 7 mục trong "Tài sản cố định" đều có `tabTarget: 'fa'`), hai hệ quả xảy ra đồng thời:

- Cả 7 mục cùng mở **một view duy nhất** (`loadFaView()`, không phân biệt mục nào được bấm).
- Cả 7 mục cùng hiển thị **active** khi tab `'fa'` đang mở (vì `isActive` so khớp trên `tabTarget`, không phải trên từng `id` riêng).

Ngoài ra, hệ thống **không có URL routing thật** — không `pushState`/hash — `activeTab` chỉ là biến JS trong bộ nhớ nên F5/mở lại URL luôn quay về `dashboard`.

Quét toàn bộ `MENU_CONFIG` (không chỉ TSCĐ) cho thấy đây là lỗi kiến trúc dùng chung, ảnh hưởng nhiều phân hệ ở các mức độ khác nhau — xem mục 3.

## 2. Kiến trúc đã sửa (áp dụng toàn hệ thống)

- **`public/navigationConfig.js`** (file mới): nguồn cấu hình duy nhất — `MENU_CONFIG`, `NAVIGATION_REGISTRY` (1 entry/menu id: `route`, `view`, `mode`, `featureKey`), `FEATURE_REGISTRY` (key luôn là menu id). Import bởi cả `app.js` (trình duyệt) lẫn các test Node — không còn khai báo trùng lặp như quy ước test cũ.
- **Routing thật bằng History API**: mỗi menu id có 1 URL duy nhất (`pushState`), khôi phục đúng màn hình khi F5 / mở link sâu / Back-Forward (`popstate`). Không còn "quay về dashboard" khi reload.
- **Active-state đúng theo `item.id`**: `isActive = item.id === activeMenuId` — luôn đúng 1 mục sáng, không còn phụ thuộc `tabTarget` dùng chung.
- **Không fallback âm thầm**: menu id không có entry hợp lệ trong `NAVIGATION_REGISTRY` → báo lỗi console, không render.
- Đã sửa 3 cặp `id` trùng nhau giữa nhóm gốc và nhóm "Báo cáo" (`trial-balance`, `general-journal`, `cash-ledger`) bằng cách đổi tên bản sao thứ hai (`rpt-trial-balance`, `rpt-general-journal`, `rpt-cash-ledger`) — vẫn trỏ cùng nội dung (alias có chủ đích), nhưng route/id nay đã duy nhất.

## 3. Sửa triệt để (7+8 màn hình riêng biệt) — Tài sản cố định & CCDC

Cùng lỗi gốc (`tabTarget` dùng chung `'fa'`/`'ccdc'`, cùng dùng hàm `renderSubledgerView`). Đã tách thành 7 route/mode riêng cho TSCĐ và 8 cho CCDC — xem chi tiết và kết quả kiểm thử tại `docs/project-audit/acceptance/FIXED-ASSETS-NAVIGATION.md`.

Phạm vi mở rộng sang CCDC là quyết định của người phụ trách dự án trong phiên làm việc này (chi phí sửa thêm rất thấp do dùng chung `renderSubledgerView`).

## 4. Các phân hệ còn lỗi tương tự — CHƯA sửa nội dung (đúng theo phạm vi đã thống nhất)

> **Cập nhật NAV-T01/NAV-T02 (2026-07-06):** `payroll-employees`/`payroll-import`/`payroll-timesheet`/
> `payroll-calculate`/`payroll-sheet`/`payroll-post` và `ins-rate`/`ins-run`/`ins-reconcile`/`ins-post`
> đã được tách khỏi danh sách này — xem `PAYROLL_MODE_OVERRIDES`/`INSURANCE_MODE_OVERRIDES` trong
> `navigationConfig.js` và `loadPayrollView(mode)`/`loadInsuranceView(mode)` trong `app.js`. Mỗi id
> nay có route riêng, tiêu đề/mô tả riêng, và mở đúng subtab tương ứng mặc định (dùng lại 3 section
> nội bộ có sẵn — không viết lại logic hiển thị). Xem `acceptance/PAYROLL-INSURANCE-NAVIGATION.md`.

Theo đúng chỉ định gốc ("sửa kiến trúc dùng chung + TSCĐ trước, phần còn lại chỉ audit"), nhóm sau **vẫn còn dùng chung 1 view cho nhiều menu khác chức năng** — route/active-state đã đúng (menu id riêng, active đúng 1 mục), nhưng **nội dung mở ra vẫn là cùng 1 màn hình** cho tới khi có task riêng để tách:

| View dùng chung | Menu id bị gộp | Số lượng |
| --- | --- | --- |
| `partners` | ar-customers, ap-vendors | 2 *(cùng danh sách đối tác, lọc theo loại KH/NCC)* |

`cash` (cash-receipt/cash-payment) và `bank` (bank-credit/bank-debit) đã được rà soát riêng ở NAV-T03
(2026-07-06) và chuyển sang `VALID` — xem ghi chú cập nhật đầu file. Đây không phải "view dùng chung
không phân biệt nội dung" như payroll/insurance, mà là 1 view được tham số hoá đúng theo `voucherType`.

→ Đã ghi ticket backlog cho từng nhóm tại `docs/project-audit/ACTIVE-BACKLOG.md`.

Ngoài ra có 5 cặp **alias có chủ đích** (route khác nhau, cùng trỏ đúng 1 nội dung — không phải lỗi): `dashboard`↔`rpt-dashboard`, `accounts`↔`setup-coa`, `trial-balance`↔`rpt-trial-balance`, `cash-ledger`↔`rpt-cash-ledger`, `general-journal`↔`rpt-general-journal`.

## 5. Bảng kiểm kê đầy đủ (247 menu item)

Cột **Kết quả** chỉ dùng 5 giá trị:

- **VALID** — route/handler/active-state đúng, nội dung đúng chức năng của riêng menu đó.
- **ALIAS_OK** — 2+ menu cố ý trỏ cùng 1 nội dung đúng (không phải lỗi).
- **SHARED_VIEW_DEFERRED** — vẫn còn lỗi "nhiều menu khác chức năng mở cùng 1 view" như lỗi gốc, đã ghi backlog, chưa sửa nội dung trong đợt này (mục 4).
- **TODO** — chưa triển khai, hiển thị "Trong backlog", không cho thao tác.
- **NO_HANDLER** — (không phát sinh sau khi sửa) menu có route nhưng không có nhánh xử lý thật.

Các dải TODO liên tiếp trong cùng 1 phân hệ được gộp 1 dòng cho gọn (theo đúng quy ước đang dùng ở `01-menu-placeholder-audit.md`).

| Module | Menu ID | Label | Parent | Route | Component | Tab/Mode | Handler | Feature status | Kết quả |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Tổng quan kế toán | dashboard | Dashboard kế toán | | /overview/dashboard | dashboard | | Có | done | ALIAS_OK |
| Tổng quan kế toán | accounting-flow | Luồng kế toán thực tế | | /overview/accounting-flow | accounting-flow | | Có | done | VALID |
| Tổng quan kế toán | reconcile-close | Đối chiếu & Khóa sổ | | /overview/reconcile-close | reconcile-close | | Có | done | VALID |
| Tổng quan kế toán | pending-vouchers | UNC chờ duyệt | | /overview/pending-vouchers | pending-vouchers | | Có | done | VALID |
| Tổng quan kế toán | unposted-vouchers | Chứng từ chưa ghi sổ | | /overview/unposted-vouchers | unposted-vouchers | | Có | done | VALID |
| Tổng quan kế toán | balance-alert..quick-access | *(7 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Quỹ tiền mặt | cash-receipt | Phiếu thu | | /cash/cash-receipt | cash | | Có | done | VALID |
| Quỹ tiền mặt | cash-payment | Phiếu chi | | /cash/cash-payment | cash | | Có | done | VALID |
| Quỹ tiền mặt | cash-receipt-other..cash-reconcile | *(8 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Quỹ tiền mặt | cash-ledger | Sổ quỹ tiền mặt | | /cash/cash-ledger | cash-ledger | | Có | done | ALIAS_OK |
| Quỹ tiền mặt | cash-daily-report | Báo cáo thu chi theo ngày | | /cash/cash-daily-report | cash-daily-report | | Không | todo | TODO |
| Quỹ tiền mặt | cash-balance-report | Số dư quỹ theo loại tiền & đơn vị | | /cash/cash-balance-report | cash-balance-report | | Không | todo | TODO |
| Ngân hàng | bank-credit | Báo Có | | /bank/bank-credit | bank | | Có | done | VALID |
| Ngân hàng | bank-debit | Báo Nợ | | /bank/bank-debit | bank | | Có | done | VALID |
| Ngân hàng | bank-accounts | Danh mục TK ngân hàng | | /bank/bank-accounts | bank-accounts | | Có | done | VALID |
| Ngân hàng | bank-transfer-order | Ủy nhiệm chi | | /bank/bank-transfer-order | bank-unc | | Có | done | VALID |
| Ngân hàng | bank-deposit-slip..bank-ledger | *(9 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Ngân hàng | bank-balance-report | Số dư tài khoản ngân hàng | | /bank/bank-balance-report | bank-accounts | | Có | done | VALID |
| Ngân hàng | bank-credit-limit | Theo dõi hạn mức tín dụng | | /bank/bank-credit-limit | bank-credit-limit | | Không | todo | TODO |
| Công nợ phải thu — AR | ar-customers | Danh sách khách hàng | | /ar/ar-customers | partners | | Có | done | SHARED_VIEW_DEFERRED |
| Công nợ phải thu — AR | ar-vouchers..ar-summary | *(16 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Công nợ phải trả — AP | ap-vendors | Danh sách nhà cung cấp | | /ap/ap-vendors | partners | | Có | done | SHARED_VIEW_DEFERRED |
| Công nợ phải trả — AP | ap-vouchers..ap-summary | *(16 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Kế toán kho & HTK | inv-receipt-post..inv-slow-moving | *(16 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Chi phí và giá vốn | cost-vouchers..cogs-report | *(23 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Tiền lương | payroll-employees | Hồ sơ nhân viên | | /payroll/employees | payroll | employees | Có | done | VALID |
| Tiền lương | payroll-import | Nhập dữ liệu chấm công | | /payroll/import | payroll | import | Có | done | VALID |
| Tiền lương | payroll-timesheet | Bảng công tháng | | /payroll/timesheet | payroll | timesheet | Có | done | VALID |
| Tiền lương | payroll-calculate | Tính lương / Kỳ lương | | /payroll/calculate | payroll | calculate | Có | done | VALID |
| Tiền lương | payroll-sheet | Bảng thanh toán lương | | /payroll/sheet | payroll | sheet | Có | done | VALID |
| Tiền lương | payroll-post | Hạch toán tiền lương | | /payroll/post | payroll | post | Có | done | VALID |
| Tiền lương | payroll-shift..payroll-bonus | *(3 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Tiền lương | payroll-adjustment | Điều chỉnh công | | /payroll/payroll-adjustment | payroll-adjustment | | Có | partial | VALID |
| Tiền lương | payroll-slip | Phiếu lương cá nhân | | /payroll/payroll-slip | payroll-slip | | Có | partial | VALID |
| Tiền lương | payroll-report | Báo cáo tổng hợp tiền lương | | /payroll/payroll-report | payroll-report | | Không | todo | TODO |
| BHXH và Công đoàn | ins-rate | Tỷ lệ đóng theo phiên bản | | /insurance/rate | insurance | rate | Có | done | VALID |
| BHXH và Công đoàn | ins-run | Phiên tính bảo hiểm tháng | | /insurance/run | insurance | run | Có | done | VALID |
| BHXH và Công đoàn | ins-reconcile | Đối chiếu với bảng lương | | /insurance/reconcile | insurance | reconcile | Có | done | VALID |
| BHXH và Công đoàn | ins-post | Hạch toán bảo hiểm và công đoàn | | /insurance/post | insurance | post | Có | done | VALID |
| BHXH và Công đoàn | ins-change..ins-tracking | *(4 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Thuế | tax-invoice-in..tax-report | *(14 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Tài sản cố định | fa-list | Danh mục & hồ sơ tài sản | | /fixed-assets/master | fa | master | Có | done | VALID |
| Tài sản cố định | fa-opening | Nhập số dư đầu kỳ | | /fixed-assets/opening-balances | fa | opening-balances | Có | done | VALID |
| Tài sản cố định | fa-depreciation | Tính & ghi sổ khấu hao | | /fixed-assets/depreciation-posting | fa | depreciation-posting | Có | done | VALID |
| Tài sản cố định | fa-schedule | Bảng tính khấu hao | | /fixed-assets/depreciation-schedule | fa | depreciation-schedule | Có | done | VALID |
| Tài sản cố định | fa-transfer | Điều chuyển / Tạm dừng | | /fixed-assets/transfer-suspension | fa | transfer-suspension | Có | done | VALID |
| Tài sản cố định | fa-disposal | Thanh lý, nhượng bán | | /fixed-assets/disposal | fa | disposal | Có | done | VALID |
| Tài sản cố định | fa-reconcile | Đối chiếu tài sản với sổ cái | | /fixed-assets/reconciliation | fa | reconciliation | Có | done | VALID |
| Tài sản cố định | fa-increase..fa-report | *(8 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Công cụ dụng cụ | tool-list | Danh mục & hồ sơ CCDC | | /tools/master | ccdc | master | Có | done | VALID |
| Công cụ dụng cụ | tool-opening | Nhập số dư đầu kỳ | | /tools/opening-balances | ccdc | opening-balances | Có | done | VALID |
| Công cụ dụng cụ | tool-allocate | Tính & ghi sổ phân bổ | | /tools/allocation-posting | ccdc | allocation-posting | Có | done | VALID |
| Công cụ dụng cụ | tool-alloc-table | Bảng phân bổ CCDC | | /tools/allocation-schedule | ccdc | allocation-schedule | Có | done | VALID |
| Công cụ dụng cụ | tool-transfer | Điều chuyển / Tạm dừng | | /tools/transfer-suspension | ccdc | transfer-suspension | Có | done | VALID |
| Công cụ dụng cụ | tool-broken | Báo hỏng, mất | | /tools/broken-lost | ccdc | broken-lost | Có | done | VALID |
| Công cụ dụng cụ | tool-disposal | Thanh lý công cụ | | /tools/disposal | ccdc | disposal | Có | partial | VALID |
| Công cụ dụng cụ | tool-reconcile | Đối chiếu CCDC với sổ cái | | /tools/reconciliation | ccdc | reconciliation | Có | done | VALID |
| Công cụ dụng cụ | tool-increase..tool-count | *(5 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Kế toán tổng hợp | jv | Phiếu kế toán (PK1) | | /general-ledger/jv | jv | | Có | done | VALID |
| Kế toán tổng hợp | general-journal | Sổ nhật ký chung | | /general-ledger/general-journal | general-journal | | Có | done | ALIAS_OK |
| Kế toán tổng hợp | accounts | Danh mục tài khoản | | /general-ledger/accounts | accounts | | Có | done | ALIAS_OK |
| Kế toán tổng hợp | opening-balance | Số dư đầu kỳ | | /general-ledger/opening-balance | opening-balance | | Không | todo | TODO |
| Kế toán tổng hợp | periodic-entry | Bút toán định kỳ | | /general-ledger/periodic-entry | periodic-entry | | Không | todo | TODO |
| Kế toán tổng hợp | fx-revalue | Đánh giá lại ngoại tệ | | /general-ledger/fx-revalue | fx-revalue | | Có | done | VALID |
| Kế toán tổng hợp | closing-entries | Kết chuyển cuối kỳ | | /general-ledger/closing-entries | closing-entries | | Có | done | VALID |
| Kế toán tổng hợp | balance-check | Kiểm tra cân đối tài khoản | | /general-ledger/balance-check | balance-check | | Không | todo | TODO |
| Kế toán tổng hợp | detail-vs-summary | Đối chiếu sổ chi tiết & tổng hợp | | /general-ledger/detail-vs-summary | detail-vs-summary | | Không | todo | TODO |
| Kế toán tổng hợp | unposted-list | Chứng từ chưa ghi sổ | | /general-ledger/unposted-list | unposted-vouchers | | Có | done | VALID |
| Kế toán tổng hợp | batch-post | Ghi sổ hàng loạt | | /general-ledger/batch-post | batch-post | | Có | done | VALID |
| Kế toán tổng hợp | batch-unpost..period-open | *(3 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Kế toán tổng hợp | trial-balance | Bảng cân đối phát sinh | | /general-ledger/trial-balance | trial-balance | | Có | done | ALIAS_OK |
| Kế toán tổng hợp | audit-logs | Nhật ký thay đổi | | /general-ledger/audit-logs | audit-logs | | Có | done | VALID |
| Kế toán tổng hợp | reversal-history | Lịch sử hạch toán đã hủy | | /general-ledger/reversal-history | reversal-history | | Có | done | VALID |
| Ngân sách & Quản trị TC | budget-annual..budget-analysis | *(14 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Báo cáo | tt200 | Bảng cân đối kế toán (B01) | Báo cáo tài chính TT99 | /reports/tt200 | tt200 | | Có | done | VALID |
| Báo cáo | bctc-b02 | Bảng CĐKT (B02-TT200) | Báo cáo tài chính TT99 | /reports/bctc-b02 | bctc-b02 | | Có | done | VALID |
| Báo cáo | bctc-b03 | Kết quả HĐKD (B03-TT200) | Báo cáo tài chính TT99 | /reports/bctc-b03 | bctc-b03 | | Có | done | VALID |
| Báo cáo | rpt-income..rpt-notes | *(3 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Báo cáo | rpt-trial-balance | Bảng cân đối số phát sinh | Báo cáo tài chính TT99 | /reports/rpt-trial-balance | trial-balance | | Có | done | ALIAS_OK |
| Báo cáo | rpt-general-journal | Sổ nhật ký chung | Sổ kế toán | /reports/rpt-general-journal | general-journal | | Có | done | ALIAS_OK |
| Báo cáo | rpt-cash-ledger | Sổ chi tiết tài khoản | Sổ kế toán | /reports/rpt-cash-ledger | cash-ledger | | Có | done | ALIAS_OK |
| Báo cáo | ar-ledger | Sổ công nợ phải thu (131) | Sổ kế toán | /reports/ar-ledger | ar-ledger | | Có | done | VALID |
| Báo cáo | ap-ledger | Sổ công nợ phải trả (331) | Sổ kế toán | /reports/ap-ledger | ap-ledger | | Có | done | VALID |
| Báo cáo | rpt-cash-book..rpt-inv-slow | *(11 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Báo cáo | rpt-dashboard | Dashboard quản trị tài chính | Báo cáo quản trị | /reports/rpt-dashboard | dashboard | | Có | done | ALIAS_OK |
| Thiết lập kế toán | setup-company | Thiết lập doanh nghiệp | | /settings/setup-company | setup-company | | Có | done | VALID |
| Thiết lập kế toán | setup-fiscal-year | Năm tài chính | | /settings/setup-fiscal-year | setup-fiscal-year | | Không | todo | TODO |
| Thiết lập kế toán | setup-period | Kỳ kế toán | | /settings/setup-period | setup-period | | Có | done | VALID |
| Thiết lập kế toán | setup-coa | Hệ thống tài khoản | | /settings/setup-coa | accounts | | Có | done | ALIAS_OK |
| Thiết lập kế toán | setup-default-acc..setup-dept | *(3 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Thiết lập kế toán | setup-currency | Loại tiền & Tỷ giá | | /settings/setup-currency | setup-currency | | Có | done | VALID |
| Thiết lập kế toán | setup-voucher-seq..setup-lock | *(6 chức năng chưa triển khai)* | | | | | Không | todo | TODO |
| Thiết lập kế toán | users | Phân quyền kế toán | | /settings/users | users | | Có | done | VALID |
| Thiết lập kế toán | setup-einvoice..setup-integrations | *(3 chức năng chưa triển khai)* | | | | | Không | todo | TODO |

## 6. Tổng kết số liệu

| Kết quả | Số lượng | Ghi chú |
| --- | --- | --- |
| VALID | 54 | gồm 15 màn hình TSCĐ+CCDC + 4 màn hình cash/bank (NAV-T03) + 6 Tiền lương + 4 BHXH/Công đoàn (NAV-T01/T02, 2026-07-06) |
| ALIAS_OK | 10 | 5 cặp alias có chủ đích, không phải lỗi |
| SHARED_VIEW_DEFERRED | 2 | chỉ còn ar-customers/ap-vendors (dùng chung view `partners`) — chưa sửa nội dung |
| TODO | 181 | chưa triển khai, đã ẩn khỏi luồng thao tác (badge "Trong backlog") |
| NO_HANDLER | 0 | không phát sinh sau khi sửa |
| **Tổng** | **247** | |
| Trùng `id` phát hiện & đã sửa | 3 | trial-balance, general-journal, cash-ledger (đổi tên bản sao ở nhóm Báo cáo) |
| Trùng route phát hiện | 0 | route nay sinh tự động theo `{group}/{id}`, duy nhất theo cấu trúc |

Nguồn dữ liệu: sinh tự động từ `public/navigationConfig.js` bằng test `src/config/testNavigationRegistry.js` (chạy `npm test` để tái kiểm tra bất kỳ lúc nào — không cần cập nhật tay bảng này trừ khi thêm/sửa menu).
