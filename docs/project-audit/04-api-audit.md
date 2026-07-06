# 04 — Rà soát API Backend

Ngày lập: 2026-07-05. Nguồn: `server.js` (working tree sau khi nối route company settings).
Tất cả endpoint (trừ login/health) yêu cầu JWT (`authenticateToken`); quyền ghi ở cột Quyền.
Admin role bypass mọi permission check (theo quyết định 2026-07-04).

## 1. Danh mục endpoint (theo nhóm)

| Nhóm | Endpoint | Quyền | Trạng thái |
| ------ | ---------- | ------- | ----------- |
| Auth | POST `/auth/login`; GET `/auth/me` | — / token | DONE (test PASS) |
| Dashboard | GET `/dashboard/metrics` | dashboard.view | DONE |
| Danh mục | GET `/accounts`, `/accounts/:tk` | accounts.view | DONE |
| | GET/POST `/partners`, GET `/partners/:ma` | partners.view/create | DONE |
| | GET `/serials`, `/branches` | token | DONE |
| Chứng từ | GET/POST/PUT/DELETE `/vouchers/:type(/:id)` | theo loại CT (view/write/delete) | DONE (PK1/PT1/PC1/BC1/BN1) |
| | POST `/vouchers/:type/:id/post` `/unpost` | approve/cancel | DONE — kiểm tra khóa kỳ |
| | GET `/print/:type/:id` | token (query cho popup) | DONE — xem OBS-001 |
| Báo cáo sổ | GET `/reports/trial-balance`, `/account-ledger`, `/general-journal` | reports.view | DONE |
| BCTC | GET `/reports/tt200/balance-sheet`, `/income-statement` | reports.view | DONE (kỳ ≤2025) |
| | GET `/reports/fs` (B01/B02/B03, đa khung TT99/TT200) | reports.view | DONE |
| | GET `/reports/fx-revalue` | admin.view | DONE |
| | GET `/reports/audit-logs` | admin.view | DONE |
| Xuất Excel | GET `/export/fs`, `/export/tb` | reports.view | DONE — test 200 OK cả B01/B02/B03 + CĐPS (2026-07-05) |
| TSCĐ | 9 endpoint `/fa/*` (assets, import, movements, depreciation compute/preview/post/unpost/schedule, reconcile) | assets.view/manage | DONE |
| CCDC | 9 endpoint `/tools/*` (tương tự TSCĐ) | assets.view/manage | DONE |
| Lương | 12 endpoint `/hr/*`, `/payroll/*` (employees, attendance, runs compute/approve/post/unpost, payslip) | payroll.view/manage | DONE |
| BHXH | 7 endpoint `/insurance/*` (rules, runs compute/post/unpost, reconcile) | insurance.view/manage | DONE |
| Người dùng | 6 endpoint `/users`, `/roles` | admin.manage | DONE |
| Tiền tệ | 4 endpoint `/currencies`, 5 endpoint `/exchange-rates` | admin.view | DONE — ⚠ mutation nên nâng lên admin.manage |
| Kỳ kế toán | GET `/periods`, `/periods/check`; POST `/periods/:id/lock`, `/unlock` | admin.view / admin.manage | DONE |
| Kết chuyển | GET `/closing/:periodId/preview`; POST `/execute`, `/reverse` | admin.view / admin.manage | DONE |
| Thiết lập DN | GET/PUT `/company/settings` | admin.view / admin.manage | DONE — nối route + test GET/PUT 2026-07-05 |
| Health | GET `/health` | — | DONE |

## 2. Phát hiện

| Mã | Phát hiện | Đề xuất |
| ---- | ----------- | --------- |
| API-001 | Mutation currencies/exchange-rates chỉ yêu cầu `admin.view` | Nâng lên `admin.manage` (đổi 7 dòng server.js — không ảnh hưởng admin) |
| API-002 (OBS-001) | `authenticateToken` nhận token qua `req.query.token` (dùng cho print/export popup) — token lộ trong URL | Chuyển popup sang cookie ngắn hạn hoặc POST + blob; xử lý trong GĐ1 kế hoạch |
| API-003 | Chưa có endpoint cho: UNC, sao kê ngân hàng, đối chiếu, công nợ (aging/đối chiếu), kho, thuế, ngân sách | Theo backlog 07 |
| API-004 | `package.json` chưa có `npm test` gộp 4 bộ test | Thêm script `test` chạy tuần tự 4 file (không cần thư viện mới) |

## 3. Khoảng trống API theo phân hệ menu

Menu có 16 phân hệ; API mới phủ: Tổng quan, Quỹ tiền mặt (một phần — PT1/PC1), Ngân hàng (một phần — BC1/BN1),
Kế toán tổng hợp, Tiền lương, BHXH, TSCĐ, CCDC, Báo cáo, Thiết lập (một phần), Người dùng.

**Chưa có API:** Công nợ AR/AP (tuổi nợ, bù trừ, đối chiếu, xác nhận), Kho & HTK, Chi phí & giá vốn,
Thuế, Ngân sách, UNC/sao kê/đối chiếu ngân hàng, hóa đơn điện tử, quy trình phê duyệt, mẫu in cấu hình.
Chi tiết phạm vi từng nhóm: 06-gap-analysis.md và 07-implementation-plan.md.
