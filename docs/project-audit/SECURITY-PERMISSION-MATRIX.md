# SECURITY-PERMISSION-MATRIX — Ma trận Route ↔ Permission (AUTH-T01)

Ngày lập: 2026-07-06
Phạm vi: toàn bộ middleware xác thực/phân quyền (`src/middlewares/authMiddleware.js`) + toàn bộ route bảo vệ trong `server.js`, sau khi NAV-T03 phát hiện `requireVoucherPermission()` có mẫu lỗi fail-open (so khớp `voucherType` phân biệt hoa/thường).

**Nguồn sự thật:** đọc trực tiếp `src/middlewares/authMiddleware.js` (toàn bộ, 3 hàm: `authenticateToken`, `requirePermission`, `requireVoucherPermission`) và toàn bộ ~110 route trong `server.js`. Không có middleware phân quyền nào khác trong repo (xác nhận bằng `grep -rl` toàn bộ `src/` cho các tên hàm liệt kê trong ticket — chỉ khớp `authMiddleware.js` và các file test/controller đã dùng chúng).

---

## 1. Kết luận tổng quan

| # | Middleware | Vai trò | Fail-open? |
|---|---|---|---|
| 1 | `authenticateToken` | Xác thực JWT (401 nếu thiếu token, 403 nếu token sai/hết hạn) | Không — fail-closed đúng chuẩn |
| 2 | `requirePermission(code)` | So khớp 1 permission code cố định (khai báo tại thời điểm đăng ký route, không phải từ input) | Không — `code` là literal, không có nhánh "không tìm thấy mapping" |
| 3 | `requireVoucherPermission(action)` | Map `req.params.type` (PK1/PT1/PC1/BC1/BN1) → permission | **Đã sửa ở NAV-T03** (case-sensitive compare → whitelist rỗng lọt qua). Sau khi chuẩn hoá `.toUpperCase()` + từ chối 400 khi ngoài whitelist: không còn fail-open. |

**Phát hiện mới trong đợt AUTH-T01 (không phải ở middleware, mà ở cách route được nối dây/controller không kiểm tra lại):**

| # | Vị trí | Loại lỗi | Mức độ | Trạng thái |
|---|---|---|---|---|
| 1 | `GET /api/v1/print/:type/:id` (server.js) | **MISSING_GUARD** — route chỉ có `authenticateToken`, thiếu `requireVoucherPermission`/`requirePermission` | **P0** (lộ toàn bộ nội dung tài chính của chứng từ cho bất kỳ user đã đăng nhập nào, bất kể role) | ✅ Đã sửa — thêm `requireVoucherPermission('view')` |
| 2 | `refreshMe()` (`src/controllers/authController.js`) | Không kiểm tra `users.status` trước khi cấp lại token — JWT cũ của user vừa bị khóa vẫn refresh được | **P1** (JWT stateless — token cũ vẫn còn hiệu lực tới khi hết hạn 8h dù bị khóa; refreshMe là điểm sớm nhất có thể chặn mà không cần đổi kiến trúc toàn hệ thống) | ✅ Đã sửa — thêm kiểm tra `status !== '1'` → 403 |

Không phát hiện thêm middleware/route nào khác có mẫu lỗi khớp 15 dạng liệt kê trong ticket (mục 2) ngoài 2 mục trên. Chi tiết từng dạng lỗi đã rà — xem mục 3.

---

## 2. Ma trận Route–Permission đầy đủ

Cột **Kết quả** dùng đúng 8 giá trị theo ticket: VALID / MISSING_GUARD / FAIL_OPEN / CASE_BYPASS / ADMIN_BYPASS / MISSING_UNIT_SCOPE / OVERBROAD_PERMISSION / UNKNOWN.

Các dải route cùng nhóm, cùng middleware, cùng kết quả được gộp 1 dòng cho gọn (theo đúng quy ước `NAVIGATION-MATRIX.md`).

| Route | Method | Module | Action | Middleware | Permission yêu cầu | Đơn vị kiểm tra | Kết quả |
|---|---|---|---|---|---|---|---|
| /auth/login | POST | Auth | login | (không — public theo thiết kế) | — | — | VALID |
| /auth/me | GET | Auth | refresh | authenticateToken + status check (mới thêm) | tự làm mới quyền của chính mình | test AUTH-T01 (khóa/mở treasurer) | VALID |
| /dashboard/metrics | GET | Dashboard | view | requirePermission | dashboard.view | | VALID |
| /accounts, /accounts/:tk | GET | Accounts | view | requirePermission | accounts.view | | VALID |
| /partners, /partners/:ma | GET | Partners | view | requirePermission | partners.view | | VALID |
| /partners | POST | Partners | create | requirePermission | partners.create | | VALID |
| /serials | GET | Reference | view | **chỉ authenticateToken** | — | | VALID *(dữ liệu tham chiếu — danh mục quyển số, không phải dữ liệu tài chính/đối tác; không nhạy cảm, thiết kế có chủ đích)* |
| /branches | GET | Reference | view | **chỉ authenticateToken** | — | | VALID *(danh mục đơn vị cơ sở — comment sẵn trong code: "any authenticated user, needed for report filters")* |
| /vouchers/approval-pending, /vouchers/unposted | GET | Voucher | view | requirePermission | jv.view | test AUTH-T01 | VALID |
| /vouchers/:type, /vouchers/:type/:id (GET) | GET | Voucher | view | requireVoucherPermission | PK1→jv.view, PC1/PT1→cash.view, BC1/BN1→bank.view | test AUTH-T01 + NAV-T03 (treasurer, chief_accountant) | VALID *(đã sửa NAV-T03)* |
| /vouchers/:type (POST), /vouchers/:type/:id (PUT/DELETE) | POST/PUT/DELETE | Voucher | write/delete | requireVoucherPermission | *.create/*.delete tương ứng | | VALID |
| /vouchers/:type/:id/post, /unpost, /batch-post | POST | Voucher | approve/cancel | requireVoucherPermission | jv.approve/cancel, cash/bank.create | | VALID |
| /reports/trial-balance..ar-ap-ledger, /reconcile/summary | GET | Reports | view | requirePermission | reports.view | test AUTH-T01 | VALID |
| /reports/audit-logs | GET | Admin | view | requirePermission | admin.view | test AUTH-T01 | VALID |
| /reports/reversal-history | GET | Reports | view | requirePermission | reports.view | | VALID |
| /fa/assets, /fa/assets/import-history, /fa/assets/:id/movements (GET), /fa/depreciation/preview, /schedule, /fa/reconcile | GET | TSCĐ | view | requirePermission | assets.view | test AUTH-T01 | VALID |
| /fa/assets/import, /fa/assets/:id/movements (POST), /fa/depreciation/compute, /post, /unpost | POST | TSCĐ | manage | requirePermission | assets.manage | | VALID |
| /tools, /tools/import-history, /tools/:id/movements (GET), /tools/allocation/preview, /schedule, /tools/reconcile | GET | CCDC | view | requirePermission | assets.view | | VALID |
| /tools/import, /tools/:id/movements (POST), /tools/allocation/compute, /post, /unpost | POST | CCDC | manage | requirePermission | assets.manage | | VALID |
| /hr/employees, /hr/attendance, /payroll/runs*, /payroll/adjustments (GET), /payroll/slips* | GET | Tiền lương | view | requirePermission | payroll.view | test AUTH-T01 | VALID |
| /hr/employees/import, /hr/employees/:id/status, /hr/attendance/import, /payroll/runs/compute, /approve, /post, /unpost, /payroll/adjustments (POST/PUT/DELETE) | POST/PUT/DELETE | Tiền lương | manage | requirePermission | payroll.manage | | VALID |
| /insurance/rules, /runs (GET), /reconcile | GET | BHXH | view | requirePermission | insurance.view | test AUTH-T01 | VALID |
| /insurance/runs/compute, /post, /unpost | POST | BHXH | manage | requirePermission | insurance.manage | | VALID |
| /users, /roles (GET), /users (POST), /users/:id/status, /roles, /reset-password | GET/POST/PUT | Quản trị | manage | requirePermission | admin.manage | test AUTH-T01 | VALID |
| /currencies (GET), /exchange-rates (GET) | GET | Thiết lập | view | requirePermission | admin.view | | VALID |
| /currencies, /exchange-rates (POST/PUT/DELETE) | POST/PUT/DELETE | Thiết lập | manage | requirePermission | admin.manage | | VALID |
| /exchange-rates/current | GET | Reference | view | **chỉ authenticateToken** | — | | VALID *(tỷ giá hiện hành — dữ liệu tham chiếu dùng rộng rãi cho form nhập liệu, không phải số liệu kế toán đã ghi sổ)* |
| /periods (GET) | GET | Thiết lập | view | requirePermission | admin.view | | VALID |
| /periods/check | GET | Reference | view | **chỉ authenticateToken** | — | | VALID *(kiểm tra 1 ngày có bị khóa sổ không — boolean tham chiếu, dùng để validate form trước khi nhập số tiền)* |
| /periods/:id/lock, /unlock | POST | Thiết lập | manage | requirePermission | admin.manage | | VALID |
| /reports/fx-revalue (GET) | GET | Thiết lập | view | requirePermission | admin.view | | VALID |
| /reports/fx-revalue/post, /unpost | POST | Kế toán tổng hợp | approve/cancel | requirePermission | jv.approve/jv.cancel | | VALID |
| **/print/:type/:id** | GET | Voucher | view | **trước: chỉ authenticateToken → sau: + requireVoucherPermission('view')** | PK1→jv.view, PC1/PT1→cash.view, BC1/BN1→bank.view | **test AUTH-T01 (treasurer 403 PK1 / 200 PT1; admin 200)** | **MISSING_GUARD → đã sửa → VALID** |
| /closing/:periodId/preview | GET | Kế toán tổng hợp | view | requirePermission | admin.view | | VALID |
| /closing/:periodId/execute, /reverse | POST | Kế toán tổng hợp | manage | requirePermission | admin.manage | | VALID |
| /export/fs, /export/tb | GET | Báo cáo | view | requirePermission | reports.view | | VALID |
| /company/settings (GET) | GET | Thiết lập | view | requirePermission | admin.view | | VALID |
| /company/settings (PUT) | PUT | Thiết lập | manage | requirePermission | admin.manage | | VALID |
| /bank-accounts (GET) | GET | Ngân hàng | view | requirePermission | bank.view | | VALID |
| /bank-accounts (POST/PUT) | POST/PUT | Ngân hàng | manage | requirePermission | bank.manage | | VALID |
| /unc, /unc/:id, /unc/:id/print (GET) | GET | Ngân hàng | view | requirePermission | bank.view | test AUTH-T01 (đối chiếu alias) | VALID |
| /unc (POST), /unc/:id (PUT), /unc/:id/copy, /submit | POST/PUT | Ngân hàng | create | requirePermission | bank.create | | VALID |
| /unc/:id (DELETE), /approve, /send, /paid, /cancel, /post, /unpost | POST/DELETE | Ngân hàng | manage | requirePermission | bank.manage | | VALID |
| /bank/statements, /statements/:id/lines, /recon/suggest, /recon/report | GET | Ngân hàng | view | requirePermission | bank.view | | VALID |
| /bank/statements/import, /statements/:id/confirm, /recon/link (POST/DELETE) | POST/DELETE | Ngân hàng | edit | requirePermission | bank.edit | | VALID |
| /health | GET | Hệ thống | — | (không — public theo thiết kế) | — | | VALID |
| `{/*path}` (SPA catch-all) | GET | Hệ thống | — | (không — chỉ trả `index.html` tĩnh) | — | | VALID |

**Tổng kết:** ~110 route kiểm tra. **1 MISSING_GUARD** (đã sửa), **0 FAIL_OPEN/CASE_BYPASS còn tồn đọng** (1 FAIL_OPEN đã sửa ở NAV-T03 trước phiên này), **0 OVERBROAD_PERMISSION**, **0 MISSING_UNIT_SCOPE được coi là bug** (xem mục 4 — đây là đặc điểm kiến trúc hiện tại, không phải lỗi mới phát sinh), 4 route "reference data" cố ý không gắn permission cụ thể (đã ghi chú rõ lý do, không phải sơ suất).

---

## 3. Đối chiếu 15 mẫu lỗi yêu cầu rà soát (mục 2 của ticket)

| # | Mẫu lỗi | Kết quả rà soát |
|---|---|---|
| 1 | Không tìm thấy permission mapping nhưng gọi next() | Có ở `requireVoucherPermission` trước NAV-T03 (đã sửa). Không còn nơi nào khác — `requirePermission` không có bước "mapping" (permissionCode là literal). |
| 2 | Type/module/action không hợp lệ nhưng vẫn tiếp tục | Đã sửa ở `requireVoucherPermission` (400 khi ngoài whitelist) — áp dụng luôn cho `/print/:type/:id` sau khi thêm guard. |
| 3 | So khớp phân biệt hoa/thường không nhất quán | Đã sửa (`.toUpperCase()` trong `requireVoucherPermission`, khớp với `getHeaderTableName()`/`getDetailTableName()`). |
| 4 | Dùng startsWith/includes làm quyền quá rộng | Không có — `requirePermission` dùng `Array.includes(exactCode)`, không có prefix/wildcard match. |
| 5 | Chỉ kiểm tra quyền khi biến permission tồn tại | Không có — cả 2 middleware đều fail-closed khi `req.user.permissions` là `undefined`/rỗng (`!req.user.permissions` → 403 ngay). |
| 6 | Admin/superadmin bypass không kiểm soát | `isAdmin()` bypass có kiểm soát: chỉ 1 điều kiện `user.role === 'admin'`, `role` lấy từ DB tại thời điểm login/refresh (không phải input), JWT có chữ ký — không có cách nào user tự đặt `role='admin'`. Đúng theo quy tắc dự án (CLAUDE.md mục 7: admin luôn bypass, là quyết định thiết kế, không phải lỗi). |
| 7 | Route quên gắn middleware | **Có** — `/print/:type/:id` (đã sửa). 3 route khác (`/serials`, `/branches`, `/exchange-rates/current`, `/periods/check`) cố ý không gắn — dữ liệu tham chiếu không nhạy cảm, có comment/lý do rõ ràng trong code, giữ nguyên. |
| 8 | Chỉ ẩn nút frontend nhưng backend không kiểm tra | Chính là biểu hiện của mục 7 — nút "In chứng từ" trong UI chỉ hiện trong danh sách đã lọc theo quyền, nhưng route `/print/:type/:id` gọi trực tiếp không qua UI thì không bị chặn trước khi sửa. |
| 9 | Không kiểm tra company_id/ma_dvcs | **Có, nhưng là đặc điểm kiến trúc hiện tại, không phải regression mới** — xem mục 4, đã ghi ticket `AUTH-T02` riêng. |
| 10 | Quyền xem module A nhưng truy cập được loại chứng từ khác | Đã kiểm chứng bằng test thật: treasurer (cash.view/bank.view, không có jv.view) không đọc được PK1 qua bất kỳ route nào (kể cả `/print`) sau khi sửa. |
| 11 | Tham số URL/body/query đổi để né quyền | Không còn — `requireVoucherPermission` áp dụng cho mọi route dùng `:type`, kể cả `/print/:type/:id` sau khi thêm guard; không có route nào nhận `type` qua body/query thay vì URL để né. |
| 12 | Permission kiểm tra sau khi dữ liệu đã đọc/ghi | Không có — mọi middleware chạy trước handler trong chuỗi Express (`app.get(path, authenticateToken, requirePermission(...), handler)`), không có route nào gọi service trước khi qua middleware. |
| 13 | Catch lỗi permission rồi tiếp tục xử lý | Không có — cả 2 middleware `return` ngay khi từ chối, không có try/catch nào nuốt lỗi phân quyền. |
| 14 | Giá trị null/undefined/chuỗi rỗng dẫn tới quyền mặc định | Đã kiểm tra: `(req.params.type || '').toUpperCase()` với chuỗi rỗng → không khớp bất kỳ nhánh nào → rơi vào `else` → 400 (không có quyền mặc định). |
| 15 | Route alias/route cũ không có guard như route mới | `/unc/:id/print` (route "cũ", riêng cho UNC) đã có `requirePermission('bank.view')` từ trước — kiểm chứng bằng test AUTH-T01 mục 6, không lệch với route mới. |

---

## 4. Phát hiện phụ — không sửa trong AUTH-T01, ghi ticket riêng

### AUTH-T02 — Không có scope theo ma_dvcs/chi nhánh trong toàn bộ mô hình phân quyền (P1)

JWT payload (`src/controllers/authController.js`) chỉ mang `userId/username/role/roleName/permissions` — không có `ma_dvcs`. Toàn bộ `role_permissions` là quyền toàn cục (global), không phân biệt chi nhánh. Với định hướng nghiệp vụ đa chi nhánh (xem `docs/architecture/lo_trinh_erp_detmay.md`), một user có `cash.view` sẽ xem được phiếu thu/chi của **mọi** đơn vị (`ma_dvcs`), không riêng đơn vị được giao. Đây là đặc điểm kiến trúc từ đầu dự án, không phải regression mới phát sinh — **không tự sửa** vì cần quyết định thiết kế (thêm cột `ma_dvcs` vào bảng phân quyền hay lọc theo user-branch mapping riêng) và ảnh hưởng rộng tới toàn bộ API — ghi ticket riêng theo đúng yêu cầu mục 6 của ticket AUTH-T01.

### AUTH-T03 — Không có revocation tức thời cho JWT khi khóa tài khoản (P2, đã giảm thiểu một phần)

JWT là stateless (không session store) — khi admin khóa 1 tài khoản, token đã phát hành trước đó **vẫn hợp lệ tới khi hết hạn tự nhiên (8h)** vì `authenticateToken` chỉ verify chữ ký/hạn, không tra DB mỗi request. Đã giảm thiểu bằng cách thêm kiểm tra `users.status` vào `refreshMe()` (gọi ở mọi lần khởi động app) — thu hẹp cửa sổ rủi ro xuống còn tối đa 8h kể từ lần refresh gần nhất thay vì không giới hạn. Giải pháp triệt để (tra `users.status` ở MỌI request qua `authenticateToken`, hoặc bảng blacklist token) là đổi kiến trúc lớn hơn (đánh đổi hiệu năng: thêm 1 query DB mỗi request, hoặc thêm bảng mới) — không tự mở rộng, ghi ticket riêng.

---

## 5. Nguồn dữ liệu

Sinh từ đọc trực tiếp `src/middlewares/authMiddleware.js` (toàn bộ) và `server.js` (toàn bộ ~356 dòng, mọi route `app.get/post/put/delete`). Test thật xác nhận tại `src/config/testAuthT01PermissionFailClosed.js` — chạy `npm test` để tái kiểm tra bất kỳ lúc nào.
