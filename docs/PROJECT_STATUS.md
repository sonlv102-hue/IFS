# MiniERP — Trạng thái Dự án

> **Cập nhật:** 2026-07-05 (Rà soát toàn hệ thống — xem `docs/project-audit/`; BANK-MASTER + BANK-UNC mới) | **Môi trường dev:** `MinERP_DEV` | **Server:** Node.js + Express + SQL Server
>
> **2026-07-09 — IFS-TT99-AUDIT-T01:** đánh giá lại toàn bộ hệ thống theo Thông tư 99/2025/TT-BTC (chỉ
> đạo người phụ trách). Kết quả thật: 250 menu, chỉ **30.4% dùng được** (72 `done` + 4 `partial` + 174
> `todo`) — các bảng "Đã hoàn thành" bên dưới liệt kê đúng phần ĐÃ CÓ nhưng **không phản ánh tỷ lệ hoàn
> thành toàn hệ thống**. Đã sửa nguyên nhân gốc menu hiện "Sắp có" (`SHOW_DEVELOPMENT_FEATURES=false`).
> Phát hiện P0 mới: khóa kỳ kế toán chưa được kiểm tra ở đường ghi sổ PK1/PT1/PC1/BC1/BN1. Chi tiết đầy
> đủ (rubric 10 tiêu chí, bảng 16 phân hệ, kế hoạch Giai đoạn 1-6):
> [ifs-tt99-status-audit.md](file:///f:/MiniERP/docs/project-audit/ifs-tt99-status-audit.md).
>
> **2026-07-09 — Giai đoạn 1 (lõi kế toán dùng chung), tiến độ:** đã DONE cả 4 ticket theo đúng thứ tự
> chốt — `IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01`, `IFS-G1-VOUCHER-LIFECYCLE-T01` (vòng đời 5 trạng
> thái), `IFS-G1-ACTION-PERMISSION-T01` (phân quyền chi tiết theo hành động, migration 028),
> `IFS-G1-AUDIT-LOG-T01` (audit log tập trung — đã có sẵn từ trước qua `logAudit()`, bổ sung
> `user_agent`/`note` migration 029, sửa 3 lỗ hổng old_values). Tiếp theo: `IFS-G1-EXPORT-PRINT-FOUNDATION-T01`.
>
> **2026-07-09 — IFS-TT99-REBUILD-ROADMAP-T01 + IFS-TT99-ACCOUNT-FOUNDATION-T01:** khảo sát toàn
> diện `TT99.xlsx` so với `dmtk`/kiến trúc hiện tại (91.3% khớp) — kết luận **Phương án A** (giữ
> nền, không rebuild). Migration 030 (đã chạy trên `MinERP_DEV`, có backup trước): thêm 3 cột
> `dmtk` (`is_posting_account`/`normal_balance`/`tt99_source`), seed 16 tài khoản TT99 còn thiếu
> đọc trực tiếp từ Excel (không hardcode), hợp nhất 5 service trùng lặp logic kiểm tra TK cha về
> 1 helper dùng chung `checkPostingAccount()` (`postingEngine.js`). `npm test` 43 bộ — chỉ 1 FAIL
> đã biết trước không liên quan (`ACC-PAGINATION-TIEBREAK-T01`). Chi tiết:
> [acceptance/IFS-TT99-ACCOUNT-FOUNDATION-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/IFS-TT99-ACCOUNT-FOUNDATION-T01.md).
>
> **2026-07-10 — IFS-G1-EXPORT-PRINT-FOUNDATION-T01:** Giai đoạn 1 lõi kế toán DONE 5/5 ticket.
> Thêm `sendExcelWorkbook()` (Excel export dùng chung) và `renderPrintShell()` (khung HTML in dùng
> chung) — `printUnc()` bỏ code khung HTML copy từ `printVoucher()`; phiếu lương có route in
> backend mới (`GET /api/v1/print/payslip/:runId/:empId`), frontend đổi sang
> `MiniERPPrint('payslip', ...)` giống các chứng từ khác. Không đổi schema. `npm test` 44 bộ —
> chỉ 1 FAIL đã biết trước không liên quan. Chi tiết:
> [acceptance/IFS-G1-EXPORT-PRINT-FOUNDATION-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/IFS-G1-EXPORT-PRINT-FOUNDATION-T01.md).
>
> **2026-07-10 — ACC-PAGINATION-TIEBREAK-T01:** sửa nốt P2 cuối cùng còn mở — `getVouchers()`
> thêm `stt_rec` làm tie-breaker cuối trong `ORDER BY` (khóa duy nhất tuyệt đối, chống
> non-determinism khi phân trang). Phát hiện thêm: chính `testLimitTruncationAudit.js` có giả
> định lỗi thời (`limit=200` cứng cho "1 lần tải lớn", trong khi dữ liệu test tích lũy đã vượt
> 200) — đã sửa test dùng limit tính động theo tổng số thật. **`npm test` 44 bộ PASS 100%,
> EXIT_CODE=0 — lần đầu tiên chạy toàn bộ không còn FAIL nào.** Chi tiết:
> [acceptance/ACC-PAGINATION-TIEBREAK-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/ACC-PAGINATION-TIEBREAK-T01.md).
>
> **2026-07-10 — Công nợ AR/AP Phase 1 (Tuổi nợ + Dự phòng phải thu khó đòi):** "đối chiếu công
> nợ" hóa ra đã DONE từ trước (`ar-ap-ledger`) — chỉ còn thiếu Tuổi nợ (FIFO trên `ct00`, không
> cần schema) và Dự phòng (TT48/2019, chỉ TK 131, migration 031 chỉ seed dữ liệu). Phát hiện phụ
> nghiêm trọng: `ct00` là bảng HEAP thiếu tie-breaker duy nhất (cùng họ lỗi
> `ACC-PAGINATION-TIEBREAK-T01` nhưng ở `ct00`) — đã sửa cả `arApAgingService.js` (mới) và
> `getArApLedger()` (lỗi có sẵn từ trước). `npm test` 45 bộ PASS 100%. Không thêm UI/menu (chỉ
> API). Chi tiết:
> [acceptance/AR-AP-AGING-PROVISION-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/AR-AP-AGING-PROVISION-T01.md).
>
> **2026-07-10 — AUTH-T03 (Phương án 1):** `authenticateToken` giờ tra `users.status` ở MỌI
> request có xác thực — khóa tài khoản có hiệu lực ngay request kế tiếp, không cần chờ token hết
> hạn (8h) hay đăng nhập lại. `npm test` 46 bộ PASS 100%, xác nhận không hồi quy ở bất kỳ route
> nào. AUTH-T02 vẫn chờ quyết định riêng. Chi tiết:
> [acceptance/AUTH-T03-REVOKE-ON-LOCK.md](file:///f:/MiniERP/docs/project-audit/acceptance/AUTH-T03-REVOKE-ON-LOCK.md).

---

## 🟢 Đã hoàn thành

### Nền tảng hệ thống

| Thành phần | File | Trạng thái |
| --- | --- | --- |
| Auth + JWT | `src/controllers/authController.js` | ✅ |
| RBAC (roles, permissions, user_roles) | `setupDb.js` + migrations | ✅ |
| **Admin full quyền** — bypass tất cả permission check | `src/middlewares/authMiddleware.js` | ✅ |
| **API refresh permissions** `GET /api/v1/auth/me` | `src/controllers/authController.js` | ✅ |
| SPA Frontend (sidebar 16 nhóm menu, dark theme) | `public/app.js` | ✅ |
| **UI chuẩn hóa dark theme toàn hệ thống** | `public/style.css` (2,695 dòng) | ✅ |
| Express server + 83 routes | `server.js` | ✅ |
| Auth Middleware (admin bypass) | `src/middlewares/authMiddleware.js` | ✅ |
| DB connection pool | `src/config/db.js` | ✅ |
| Audit logger | `src/utils/logger.js` | ✅ |

### Module chứng từ kế toán

| Module | Loại chứng từ | File | Trạng thái |
| --- | --- | --- | --- |
| Phiếu kế toán | PK1 (`ph11`/`ct11`) | `voucherController.js`, `voucherService.js` | ✅ |
| Thu tiền mặt | PT1 (`ph41`/`ct41`) | `voucherController.js`, `voucherService.js` | ✅ |
| Chi tiền mặt | PC1 (`ph46`/`ct46`) | `voucherController.js`, `voucherService.js` | ✅ |
| Thu ngân hàng | BC1 (`ph51`/`ct51`) | `voucherController.js`, `voucherService.js` | ✅ |
| Chi ngân hàng | BN1 (`ph56`/`ct56`) | `voucherController.js`, `voucherService.js` | ✅ |

> Tất cả chứng từ: tạo/sửa/xóa bản nháp → ghi sổ `ct00` → hủy ghi sổ → audit log.

### Module báo cáo

| Báo cáo | API | Trạng thái |
| --- | --- | --- |
| Bảng cân đối phát sinh | `GET /api/v1/reports/trial-balance` | ✅ |
| Sổ chi tiết tài khoản | `GET /api/v1/reports/account-ledger` | ✅ |
| Sổ nhật ký chung | `GET /api/v1/reports/general-journal` | ✅ |
| BCTC TT200 — B01 Bảng CĐKT | `GET /api/v1/reports/tt200/balance-sheet` | ✅ |
| BCTC TT200 — B02 KQKD | `GET /api/v1/reports/tt200/income-statement` | ✅ |
| BCTC TT99 — B01/B02/B03 (đa khung) | `GET /api/v1/reports/fs` | ✅ |
| **BCTC TT99 giữa niên độ** (B01a/b, B02a/b, B03a/b) | `GET /api/v1/reports/fs?period_type=interim` | ✅ |
| **Đánh giá lại ngoại tệ** (FX Revalue preview) | `GET /api/v1/reports/fx-revalue` | ✅ |
| Audit logs hệ thống | `GET /api/v1/reports/audit-logs` | ✅ |

> Engine TT99: đọc chỉ tiêu/công thức từ `report_frameworks`/`report_lines`/`report_cashflow_rules`.  
> Kiểm chứng: B01 cân 0 đồng, B03 khớp số dư tiền 99.9%.  
> FX Revalue: tính chênh lệch tỷ giá cuối kỳ, đề xuất định khoản (Lãi → 515, Lỗ → 635).

### Quản trị người dùng

| Tính năng | API | Trạng thái |
| --- | --- | --- |
| Danh sách người dùng | `GET /api/v1/users` | ✅ |
| Danh sách vai trò + quyền | `GET /api/v1/roles` | ✅ |
| Danh sách tất cả quyền | `GET /api/v1/permissions` | ✅ |
| Tạo người dùng mới | `POST /api/v1/users` | ✅ |
| Khóa / mở tài khoản | `PUT /api/v1/users/:id/status` | ✅ |
| Gán vai trò | `PUT /api/v1/users/:id/roles` | ✅ |
| Đặt lại mật khẩu | `POST /api/v1/users/:id/reset-password` | ✅ |
| Cập nhật quyền cho role | `PUT /api/v1/roles/:id/permissions` | ✅ |

### Tài sản cố định & Công cụ dụng cụ (ch.18–19 IFRS)

| Module | API prefix | Service | Trạng thái |
| --- | --- | --- | --- |
| TSCĐ — danh mục, nhập đầu kỳ, khấu hao đường thẳng/ngày | `GET/POST /api/v1/fa/*` | `fixedAssetService.js` | ✅ |
| TSCĐ — điều chuyển, tạm dừng, thanh lý, đối chiếu TK214 | `POST /api/v1/fa/assets/:id/movements` | `fixedAssetService.js` | ✅ |
| CCDC — danh mục, nhập đầu kỳ, phân bổ 1 lần/nhiều kỳ | `GET/POST /api/v1/tools/*` | `toolService.js` | ✅ |
| CCDC — báo mất, thanh lý, đối chiếu TK242 | `POST /api/v1/tools/:id/movements` | `toolService.js` | ✅ |

> Chứng từ sổ cái: `KH1` (khấu hao), `PB1` (phân bổ CCDC), `TL1` (ghi giảm/thanh lý) — đều sinh qua Posting Engine, hoàn tác được.

### Tiền lương & BHXH (ch.20–21 IFRS)

| Module | API prefix | Service | Trạng thái |
| --- | --- | --- | --- |
| HR — hồ sơ nhân viên, nhập chấm công | `GET/POST /api/v1/hr/*` | `payrollService.js` | ✅ |
| Tiền lương — bảng lương, duyệt, ghi sổ TK334 | `GET/POST /api/v1/payroll/*` | `payrollService.js` | ✅ |
| Thanh toán lương — Nợ 334/Có 111-112, TK do kế toán chọn | `POST /api/v1/payroll/runs/:id/pay`, `.../unpay` | `payrollService.js` | ✅ |
| Báo cáo tổng hợp lương/BHXH theo tháng (theo bộ phận) | `GET /api/v1/payroll/monthly-report` | `payrollReportService.js` | ✅ |
| BHXH & Công đoàn — mức đóng, tính BH, đối chiếu | `GET/POST /api/v1/insurance/*` | `insuranceService.js` | ✅ |

> Chứng từ sổ cái: `LG1` (lương + thanh toán lương), `BH1` (bảo hiểm). Migration 018 (PAY-PAYMENT-T01). Test: `testPayrollPayment.js` 19/19, `testPayrollMonthlyReport.js` 14/14.

### Searchable dropdown dùng chung (G1-06-T01)

| Tính năng | Nơi áp dụng | Trạng thái |
| --- | --- | --- |
| Component `createAsyncSearchSelect()` — tìm kiếm phía server, debounce, bàn phím | `public/app.js` | ✅ |
| Khách hàng/Nhà cung cấp, TK kế toán | Form Hóa đơn bán hàng | ✅ |
| Nhân viên (chỉ đang làm việc) | Form Điều chỉnh công | ✅ |
| Đối tác — sửa lỗi bỏ sót 73% KH (preload cũ giới hạn 500/1869 dòng) | Form UNC | ✅ |
| Đối tác — sửa lỗi bỏ sót **89%** KH (preload cũ giới hạn 200/1869 dòng) | Form chứng từ PK1/PT1/PC1/BC1/BN1 (header + dòng chi tiết động) | ✅ (G1-06-T02) |

> Test: `testG106SearchableDropdown.js` 14/14 PASS, `testG106T02.js` 9/9 PASS. TK kế toán trong form chứng từ và 2 trường TK trong UNC giữ nguyên `enhanceSelectSearch()` — xác nhận không có lỗi giới hạn dòng. Đã kiểm chứng UI qua trình duyệt thật 2026-07-08 (Playwright, thủ công) — 5 form, 30/30 assertion PASS. Xem `docs/project-audit/acceptance/G1-06-T01.md` và `G1-06-T02.md`.

### AUDIT-LIMIT-T01 — Rà soát chủ động lỗi "limit cứng che dữ liệu" (2026-07-08, DONE)

Sau khi cùng lớp lỗi (preload limit cứng, lọc/đếm ở client) xuất hiện 2 lần liên tiếp
(G1-06-T01, G1-06-T02), rà soát chủ động toàn bộ `public/app.js` — tìm thêm 2 lỗi thật:
"Số dòng bút toán" ở Đối Chiếu & Khóa Sổ hiển thị sai (100 thay vì 2944 dòng thật, do lấy
`.length` của mảng bị giới hạn thay vì `meta.total`); Ghi sổ hàng loạt bỏ sót vĩnh viễn các
chứng từ nháp có ngày cũ (bằng chứng cụ thể: 2 chứng từ PK1 thật từ 2023/2024 từng ở vị trí
thứ 17124 và 35038 trong 41021 dòng). Cả 2 đã sửa (dùng `meta.total` có sẵn; thêm tham số
`excludeStatus` lọc server-side trước OFFSET/LIMIT). Đã kiểm tra và loại trừ 4 chỗ preload
khác — xác nhận không phải lỗi. Test: `testLimitTruncationAudit.js` 8/8 PASS + kiểm chứng UI
thật 3/3 PASS. `npm test` 32 bộ không hồi quy (đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09, gốc
ghi nhầm 36). Xem `docs/project-audit/acceptance/AUDIT-LIMIT-T01.md`.

> **Cập nhật 2026-07-08 — đóng ticket theo 3 tiêu chí cụ thể**: rà soát lại phát hiện bộ test ban đầu
> chưa bao phủ đủ (1) `excludeStatus` không gây regression cho lời gọi cũ, (2) `total` phản ánh đúng sau
> lọc (không đổi theo `limit`), (3) Ghi sổ hàng loạt xử lý được chứng từ ở **mọi trang** — mục (3) phát
> hiện thêm 1 lỗi thiết kế còn sót (`loadDraftList()` chỉ tải 1 trang cố định) và đã sửa thành vòng lặp
> tải hết mọi trang. Test tăng lên **16/16 PASS**, kiểm chứng UI thêm 6/6 PASS (chọn "Tất cả" đúng
> 180/180 dòng kể cả dòng đến từ trang sau). `npm test` 32 bộ — PASS 100%, không hồi quy. [Đính chính
> DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "36 bộ", số thật = 32.]

### Quyết định nghiệp vụ 2026-07-08 — 5 chức năng Mua/Bán hàng

Người phụ trách nghiệp vụ đã trả lời đầy đủ
[SALES-PURCHASE-CLARIFICATION.md](file:///f:/MiniERP/docs/project-audit/acceptance/SALES-PURCHASE-CLARIFICATION.md)
— xem toàn văn quyết định tại
[2026-07-08_sales-purchase-scope-decision.md](file:///f:/MiniERP/docs/decisions/2026-07-08_sales-purchase-scope-decision.md).
Không còn mục nào `NEEDS_CLARIFICATION`: Đề nghị mua hàng → `DEFERRED_BY_BUSINESS_DECISION`; 4 mục còn
lại → `READY_FOR_IMPLEMENTATION` theo thứ tự PUR-INV-MIN-T01 → PUR-ALLOC-T01 → SALE-DISC-T01 →
SALE-QUOTE-T01 (chi tiết từng ticket: `docs/project-audit/ACTIVE-BACKLOG.md`).

### PUR-INV-MIN-T01 — Hóa đơn mua hàng tối thiểu (2026-07-08, DONE)

Header + dòng `STOCK`/`EXPENSE_SERVICE`, sinh phiếu nhập tối thiểu + cộng tồn kho cơ bản (chỉ số lượng,
không FIFO/AVCO) cho dòng `STOCK`, ghi sổ qua Posting Engine (mã ct `HDM1`). `REVERSED` là trạng thái
terminal (khác `sales_invoices`) — sửa sau ghi sổ phải lập chứng từ mới. Migration 019 (5 bảng mới).

**Phát sinh ngoài phạm vi**: test phát hiện `ct00`/`acc_events`.`ma_ct` CHAR(3)/VARCHAR(3) cứng toàn hệ
thống — `HDM1` (4 ký tự) không ghi được. Đã trình hiện trạng + 2 phương án, người phụ trách dự án chọn
mở rộng cột (migration 020: `ma_ct`→VARCHAR(10), `stt_rec`→VARCHAR(20) trên `ct00`/`ct00history`/
`acc_events`, sau khi audit xác nhận không có FK/CHECK/computed-column phụ thuộc) — giải quyết luôn cho
`GGHB1`/`PBCTMH1` ở 2 ticket sau. Kèm sửa 1 bug tiềm ẩn trong `postingEngine.js:nextSttRec()` (cắt chuỗi
hardcode giả định `ma_ct` luôn 3 ký tự).

Test: `testPurchaseInvoice.js` 31/31 PASS (đủ 17 nguyên tắc bắt buộc của quyết định mục 7). `npm test` 33
bộ — không hồi quy (đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09, gốc ghi nhầm 38; bao gồm các module dùng chung `postingEngine.js`/`exceptionCenterService.js`: TSCĐ,
CCDC, Lương, BHXH, UNC, Sales Invoice). Kiểm chứng UI thật (Playwright) PASS. Xem
`docs/project-audit/acceptance/PUR-INV-MIN-T01.md`.

### PUR-ALLOC-T01 — Phân bổ chi phí mua hàng (2026-07-08, DONE)

Phân bổ chi phí mua hàng (vận chuyển, bốc xếp, kiểm định...) vào giá trị tồn kho (152/153/156-nhóm)
và/hoặc giá vốn (632) theo tỷ lệ còn tồn/đã bán của từng lô hàng — **đủ cả 3 trường hợp bắt buộc**
(còn nguyên, bán một phần, bán hết), không giới hạn ở "còn nguyên" như đề xuất ban đầu. Mã ct `PBCTMH1`.

Sau khi trình thiết kế đầu tiên, người phụ trách dự án phát hiện + yêu cầu sửa 2 rủi ro kỹ thuật trước
khi hoàn thiện: (1) TK Có `331/111/112` chỉ đúng khi chứng từ ĐỒNG THỜI ghi nhận chi phí lần đầu — thêm
`source_mode`, khóa cứng `DIRECT` (chưa hỗ trợ `REALLOCATION` — chi phí đã ghi ở TK chờ phân bổ khác,
tránh ghi trùng công nợ/tiền); (2) `so_luong_da_xuat` không được là nguồn dữ liệu duy nhất — thêm ledger
`inventory_issue_allocations` (migration 022) ghi từng chuyển động tiêu thụ/đảo/điều chuyển/trả hàng,
cache phải luôn đối chiếu được với ledger, chặn ghi sổ nếu lệch. Phát hiện thêm: `inventory_balances`
cần đồng bộ cùng ledger (trước đây chỉ cộng khi nhập kho, chưa từng bị trừ).

**Lỗi thật phát hiện khi chạy test**: `dr_prefixes` ban đầu `156,632` không khớp TK thật (công ty
dùng 152 cho NVL, không phải 156) — migration 023 sửa thành `152,153,156,632`.

Test: `testPurchaseAllocation.js` 31/31 PASS (17 nhóm gốc + 15 case bổ sung về ledger/DIRECT/reconciliation).
`npm test` 34 bộ — không hồi quy (đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09, gốc ghi nhầm 39).
Kiểm chứng UI thật (Playwright) PASS. Xem
`docs/project-audit/acceptance/PUR-ALLOC-T01.md`.

### SALE-DISC-T01 — Giảm giá hàng bán sau ghi sổ (2026-07-09, DONE)

Hóa đơn chưa ghi sổ tiếp tục sửa trực tiếp qua `updateInvoice()` có sẵn (không xây lại). Hóa đơn đã ghi
sổ dùng chứng từ điều chỉnh riêng (`sales_discounts`/`sales_discount_lines`, mã ct `GGHB1`) — "giá trị
còn có thể giảm" tính ĐỘNG từ `SUM()` các `GGHB1` đã `POSTED`, không thêm cột nào vào `sales_invoices`
(giữ đúng "tuyệt đối không sửa trực tiếp hóa đơn gốc"). Thuế suất gốc lưu theo từng dòng (kế toán xác
nhận, không suy đoán ngược) — đúng yêu cầu dùng thuế suất tại thời điểm bán, không phải hiện hành. 1
chứng từ có thể gộp nhiều dòng cho nhiều hóa đơn khác nhau.

Không phát sinh vấn đề kỹ thuật cần trình bày thêm (khác 2 ticket trước — thiết kế ban đầu đã đúng).

Test: `testSalesDiscount.js` 24/24 PASS ngay lần chạy đầu (bút toán hóa đơn gốc xác nhận không đổi;
giới hạn lũy kế qua nhiều lần giảm kể cả sau khi đảo; thuế suất gốc theo dòng; nhiều hóa đơn/1 chứng
từ; ngoại lệ; kỳ khóa; phân trang). `npm test` 35 bộ — không hồi quy (đính chính
DOC-TEST-COUNT-AUDIT-T01 2026-07-09, gốc ghi nhầm 40). Kiểm chứng UI thật (Playwright)
PASS. Xem `docs/project-audit/acceptance/SALE-DISC-T01.md`.

### SALE-QUOTE-T01 — Báo giá bán hàng (2026-07-09, DONE)

Bảng độc lập mới `sales_quotes`/`sales_quote_lines` theo TỪNG dòng hàng hóa/dịch vụ (mã hàng tự do, cho
phép NULL — chưa có danh mục hàng hóa). **Không hạch toán** — không `posting_rules`/`dmct`/
`PostingEngine`. Vòng đời `draft→sent→accepted/rejected/expired→converted` với 2 quy tắc tự đặt ra: chỉ
sửa/xóa khi `draft` (đã `sent` coi như phát hành); `accepted`/`rejected`/`expired` TERMINAL CHÉO NHAU
(không tự chuyển qua lại). Chuyển đổi (`accepted→converted`, chỉ 1 lần) tái dùng nguyên
`salesInvoiceService.createInvoice()` có sẵn (patch thêm tham số tùy chọn `externalTx` để atomic với
khóa chống chuyển đổi trùng) — tạo `sales_invoices` **draft** mới (snapshot, không liên kết động), không
thêm cột nào vào `sales_invoices` đã duyệt trước đó.

Test: `testSalesQuote.js` 28/28 PASS (dòng không mã hàng được phép; `thanh_tien`/`tong_tien` tính
server-side; khóa sửa/xóa sau `sent`; terminal chéo nhau; chuyển đổi snapshot + chặn trùng; xác nhận
trực tiếp 0 bút toán phát sinh trong toàn bộ vòng đời; `is_overdue`; kỳ khóa không ảnh hưởng; phân
trang/tìm kiếm/permission) sau khi sửa 2 lỗi app thật: `is_overdue` trả số thay vì boolean (SQL
`CASE WHEN` cần `CAST(...AS BIT)` tường minh cho driver `mssql`), và lỗi UI phát hiện qua Playwright —
bấm "Thêm dòng" trong modal tạo làm mất dữ liệu đã gõ ở dòng khác (sửa bằng đồng bộ DOM→mảng trước khi
thêm/xóa dòng). `npm test` 36 bộ — PASS 100%, không hồi quy. Kiểm chứng UI thật (Playwright) — luồng
tạo→gửi→chấp nhận→chuyển đổi chạy trọn vẹn, 0 lỗi console. Xem
`docs/project-audit/acceptance/SALE-QUOTE-T01.md`.

**Cả 4/4 ticket trong hàng đợi quyết định 2026-07-08 đã DONE** (`PUR-INV-MIN-T01 → PUR-ALLOC-T01 →
SALE-DISC-T01 → SALE-QUOTE-T01`).

### PAY-SLIP-T01 — Phiếu lương: xác nhận với dữ liệu thật (2026-07-09, DONE)

Sau khi hàng đợi 4 ticket Mua/Bán hàng hoàn tất, người phụ trách xác nhận cho phép tiếp tục thêm trường/
dữ liệu test để hoàn thiện hệ thống. `PAY-SLIP-T01` được chọn tiếp theo vì **không cần quyết định phạm
vi nghiệp vụ mới** — API + UI phiếu lương đã có sẵn từ trước, chỉ thiếu dữ liệu thật để xác nhận (trước
đó `MinERP_DEV` chỉ xác nhận được trạng thái danh sách rỗng). Tạo 1 nhân viên + bảng công + tính 1 kỳ
lương qua `computeRun()` (chỉ tính, không duyệt/ghi sổ — đúng phạm vi hẹp, không lặp lại luồng đã có ở
`PAY-PAYMENT-T01`). Viết mới `testPayrollSlip.js` (27/27 PASS — trước đây phiếu lương chưa có test tự
động riêng). Kiểm chứng UI thật (Playwright): danh sách đúng số liệu, modal chi tiết đúng
`LUONG_TG`/`PC_CD`/THỰC LĨNH, không hiện mục KHẤU TRỪ thừa, nút "In phiếu" mở đúng popup — PASS, 0 lỗi
console. Dọn dẹp theo đúng quy ước có sẵn (đưa nhân viên test về `status='0'`, giữ nguyên `pr_runs` làm
bằng chứng). `FEATURE_REGISTRY['payroll-slip']` nâng lên `done`. Không có thay đổi schema. Xem
`docs/project-audit/acceptance/PAY-SLIP-T01.md`.

**Housekeeping đi kèm:** phát hiện 4 mục `FEATURE_REGISTRY` (`ap-invoice`, `inv-cost-alloc`,
`ar-discount`, `ar-quote`) vẫn ghi `partial` dù đã được kiểm chứng Playwright PASS đầy đủ ở các ticket
trước (cờ trạng thái không được cập nhật theo sau khi hoàn thành) — đã sửa lên `done`, kèm bằng chứng
tham chiếu tới từng biên bản nghiệm thu tương ứng. `ar-invoice` (`SALES-INV-T01`) vẫn giữ `partial` vì
thật sự chưa có kiểm chứng Playwright — không sửa nhầm (đóng nốt ngay sau đây).

### SALES-INV-T01 — bổ sung kiểm chứng Playwright cho ar-invoice (2026-07-09, DONE)

Người phụ trách yêu cầu tiếp tục theo phạm vi hẹp: không mở nghiệp vụ mới, không đổi schema nếu không
thật sự bắt buộc, tạo dữ liệu test thật nếu thiếu. `MinERP_DEV` đã có sẵn 129 hóa đơn thật (từ các lần
verify/test trước) — dùng để kiểm tra danh sách/filter/phân trang; chỉ tạo MỚI 1 hóa đơn qua form thật
để kiểm tra riêng luồng tạo → sửa → xác nhận → tự động hạch toán đầu-cuối. Kiểm chứng: danh sách đủ cột
tiền hàng/thuế/tổng tiền, filter `status=posted` đúng, chi tiết hóa đơn `posted` có sẵn hiển thị đủ TK
Nợ (công nợ 131x)/TK Có doanh thu/thuế + mã bút toán, không còn nút Sửa; tạo hóa đơn mới với KH + 3 TK
đều qua async search-select; số liệu danh sách/chi tiết đúng tuyệt đối; xác nhận → tự động hạch toán
ngay, badge đổi đúng; phân trang hoạt động. **0 lỗi console, 0 API lỗi.**

**Phát hiện + sửa 1 lỗi ứng dụng thật:** nút "Đóng" trong nội dung MỌI modal (6 vị trí trong
`public/app.js`) dùng `onclick="closeModal()"` — hàm này chỉ tồn tại trong closure cục bộ của app, không
phải `window.closeModal`, nên bấm nút ném `ReferenceError: closeModal is not defined` và modal không
đóng được (chỉ nút X góc trên còn hoạt động, vì gắn qua `addEventListener`). Sửa tận gốc bằng 1 dòng
`window.closeModal = closeModal;` — áp dụng cho toàn bộ 6 vị trí cùng lúc (gồm cả modal `ar-discount`/
`ar-quote` tự viết ở 2 ticket trước trong session này).

**Phát hiện khác, ghi nhận không sửa** (đúng yêu cầu không đổi schema nếu không bắt buộc):
`ct00.so_ct CHAR(16)` hẹp hơn `sales_invoices.so_hd VARCHAR(20)` — số hóa đơn dài 17-20 ký tự tạo được
nhưng hạch toán thất bại với lỗi SQL thô thay vì thông báo nghiệp vụ rõ ràng. Cùng lớp vấn đề đã gặp với
`ma_ct` ở `PUR-INV-MIN-T01` (migration 020), lần này ở cột `so_ct` — chưa đủ cấp thiết để mở migration
mới trong ticket phạm vi hẹp này.

`FEATURE_REGISTRY['ar-invoice']` nâng lên `done`. Xem `docs/project-audit/acceptance/SALES-INV-T01.md`
(đã cập nhật, không tạo file mới).

### DB-FIELD-WIDTH-T01 — Độ rộng số chứng từ giữa bảng nghiệp vụ và ct00 (2026-07-09, DONE)

Người phụ trách accept `SALES-INV-T01`, mở 2 ticket riêng cho 2 phát hiện phụ (không xử lý chen ngang
trong ticket gốc): `DB-FIELD-WIDTH-T01` (lỗi chặn nghiệp vụ, ưu tiên trước) và
`DOC-TEST-COUNT-AUDIT-T01` (dọn tài liệu, làm sau).

Rà soát đủ 5 luồng theo yêu cầu (mua hàng/bán hàng/phân bổ chi phí/phiếu thu-chi/thanh toán) qua
`INFORMATION_SCHEMA.COLUMNS` trực tiếp, không suy đoán — xác nhận mismatch có thật ở 5/6 nguồn, TỰ PHÁT
SINH từ chính 5 migration của dự án này (`sales_invoices.so_hd` VARCHAR(20), `sales_discounts.so_ct`/
`purchase_invoices.so_hd_ncc`/`purchase_cost_allocations.so_ct` VARCHAR(30), `bank_payment_orders.so_unc`
VARCHAR(20) — đều vượt `ct00.so_ct CHAR(16)` cũ). Chứng từ cũ PK1/PT1/PC1/BC1/BN1 hoàn toàn KHÔNG bị ảnh
hưởng — `ph11/ph41/ph46/ph51/ph56.so_ct` vốn đã `CHAR(16)` khớp sẵn từ thiết kế gốc.

Migration 026: mở rộng `ct00`/`ct00history.so_ct` `CHAR(16)`→`VARCHAR(30)` (khớp đúng width lớn nhất
đang khai báo, không phóng đại) — audit phụ thuộc trước khi đổi xác nhận đơn giản hơn migration 020
(chỉ 1 index `IX_CT00_so_ct`, không có UNIQUE constraint nào phải xử lý). **Không sửa bất kỳ dòng code
nghiệp vụ nào** — đúng yêu cầu "không tự mở rộng nghiệp vụ", chỉ mở rộng đúng hạ tầng lưu trữ đã chứng
minh bị thiếu. Xác nhận dữ liệu thật đã kẹt trước migration (hóa đơn test `#1122`, lỗi truncation) hạch
toán thành công ngay sau migration — không chỉ đúng lý thuyết schema.

Test mới `testDocNumberWidth.js`: PASS 100% cho cả 5 luồng với số chứng từ dài SÁT NGƯỠNG cột nguồn
(20-30 ký tự), xác nhận `ct00.so_ct` lưu đúng nguyên văn không bị cắt bớt (so sánh string chính xác,
không chỉ status code), cộng xác nhận chứng từ cũ vẫn `CHAR(16)` không cần sửa. `npm test` **38 bộ**
(đếm trực tiếp qua `grep`, không dùng số nhớ) — PASS 100%. Xem
`docs/project-audit/acceptance/DB-FIELD-WIDTH-T01.md`.

**Tiếp theo**: `DOC-TEST-COUNT-AUDIT-T01` (rà soát số bộ test đã báo sai trong acceptance cũ — chỉ sửa
tài liệu, không sửa code nghiệp vụ, theo đúng thứ tự người phụ trách đã chọn). Sau đó chưa có ticket
P2/P3 nào cần quyết định phạm vi nghiệp vụ mới sẵn sàng code ngay — có thể tiếp tục rà soát các mục
PARTIAL còn lại không cần quyết định mới (`exception-center`, `rpt-notes`, `payroll-report`,
`tool-disposal` đều vẫn thiếu kiểm chứng Playwright), hoặc chờ quyết định phạm vi mới (AR/AP bù trừ,
BCLCTT gián tiếp, 33 mẫu chứng từ TT99, thuế TNCN, khảo sát NPL) trước khi mở ticket lớn tiếp theo (xem
`docs/project-audit/ACTIVE-BACKLOG.md`).

### Rà soát mở rộng (2026-07-07)

- **DB-DATE-NULL-T01** (P1, mới mở): 28 chứng từ `ngay_ct IS NULL` (161.5 tỷ đồng) — audit chi tiết + 3 phương án backfill, chưa sửa dữ liệu. Xem `docs/project-audit/DB-DATE-NULL-T01.md`.
- **DB-AUDIT-T01** đào sâu: bảng phân loại đầy đủ 89 dòng `ct00.tk` rỗng (2 nhóm mẫu hình: Trích lương quý, Giao dịch VCB) + đã thêm test khóa lỗ hổng cho chứng từ mới (`P0-03e`, `testP0Fixes.js` 27/27).
- **Blueprint dệt-may**: xác minh lại — **hợp lệ, có quyết định chính thức** (`docs/decisions/2026-07-03_chon_huong_phat_trien_erp_detmay.md`), không phải giả định sai. Đã tách trạng thái BLOCKED chung thành từng chức năng con — xem `docs/project-audit/11-blueprint-granular-status.md`.

### NAV-T05 — Race condition tabContent khi chuyển tab nhanh (2026-07-08, DONE)

Cơ chế "generation counter" (`activeViewGen`) chặn view loader bất đồng bộ ghi đè nội dung
màn hình mới bằng dữ liệu chậm trả về từ màn hình đã rời đi — áp dụng cho toàn bộ 37 hàm
`load*View()` (19 điểm ghi có nguy cơ thật), không chỉ dashboard như mô tả gốc trong backlog.
Phát hiện lại độc lập trong lúc kiểm chứng UI G1-06-T01 (gây crash khi lưu hóa đơn ngay sau
đăng nhập). Kiểm chứng bằng Playwright tái hiện đúng kịch bản gốc — 3/3 PASS. `npm test` 30
bộ không hồi quy (đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09, gốc ghi nhầm 34). Xem
`docs/project-audit/acceptance/NAV-T05.md`.

### Loại tiền & Tỷ giá

| Tính năng | API | Trạng thái |
| --- | --- | --- |
| Danh mục loại tiền (currencies) | `GET/POST/PUT/DELETE /api/v1/currencies` | ✅ |
| Lịch sử tỷ giá (exchange_rates) | `GET/POST/PUT/DELETE /api/v1/exchange-rates` | ✅ |
| Tỷ giá hiện tại (tra cứu nhanh) | `GET /api/v1/exchange-rates/current` | ✅ |
| UI: Loại tiền & Tỷ giá (tab `setup-currency`) | `app.js` | ✅ |

> Seed mặc định: VND (tiền gốc) + 9 ngoại tệ phổ biến (USD, EUR, JPY, CNY, KRW, GBP, SGD, AUD, HKD) với tỷ giá tham chiếu.

### Khóa sổ kỳ kế toán

| Tính năng | API | Trạng thái |
| --- | --- | --- |
| Danh sách kỳ kế toán | `GET /api/v1/periods` | ✅ |
| Khóa kỳ | `POST /api/v1/periods/:id/lock` | ✅ |
| Mở lại kỳ (audit trail) | `POST /api/v1/periods/:id/unlock` | ✅ |
| Kiểm tra ngày bị khóa | `GET /api/v1/periods/check` | ✅ |
| Guard tạo chứng từ khi kỳ đã khóa | `voucherController.js` | ✅ |

> Bảng `accounting_periods` (48 kỳ tháng 2023–2026) + `period_unlock_log` (audit trail mở lại kỳ).

### In chứng từ TT99

| Tính năng | API | Trạng thái |
| --- | --- | --- |
| In Phiếu thu (Mẫu 01-TT) | `GET /api/v1/print/PT1/:id` | ✅ |
| In Phiếu chi (Mẫu 02-TT) | `GET /api/v1/print/PC1/:id` | ✅ |
| In Phiếu kế toán (Mẫu 03-TT) | `GET /api/v1/print/PK1/:id` | ✅ |
| In Biên lai thu/nộp (BC1, BN1) | `GET /api/v1/print/BC1 | BN1/:id` | ✅ |
| Nút In trên danh sách + modal | `app.js` | ✅ |

> Render HTML server-side với CSS print A4. Hỗ trợ số tiền bằng chữ tiếng Việt. Popup xác thực qua header Bearer (`openAuthPopup`), không còn token qua query param.

### Ngân hàng — Danh mục TK & Ủy nhiệm chi (BANK-MASTER, BANK-UNC)

| Tính năng | API | Trạng thái |
| --- | --- | --- |
| Danh mục tài khoản ngân hàng (số dư sổ cái, hạn mức) | `GET/POST/PUT /api/v1/bank-accounts`, `PUT .../status` | ✅ |
| Ủy nhiệm chi — vòng đời draft→pending→approved→sent→paid→posted | `GET/POST/PUT/DELETE /api/v1/unc`, `.../submit`, `.../approve`, `.../send`, `.../paid`, `.../cancel` | ✅ |
| Ghi sổ / hủy ghi sổ UNC qua Posting Engine (`UNC_PAID`, ma_ct `UN1`) | `POST /api/v1/unc/:id/post`, `.../unpost` | ✅ |
| Sao chép UNC, in UNC (mẫu doanh nghiệp) | `POST /api/v1/unc/:id/copy`, `GET .../print` | ✅ |
| Chống thanh toán trùng hóa đơn, kiểm tra hạn mức tín dụng, khóa kỳ | `uncService.js` | ✅ |

> TK Nợ đối ứng không hard-code — kiểm theo `posting_rules` (event `UNC_PAID`, prefix cấu hình được). Test E2E 22/22 PASS (`docs/project-audit/08-acceptance-results.md`).
> Đối chiếu sao kê ngân hàng (BANK-STMT/BANK-RECON) — ✅ DONE (2026-07-07), xem mục dưới.

### Hóa đơn bán hàng cần hạch toán (SALES-INV-T01) — phạm vi tối thiểu đã duyệt

| Tính năng | API | Trạng thái |
| --- | --- | --- |
| CRUD hóa đơn (nháp), xác nhận, hủy | `GET/POST/PUT/DELETE /api/v1/sales-invoices*`, `.../confirm`, `.../cancel` | ✅ |
| Kiểm tra trước khi hạch toán | `GET /api/v1/sales-invoices/:id/validate` | ✅ |
| Ghi sổ / hủy ghi sổ qua Posting Engine (`SALES_INV_POST`, ma_ct `HD1`) | `POST .../post`, `.../unpost` | ✅ |
| Danh sách "cần hạch toán" (đã xác nhận, chưa có bút toán, kèm lỗi lần cuối) | `GET /api/v1/sales-invoices?needsPosting=1` | ✅ |

> Phạm vi header-only (không SO/giao hàng/tồn kho/giá vốn — phần đó vẫn BLOCKED chờ Blueprint Bán hàng), duyệt riêng theo `docs/decisions/2026-07-07_sales-invoice-minimal-scope.md`. TK Nợ/Có do kế toán chọn theo từng hóa đơn, không hard-code. Test: `testSalesInvoice.js` 22/22 PASS. UI đã wire nhưng chưa kiểm chứng bằng trình duyệt thật — `FEATURE_REGISTRY['ar-invoice']` = `partial`.
> **Automation Batch A/B (2026-07-07):** `confirmInvoice()` nay TỰ ĐỘNG hạch toán ngay nếu hợp lệ — không cần bấm "Hạch toán" riêng. Hóa đơn có vấn đề dừng ở `confirmed` kèm lý do rõ ràng, xuất hiện ở Exception Center.

### Accounting Exception Center v1 (Automation Batch A/B)

| Tính năng | API | Trạng thái |
| --- | --- | --- |
| Tổng hợp ngoại lệ kế toán (hóa đơn chưa hạch toán, UNC tồn đọng, sao kê chưa khớp, chứng từ nháp lâu ngày) | `GET /api/v1/exceptions` | ✅ |

> Xem `docs/decisions/2026-07-07_automation-strategy.md` và `docs/project-audit/10-automation-maturity-matrix.md`. Test: `testExceptionCenter.js` 13/13 PASS. `FEATURE_REGISTRY['exception-center']` = `partial` (chưa kiểm chứng UI qua trình duyệt).

### Thuyết minh BCTC — B09-DN (RPT-B05-T01)

| Tính năng | API | Trạng thái |
| --- | --- | --- |
| 9 phần chuẩn (I,II,III,IV,V,VII,VIII,IX,X) trích nguyên văn TT99/2025 + hướng dẫn tham khảo | `GET /api/v1/report-disclosures` | ✅ |
| Nhập/lưu nội dung thuyết minh theo từng kỳ | `PUT /api/v1/report-disclosures/:id` | ✅ |
| Bảng phụ tự động: tăng giảm TSCĐ (tính từ `fa_assets`/`fa_movements`, không cần nhập tay) | `GET /api/v1/report-disclosures/fa-movement-summary` | ✅ |

> Migration 017. Test: `testReportDisclosures.js` 15/15 PASS. `FEATURE_REGISTRY['rpt-notes']` = `partial` (chưa kiểm chứng UI qua trình duyệt). Xem `docs/project-audit/acceptance/RPT-B05-T01.md`.

### UI Dark Theme — Chuẩn hóa toàn hệ thống

| Hạng mục | Trạng thái |
| --- | --- |
| Design tokens mở rộng (15 token mới: `--bg-control`, `--border-focus`, `--select-*`...) | ✅ |
| Global Form Controls: `color-scheme: dark`, select native arrow sáng, date picker icon trắng | ✅ |
| 7 trạng thái form: default / focus / hover / disabled / readonly / error / success | ✅ |
| Shared Components: `.modal-box`, `.btn-icon`, `.panel-toolbar`, `.table-wrapper`, `.pagination-bar` | ✅ |
| Z-index stack: modal (1000), select trong modal (1001), tooltip (9999) | ✅ |
| Scrollbar thin dark style toàn cục | ✅ |

### Schema migrations (MiniERP_DEV)

| File | Nội dung | Trạng thái |
| --- | --- | --- |
| `001_tt99_reporting_up.sql` | Tạo `report_frameworks`, `report_lines`, `report_cashflow_rules` | ✅ |
| `002_seed_tt99_templates.js` | Seed mẫu TT99: B01 (85 chỉ tiêu), B02 (21), B03 (28) | ✅ |
| `003_add_admin_manage.js` | Permission `admin.manage`, API quản trị user | ✅ |
| `003_create_currency_tables.js` | Bảng `currencies`, `exchange_rates`, seed 10 loại tiền + tỷ giá | ✅ |
| `004_fa_tool_up.sql` / `_down.sql` | Bảng TSCĐ, CCDC, `posting_rules`, `acc_events` | ✅ |
| `005_payroll_up.sql` / `_down.sql` | Bảng HR, payroll, `pr_components` | ✅ |
| `006_insurance_up.sql` / `_down.sql` | Bảng insurance runs & rules | ✅ |
| `007_seed_interim_templates.js` | Seed 6 mẫu interim TT99 (B01a/b, B02a/b, B03a/b) | ✅ |
| `008_create_accounting_periods.js` | Bảng `accounting_periods` + `period_unlock_log` + seed 48 kỳ | ✅ |
| `004_add_missing_permissions.js` | Seed permissions thiếu (`payroll.view`, `assets.view`, `admin.manage`...) | ✅ |
| `009_company_settings_up.sql` / `_down.sql` | Hợp thức hóa bảng `company_settings` (idempotent) | ✅ |
| `010_bank_accounts_up.sql` / `_down.sql` | Bảng `dm_bank_accounts` + permission `bank.manage` | ✅ |
| `011_unc_up.sql` / `_down.sql` | Bảng `bank_payment_orders`, `bank_payment_order_refs` + posting rules `UNC_PAID`/`BANK_FEE` | ✅ |

### Permission system

| Permission | Module | Được gán cho |
| --- | --- | --- |
| `dashboard.view` | dashboard | admin, chief_accountant, accountant, treasurer |
| `accounts.view/update` | accounts | admin, chief_accountant, accountant |
| `partners.view/create/update` | partners | admin, chief_accountant, accountant |
| `jv.view/create/update/delete/approve/cancel` | jv | admin, chief_accountant (approve/cancel), accountant |
| `cash.view/create` | cash | admin, chief_accountant, accountant, treasurer (view) |
| `bank.view/create` | bank | admin, chief_accountant, accountant, treasurer (view) |
| `reports.view` | reports | admin, chief_accountant, accountant |
| `assets.view/manage` | assets | admin, chief_accountant |
| `payroll.view/manage` | payroll | admin, chief_accountant |
| `insurance.view/manage` | insurance | admin, chief_accountant |
| `admin.view` | system | admin |
| `admin.manage` | system | admin |

> **Admin luôn full quyền** bất kể bảng `role_permissions`. Thêm permission mới không cần cập nhật mapping cho admin.

---

## 🔄 Đang làm / Tiếp theo (Phase 3)

| Hạng mục | Mức ưu tiên | Ghi chú |
| --- | --- | --- |
| Deploy lên VPS và test toàn hệ thống | 🔴 P0 | Chờ người phụ trách test |
| Nhập sao kê ngân hàng + đối chiếu (BANK-STMT/BANK-RECON) | 🟡 P1 | Kế tiếp sau BANK-UNC — xem `docs/project-audit/07-implementation-plan.md` |
| Bút toán kết chuyển tự động cuối kỳ | ✅ Done | Service + Controller + UI hoàn chỉnh (preview/execute/reverse) |
| Posting Rules cấu hình được | 🟡 P1 | Chuyển hard-code → bảng `posting_rules` |
| BCLCTT gián tiếp (B03 PP gián tiếp) | 🟡 P1 | Cần bút toán điều chỉnh thủ công |
| Hóa đơn điện tử (NĐ 254/2026) | 🟡 P1 | Đã hiệu lực 01/07/2026 |
| Xuất Excel cho báo cáo (TT99) | ✅ Done | B01/B02/B03 + CĐPS — exceljs, header/chữ ký chuẩn TT99 |
| Thuyết minh BCTC (B09) | 🟡 P2 | Nhập thuyết minh có kiểm soát |
| FX Revalue → ghi sổ tự động | 🟡 P2 | Hiện chỉ có preview, chưa ghi ct00 |
| Blueprint ERP dệt-may | 🟢 P3 | Chờ khảo sát nghiệp vụ |

---

## ⏳ Chờ phê duyệt / Cần đầu vào

| Vấn đề | Người quyết định | Tài liệu |
| --- | --- | --- |
| 18 TK tự mở chưa map vào chỉ tiêu TT99 (~490 tỷ chênh lệch) | Kế toán trưởng | `docs/decisions/2026-07-04_tt200_tai_khoan_chua_map.md` |
| Phân loại vay 341x (ngắn/dài hạn: 34112 VTB, 34115 UOB...) | Kế toán trưởng | Tạm để 321 Vay ngắn hạn |
| Bản chất TK `131UT*/331UT*` (ủy thác?) | Kế toán trưởng | Tạm xử lý như công nợ thường |
| Dữ liệu TSCĐ/CCDC/Nhân viên từ Excel | Kế toán | Cần file mẫu để import |
| Blueprint ERP dệt-may: phạm vi và thứ tự module | Người phụ trách dự án | `docs/architecture/lo_trinh_erp_detmay.md` |

---

## 📋 Tài liệu chính

| Tài liệu | Vị trí |
| --- | --- |
| **Rà soát & nghiệm thu toàn hệ thống** (baseline, feature matrix, gap analysis, kế hoạch, kết quả) | `docs/project-audit/01…08` |
| Báo cáo khảo sát DB (7 file) | `survey_reports/` |
| Kiến trúc hệ thống | `docs/architecture/system_architecture.md` |
| Đặc tả API (78 endpoints) | `docs/architecture/api_specification.md` |
| Menu & phân quyền | `docs/architecture/menu_and_permissions.md` |
| Kế hoạch thực thi TT99 | `docs/architecture/2026-07-04_ke_hoach_thuc_thi_tt99.md` |
| Rà soát TT99/IFRS-ready | `docs/architecture/2026-07-04_ra_soat_du_an_theo_tt99_ifrs.md` |
| Lộ trình ERP dệt-may | `docs/architecture/lo_trinh_erp_detmay.md` |
| Bảng ánh xạ DB → chức năng | `docs/database/database_to_function_map.md` |
| Đề xuất thay đổi DB | `docs/database/db_changes_and_roadmap.md` |
| Quyết định TT99/IFRS | `docs/decisions/2026-07-04_chuyen_huong_tt99_ifrs_ready.md` |
| TK chưa map TT200 | `docs/decisions/2026-07-04_tt200_tai_khoan_chua_map.md` |
| Mẫu biểu TT99 (17 file) | `TT99/` |
| Hướng dẫn cho AI | `CLAUDE.md` |

---

## 🏗️ Cấu trúc

```
MiniERP/
├── server.js                          # Express server + ~100 routes
├── public/
│   ├── index.html                    # SPA shell
│   ├── app.js                        # Frontend logic (vanilla JS, ~360KB, 5,900+ dòng)
│   │                                 # — 16 nhóm menu, MENU_CONFIG + MenuManager
│   │                                 # — FEATURE_REGISTRY tập trung (done/partial/todo/broken)
│   │                                 # — enhanceSelectSearch, openAuthPopup/downloadAuthFile
│   └── style.css                     # Dark theme chuẩn hóa + searchable-select
├── src/
│   ├── config/db.js                  # SQL Server connection pool
│   ├── config/setupDb.js             # Seed users/roles/permissions ban đầu
│   ├── middlewares/
│   │   └── authMiddleware.js         # JWT + permission guard (admin bypass, chỉ nhận Bearer header)
│   ├── controllers/
│   │   ├── authController.js         # Login + GET /auth/me (refresh permissions)
│   │   ├── dashboardController.js
│   │   ├── accountController.js
│   │   ├── partnerController.js
│   │   ├── serialController.js
│   │   ├── branchController.js
│   │   ├── userController.js         # User management (8 handlers)
│   │   ├── voucherController.js      # PK1/PT1/PC1/BC1/BN1 (7 handlers)
│   │   ├── assetController.js        # TSCĐ + CCDC (14 handlers)
│   │   ├── payrollController.js      # HR + Payroll (12 handlers)
│   │   ├── insuranceController.js    # BHXH (7 handlers)
│   │   ├── currencyController.js     # Currencies + Exchange rates (9 handlers)
│   │   ├── periodController.js       # Kỳ kế toán (4 handlers)
│   │   ├── fxRevalueController.js    # Đánh giá lại ngoại tệ (1 handler)
│   │   ├── printController.js        # In chứng từ TT99 (numberToWords/PRINT_CSS export dùng chung)
│   │   ├── closingEntryController.js # Kết chuyển cuối kỳ
│   │   ├── exportController.js       # Xuất Excel BCTC/CĐPS
│   │   ├── companyController.js      # Thiết lập doanh nghiệp
│   │   ├── bankController.js         # BANK-MASTER (danh mục TK ngân hàng)
│   │   ├── uncController.js          # BANK-UNC (Ủy nhiệm chi)
│   │   └── reportController.js       # 7 báo cáo
│   ├── services/
│   │   ├── voucherService.js         # Posting logic + ct00
│   │   ├── postingEngine.js          # Accounting Posting Engine tập trung
│   │   ├── fixedAssetService.js      # TSCĐ business logic
│   │   ├── toolService.js            # CCDC business logic
│   │   ├── payrollService.js         # HR + Payroll business logic
│   │   ├── insuranceService.js       # BHXH business logic
│   │   ├── tt200Service.js           # Engine TT200 (đọc mẫu từ dmmaubcct)
│   │   ├── financialReportService.js # Engine TT99 đa khung + interim
│   │   ├── fxRevalueService.js       # Engine đánh giá lại ngoại tệ
│   │   ├── periodService.js          # Service kiểm tra khóa sổ kỳ
│   │   ├── reportExportService.js    # Xuất Excel (exceljs)
│   │   ├── bankService.js            # BANK-MASTER business logic
│   │   └── uncService.js             # BANK-UNC: vòng đời, chống trùng, Posting Engine
│   └── utils/logger.js               # Audit log writer
├── scripts/migrations/
│   ├── 001–008 (…)                   # Xem bảng "Schema migrations" ở trên
│   ├── 009_company_settings_up/down.sql  # Hợp thức hóa company_settings
│   ├── 010_bank_accounts_up/down.sql     # BANK-MASTER: dm_bank_accounts
│   └── 011_unc_up/down.sql               # BANK-UNC: bank_payment_orders(_refs)
├── TT99/                             # 17 file mẫu biểu TT99 (docx)
├── docs/
│   ├── project-audit/                # Rà soát & nghiệm thu toàn hệ thống (01–08)
│   └── ...                           # Tài liệu kiến trúc + quyết định
├── Database/                         # File MDF/LDF + backup (MinERP, MinERP_DEV)
└── survey_reports/                   # 7 báo cáo khảo sát DB
```
