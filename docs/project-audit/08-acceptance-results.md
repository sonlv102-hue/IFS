# 08 — Kết quả nghiệm thu (Acceptance Results)

Sổ theo dõi nghiệm thu — mỗi đợt làm việc bổ sung một mục. Trạng thái đồng bộ với `FEATURE_REGISTRY` (public/app.js).

## Đợt 2026-07-05 — Rà soát toàn hệ thống + sửa lỗi nền tảng

### Bảng tiến độ

| Mã | Phân hệ | Chức năng | Trước rà soát | Công việc đã làm | Còn thiếu | Trạng thái | Test |
|----|---------|-----------|---------------|------------------|-----------|-----------|------|
| SYS-001 | Nền tảng | Backup + đường cơ sở | Chưa có baseline audit | Backup COPY_ONLY MinERP_DEV; ghi commit/migration | — | DONE | Backup verify OK |
| SYS-002 | Nền tảng | Bộ test hiện có | 4 file test rời | Chạy cả 4 — PASS toàn bộ | Gộp `npm test` (G1-05) | DONE | 4/4 PASS |
| SYS-003 | Nền tảng | Feature Registry | Badge "Sắp có" hard-code, sai với view đã xong | `FEATURE_REGISTRY` tập trung + badge/placeholder theo trạng thái | Đồng bộ khi nghiệm thu mới | DONE | Syntax check + soát tay |
| BANK-001 | Ngân hàng | Báo Có (BC1) | Nhãn "Báo Nợ" (chéo), không mở được từ menu | Sửa nhãn + truyền voucherType xuyên suốt | Mẫu in S08 riêng | DONE | API vouchers BC1 OK |
| BANK-002 | Ngân hàng | Báo Nợ (BN1) | Nhãn "Báo Có / UNC" (chéo + gộp sai nghiệp vụ) | Sửa nhãn, tách UNC thành mục riêng | UNC (backlog BANK-UNC) | DONE | API vouchers BN1 OK |
| CASH-001 | Quỹ tiền mặt | Phiếu thu (PT1) | Menu mở nhầm danh sách PC1 | voucherType truyền đúng | Thu khác/chi khác | DONE | API vouchers PT1 OK |
| GL-001 | Tổng quan | Luồng kế toán thực tế | View viết xong nhưng menu ra trang "Sắp có" (dead code) | Thêm nhánh điều hướng `accounting-flow` | — | DONE | Soát tay điều hướng |
| SET-001 | Thiết lập | Thiết lập doanh nghiệp | Frontend + controller có, route chưa nối → trang lỗi | Nối GET/PUT `/api/v1/company/settings` (admin.view/admin.manage) | Migration 009 hợp thức hóa bảng (chờ duyệt) | DONE* | GET 18 keys, PUT OK |
| RPT-001 | Báo cáo | Xuất Excel BCTC B01/B02/B03 | Code mới chưa kiểm chứng | Test cả 3 báo cáo qua API | Header/chữ ký lấy từ company_settings cần UAT bằng mắt | DONE* | HTTP 200, file 9–13KB |
| RPT-002 | Báo cáo | Xuất Excel CĐPS | Code mới chưa kiểm chứng | Test API | — | DONE* | HTTP 200, file 17KB |

`DONE*` = đạt về kỹ thuật, chờ UAT nghiệp vụ của người phụ trách (mở file Excel kiểm tra mẫu biểu, số liệu đối chiếu với màn hình).

### File đã sửa trong đợt này

| File | Nội dung |
|------|----------|
| `server.js` | Nối route company settings (import + GET/PUT); gỡ 1 lần trùng import/route do phiên song song |
| `public/app.js` | FEATURE_REGISTRY + getFeatureStatus; sửa nhãn Báo Nợ/Báo Có; voucherType xuyên suốt (menu, ghim); nhánh accounting-flow; trang giữ chỗ theo trạng thái, bỏ "Sắp ra mắt"/"Phase 2/3" |
| `docs/project-audit/01…08` | Bộ tài liệu audit này |

### Migration đã thêm: không (đúng quy trình — thay đổi schema chờ duyệt: 009 company_settings, 010–012 ngân hàng).

### Quyền đã thêm: không (dùng quyền hiện có bank.view / admin.view / admin.manage).

### Rủi ro còn lại

1. Có phiên làm việc song song trên cùng working tree — cần commit sớm để tránh dẫm chân.
2. Token qua query string cho print/export (API-002) — kế hoạch G1-04.
3. 188 menu item TODO vẫn hiện với người dùng — cân nhắc UI-002.
4. `company_settings` chưa có migration (G1-02).

## (Các đợt sau bổ sung tại đây)
