# 01 — Báo cáo Rà soát Menu và Trang Placeholder

Ngày lập: 2026-07-05
Tài liệu này kiểm kê các menu chức năng của hệ thống MiniERP, xác định trạng thái thực tế và chỉ ra các màn hình đang sử dụng trang giữ chỗ (placeholder/coming soon).

> **Cập nhật 2026-07-06:** Đã phát hiện và sửa lỗi kiến trúc — nhiều menu con dùng chung `tabTarget`
> nên cùng mở 1 view và cùng hiển thị active (rõ nhất ở 7 menu Tài sản cố định). Cơ chế mô tả ở mục 1
> bên dưới ("Route: Không", dựa vào `tabTarget`) đã được thay bằng `public/navigationConfig.js`
> (`NAVIGATION_REGISTRY` — mỗi menu id có route/view/mode riêng, có URL thật). Bảng kiểm kê đầy đủ và
> cập nhật (kể cả cột Route) nay ở [NAVIGATION-MATRIX.md](file:///f:/MiniERP/docs/project-audit/NAVIGATION-MATRIX.md)
> — bảng bên dưới giữ nguyên làm hồ sơ lịch sử tại thời điểm 2026-07-05, không sửa lại cho khớp.

---

## 1. Cơ chế hoạt động của Placeholder

Hệ thống sử dụng cơ chế định tuyến động tập trung tại [public/app.js](file:///f:/MiniERP/public/app.js):

- Trạng thái các chức năng được đăng ký tại `FEATURE_REGISTRY`.
- Hàm `navigateTo(tabId, label, voucherType)` kiểm tra nếu tabTarget không có nhánh xử lý giao diện riêng, nó sẽ chuyển sang khối `else` để kết xuất cấu trúc HTML thẻ giữ chỗ có CSS `.coming-soon-card`.
- Các nhãn hiển thị như **"Trong backlog"** (mặc định cho các chức năng `todo`) hoặc **"Đang hoàn thiện"** (cho các chức năng `partial`) được sinh động từ cấu trúc cấu hình này.

---

## 2. Bảng kiểm kê chi tiết Menu & Placeholder

Dưới đây là bảng phân tích toàn bộ 241 mục menu, gom nhóm theo phân hệ và trạng thái. Do phần lớn các mục chưa triển khai đều dùng chung thẻ placeholder tĩnh phía client (không gọi API, không có route riêng), chúng tôi gom gọn các nhóm TODO để tối ưu hóa dữ liệu.

| Mã | Phân hệ | Chức năng | Route | UI | API | Placeholder | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **GL-001** | Tổng quan | Dashboard kế toán | Không | app.js: loadDashboardView() | GET `/api/v1/dashboard/metrics` | Không | **DONE** |
| **GL-002** | Tổng quan | Luồng kế toán thực tế | Không | app.js: loadAccountingFlowView() | Không | Không | **DONE** |
| **GL-003** | Tổng quan | Đối chiếu & Khóa sổ | Không | app.js: loadReconcileCloseView() | Gọi gián tiếp period API | Không | **DONE** |
| **GL-004..12** | Tổng quan | 9 chức năng khác (Chứng từ chờ duyệt, Cảnh báo mất cân đối,...) | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **CS-001** | Quỹ tiền mặt | Phiếu thu (PT1) | Không | app.js: loadVouchersView('PT1') | GET/POST/PUT/DELETE `/api/v1/vouchers/PT1` | Không | **DONE** |
| **CS-002** | Quỹ tiền mặt | Phiếu chi (PC1) | Không | app.js: loadVouchersView('PC1') | GET/POST/PUT/DELETE `/api/v1/vouchers/PC1` | Không | **DONE** |
| **CS-003** | Quỹ tiền mặt | Sổ quỹ tiền mặt | Không | app.js: loadCashLedgerView() | GET `/api/v1/reports/account-ledger` | Không | **DONE** |
| **CS-004..13** | Quỹ tiền mặt | 10 chức năng khác (Thu khác, chi khác, kiểm kê,...) | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **BK-001** | Ngân hàng | Báo Có (BC1) | Không | app.js: loadVouchersView('BC1') | GET/POST/PUT/DELETE `/api/v1/vouchers/BC1` | Không | **DONE** |
| **BK-002** | Ngân hàng | Báo Nợ (BN1) | Không | app.js: loadVouchersView('BN1') | GET/POST/PUT/DELETE `/api/v1/vouchers/BN1` | Không | **DONE** |
| **BK-003** | Ngân hàng | Danh mục tài khoản ngân hàng | Không | app.js: loadBankAccountsView() | GET/POST/PUT/DELETE `/api/v1/bank-accounts` | Không | **DONE** |
| **BK-004** | Ngân hàng | Ủy nhiệm chi | Không | app.js: loadUncView() | GET/POST/PUT/DELETE `/api/v1/unc` | Không | **DONE** |
| **BK-005** | Ngân hàng | Số dư tài khoản ngân hàng | Không | app.js: loadBankAccountsView() | GET `/api/v1/bank-accounts` | Không | **DONE** |
| **BK-006..15** | Ngân hàng | 10 chức năng khác (Giấy nộp tiền, Phí NH, Sao kê,...) | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **AR-001** | Công nợ AR | Danh sách khách hàng | Không | app.js: loadPartnersView() | GET/POST/PUT `/api/v1/partners` | Không | **DONE** |
| **AR-002..17** | Công nợ AR | 16 chức năng khác (Chứng từ AR, tuổi nợ, bù trừ,...) | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **AP-001** | Công nợ AP | Danh sách nhà cung cấp | Không | app.js: loadPartnersView() | GET/POST/PUT `/api/v1/partners` | Không | **DONE** |
| **AP-002..16** | Công nợ AP | 15 chức năng khác (Chứng từ AP, Kế hoạch thanh toán,...) | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **IV-001..16** | Kho & HTK | Toàn bộ 16 chức năng phân hệ Kho | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **CP-001..23** | Chi phí & GV | Toàn bộ 23 chức năng phân hệ Chi phí & giá vốn | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **PR-001** | Tiền lương | Hồ sơ nhân viên | Không | app.js: loadPayrollView() | GET/POST `/api/v1/hr/employees` | Không | **DONE** |
| **PR-002** | Tiền lương | Nhập dữ liệu chấm công | Không | app.js: loadPayrollView() | POST `/api/v1/hr/attendance/import` | Không | **DONE** |
| **PR-003** | Tiền lương | Bảng công tháng | Không | app.js: loadPayrollView() | GET `/api/v1/hr/attendance` | Không | **DONE** |
| **PR-004** | Tiền lương | Tính lương / Kỳ lương | Không | app.js: loadPayrollView() | GET/POST `/api/v1/payroll/runs` | Không | **DONE** |
| **PR-005** | Tiền lương | Bảng thanh toán lương | Không | app.js: loadPayrollView() | GET `/api/v1/payroll/runs/:id` | Không | **DONE** |
| **PR-006** | Tiền lương | Hạch toán tiền lương | Không | app.js: loadPayrollView() | POST `/api/v1/payroll/runs/:id/post` | Không | **DONE** |
| **PR-007..11** | Tiền lương | 5 chức năng khác (Ca làm việc, Thưởng, Phiếu lương,...) | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **IS-001** | BHXH | Tỷ lệ đóng theo phiên bản | Không | app.js: loadInsuranceView() | GET `/api/v1/insurance/rules` | Không | **DONE** |
| **IS-002** | BHXH | Phiên tính bảo hiểm tháng | Không | app.js: loadInsuranceView() | GET/POST `/api/v1/insurance/runs` | Không | **DONE** |
| **IS-003** | BHXH | Đối chiếu với bảng lương | Không | app.js: loadInsuranceView() | GET `/api/v1/insurance/reconcile` | Không | **DONE** |
| **IS-004** | BHXH | Hạch toán bảo hiểm & công đoàn | Không | app.js: loadInsuranceView() | POST `/api/v1/insurance/runs/:id/post` | Không | **DONE** |
| **IS-005..08** | BHXH | 4 chức năng khác (Tăng giảm LĐ, Truy thu,...) | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **TX-001..14** | Thuế | Toàn bộ 14 chức năng phân hệ Thuế | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **FA-001** | Tài sản cố định | Danh mục & hồ sơ tài sản | Không | app.js: loadFaView() | GET/POST `/api/v1/fa/assets` | Không | **DONE** |
| **FA-002** | Tài sản cố định | Nhập số dư đầu kỳ | Không | app.js: loadFaView() | POST `/api/v1/fa/assets/import` | Không | **DONE** |
| **FA-003** | Tài sản cố định | Tính & ghi sổ khấu hao | Không | app.js: loadFaView() | POST `/api/v1/fa/depreciation/compute` | Không | **DONE** |
| **FA-004** | Tài sản cố định | Bảng tính khấu hao | Không | app.js: loadFaView() | GET `/api/v1/fa/depreciation/schedule` | Không | **DONE** |
| **FA-005** | Tài sản cố định | Điều chuyển / Tạm dừng | Không | app.js: loadFaView() | POST `/api/v1/fa/assets/:id/movements` | Không | **DONE** |
| **FA-006** | Tài sản cố định | Thanh lý, nhượng bán | Không | app.js: loadFaView() | POST `/api/v1/fa/assets/:id/movements` | Không | **DONE** |
| **FA-007** | Tài sản cố định | Đối chiếu tài sản với sổ cái | Không | app.js: loadFaView() | GET `/api/v1/fa/reconcile` | Không | **DONE** |
| **FA-008..15** | Tài sản cố định | 8 chức năng khác (Ghi tăng mua sắm, Nâng cấp,...) | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **TL-001** | CCDC | Danh mục & hồ sơ CCDC | Không | app.js: loadCcdcView() | GET/POST `/api/v1/tools/items` | Không | **DONE** |
| **TL-002** | CCDC | Nhập số dư đầu kỳ | Không | app.js: loadCcdcView() | POST `/api/v1/tools/import` | Không | **DONE** |
| **TL-003** | CCDC | Tính & ghi sổ phân bổ | Không | app.js: loadCcdcView() | POST `/api/v1/tools/allocate/compute` | Không | **DONE** |
| **TL-004** | CCDC | Bảng phân bổ CCDC | Không | app.js: loadCcdcView() | GET `/api/v1/tools/allocate/schedule` | Không | **DONE** |
| **TL-005** | CCDC | Điều chuyển / Tạm dừng | Không | app.js: loadCcdcView() | POST `/api/v1/tools/:id/movements` | Không | **DONE** |
| **TL-006** | CCDC | Báo hỏng, mất | Không | app.js: loadCcdcView() | POST `/api/v1/tools/:id/movements` | Không | **DONE** |
| **TL-007** | CCDC | Thanh lý công cụ | Không | app.js: loadCcdcView() | POST `/api/v1/tools/:id/movements` | Không | **DONE** |
| **TL-008** | CCDC | Đối chiếu CCDC với sổ cái | Không | app.js: loadCcdcView() | GET `/api/v1/tools/reconcile` | Không | **DONE** |
| **TL-009..13** | CCDC | 5 chức năng khác (Ghi tăng mua hàng, Xuất dùng,...) | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **GL-005** | Tổng hợp | Phiếu kế toán (PK1) | Không | app.js: loadVouchersView('PK1') | GET/POST/PUT/DELETE `/api/v1/vouchers/PK1` | Không | **DONE** |
| **GL-006** | Tổng hợp | Sổ nhật ký chung | Không | app.js: loadGeneralJournalView() | GET `/api/v1/reports/general-journal` | Không | **DONE** |
| **GL-007** | Tổng hợp | Danh mục tài khoản | Không | app.js: loadAccountsView() | GET `/api/v1/accounts` | Không | **DONE** |
| **GL-008** | Tổng hợp | Đánh giá lại ngoại tệ | Không | app.js: loadFxRateView() | GET `/api/v1/reports/fx-revalue` | Không | **DONE** |
| **GL-009** | Tổng hợp | Kết chuyển cuối kỳ | Không | app.js: loadClosingEntriesView() | GET/POST `/api/v1/closing/*` | Không | **DONE** |
| **GL-010** | Tổng hợp | Bảng cân đối phát sinh | Không | app.js: loadTrialBalanceView() | GET `/api/v1/reports/trial-balance` | Không | **DONE** |
| **GL-011** | Tổng hợp | Nhật ký thay đổi (audit logs) | Không | app.js: loadAuditLogsView() | GET `/api/v1/reports/audit-logs` | Không | **DONE** |
| **GL-012..20** | Tổng hợp | 9 chức năng khác (Số dư đầu kỳ, Bút toán định kỳ,...) | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **BG-001..13** | Ngân sách | Toàn bộ 13 chức năng phân hệ Ngân sách | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **RP-001** | Báo cáo | Bảng cân đối kế toán (B01) | Không | app.js: loadTT200View() | GET `/api/v1/reports/fs` | Không | **DONE** |
| **RP-002** | Báo cáo | Bảng cân đối số phát sinh | Không | app.js: loadTrialBalanceView() | GET `/api/v1/reports/trial-balance` | Không | **DONE** |
| **RP-003** | Báo cáo | Sổ nhật ký chung | Không | app.js: loadGeneralJournalView() | GET `/api/v1/reports/general-journal` | Không | **DONE** |
| **RP-004** | Báo cáo | Sổ chi tiết tài khoản | Không | app.js: loadCashLedgerView() | GET `/api/v1/reports/account-ledger` | Không | **DONE** |
| **RP-005** | Báo cáo | Dashboard quản trị tài chính | Không | app.js: loadDashboardView() | GET `/api/v1/dashboard/metrics` | Không | **DONE** |
| **RP-006..20** | Báo cáo | 15 báo cáo khác (KQKD, Lưu chuyển tiền tệ,...) | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |
| **ST-001** | Thiết lập | Thiết lập doanh nghiệp | Không | app.js: loadCompanySettingsView() | GET/PUT `/api/v1/company/settings` | Không | **DONE** |
| **ST-002** | Thiết lập | Kỳ kế toán | Không | app.js: loadPeriodView() | GET/POST `/api/v1/periods/*` | Không | **DONE** |
| **ST-003** | Thiết lập | Hệ thống tài khoản | Không | app.js: loadAccountsView() | GET `/api/v1/accounts` | Không | **DONE** |
| **ST-004** | Thiết lập | Loại tiền & Tỷ giá | Không | app.js: loadCurrencyView() | GET/POST/PUT `/api/v1/currencies` | Không | **DONE** |
| **ST-005** | Thiết lập | Phân quyền kế toán | Không | app.js: loadUsersView() | GET/POST/PUT `/api/v1/users` | Không | **DONE** |
| **ST-006..19** | Thiết lập | 14 chức năng khác (Năm TC, Tài khoản mặc định,...) | Không | Mặc định (coming-soon-card) | Không | Có (Trong backlog) | **TODO** |

---

## 3. Tóm tắt Số liệu Kiểm kê

- **Tổng số mục menu đã kiểm tra:** 241 mục
- **Số chức năng DONE:** 55 mục (chiếm 22.8%)
- **Số chức năng TODO (Placeholder):** 186 mục (chiếm 77.2%)
- **Số chức năng PARTIAL / BROKEN / UNKNOWN:** 0 mục
