# MiniERP — Trạng thái Dự án

> **Cập nhật:** 2026-07-05 (Rà soát toàn hệ thống — xem `docs/project-audit/`; BANK-MASTER + BANK-UNC mới) | **Môi trường dev:** `MinERP_DEV` | **Server:** Node.js + Express + SQL Server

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
| BHXH & Công đoàn — mức đóng, tính BH, đối chiếu | `GET/POST /api/v1/insurance/*` | `insuranceService.js` | ✅ |

> Chứng từ sổ cái: `LG1` (lương), `BH1` (bảo hiểm).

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
> Còn thiếu: đối chiếu với sao kê ngân hàng (BANK-STMT/BANK-RECON — kế hoạch GĐ2 tiếp theo, chờ duyệt).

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
