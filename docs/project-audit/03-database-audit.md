# 03 — Rà soát Database (MinERP_DEV)

Ngày lập: 2026-07-05. Bằng chứng: truy vấn `sys.tables`/`sys.partitions` trên `MinERP_DEV` ngày 2026-07-05.

## 1. Nguyên tắc đang áp dụng (xác nhận tuân thủ)

- Mọi thay đổi schema qua migration có rollback (001–008) — **ngoại lệ:** `company_settings` chưa có migration (OBS-003).
- DB gốc `MinERP` chỉ đọc; mọi phát triển trên `MinERP_DEV`. Cặp `MiniERP`/`MiniERP_DEV` là bản cũ, không dùng.
- Cột tham chiếu người dùng ở bảng mới dùng `VARCHAR(64)` chứa username (vì `users.id` là GUID).
- Bút toán các phân hệ đi qua Posting Engine (`posting_rules` + `acc_events`), không ghi `ct00` trực tiếp.

## 2. Bảng mới của hệ thống (34 bảng) — số dòng tại 2026-07-05

| Nhóm | Bảng | Dòng | Ghi chú |
| ------ | ------ | ------ | --------- |
| Auth/RBAC | users | 6 | id GUID |
| | roles | 4 | admin bypass toàn quyền |
| | permissions | 25 | |
| | role_permissions | 70 | |
| | user_roles | 6 | |
| | audit_logs | 197+ | ghi mọi thao tác |
| Posting Engine | posting_rules | 11 | rule theo event_type |
| | acc_events | 13 | liên kết chứng từ nguồn |
| Báo cáo TT99 | report_frameworks | 2 | TT200 + TT99 |
| | report_templates | 9 | B01/B02/B03 + giữa niên độ |
| | report_lines | 386 | |
| | report_cashflow_rules | 60 | |
| TSCĐ | fa_assets | 4 | |
| | fa_books | 8 | |
| | fa_dep_schedules | 7 | |
| | fa_movements | 6 | |
| CCDC | tool_items | 4 | |
| | tool_alloc_schedules | 3 | |
| | tool_movements | 2 | |
| Lương | hr_employees | 9 | |
| | hr_attendance | 18 | |
| | hr_attendance_codes | 10 | |
| | pr_components | 6 | |
| | pr_runs | 1 | |
| | pr_run_lines | 5 | |
| BHXH | ins_rule_versions | 7 | mức đóng theo phiên bản hiệu lực |
| | ins_expense_map | 24 | |
| | ins_runs | 1 | |
| | ins_run_lines | 14 | |
| Tiền tệ | currencies | 10 | |
| | exchange_rates | 9 | |
| Kỳ kế toán | accounting_periods | 48 | |
| | period_unlock_log | 0 | |
| Thiết lập | company_settings | 18 | **chưa có migration — cần 009** |

## 3. Bảng gốc đang được hệ thống mới đọc/ghi

| Bảng | Vai trò | Đọc/Ghi |
| ------ | --------- | --------- |
| `ct00` | Sổ cái (ledger) | Ghi khi ghi sổ chứng từ (qua voucherService/postingEngine), đọc mọi báo cáo |
| `dmtk` | Danh mục tài khoản (628 TK) | Đọc; sửa qua API accounts |
| `dmkh` | Danh mục đối tác (1.869) | Đọc/ghi qua API partners |
| `cdtk` | Số dư đầu năm theo TK | Đọc (CĐPS, BCTC) |
| `dmdvcs` | Đơn vị cơ sở | Đọc (lọc chi nhánh) |
| Bảng header/detail chứng từ (theo `ma_ct`) | PK1/PT1/PC1/BC1/BN1 | CRUD + ghi sổ |

Khối lượng ct00 hiện tại (DEV): PK1 40.838, BN1 17.555, BC1 4.563, PC1 2.669, PK3 1.895, PT1 117, TL1 2 chứng từ.

## 4. Khoảng trống dữ liệu theo nghiệp vụ còn thiếu

| Nghiệp vụ | Bảng cần có | Hiện trạng |
| ----------- | ------------- | ----------- |
| Ủy nhiệm chi (UNC) | bảng UNC (header/detail), liên kết chứng từ nguồn | Chưa có — đề xuất migration 009 (chờ duyệt) |
| Sao kê ngân hàng | bank_statements, bank_statement_lines | Chưa có |
| Đối chiếu sao kê | bank_recon_links (n-n giữa dòng sao kê và chứng từ) | Chưa có |
| Danh mục TK ngân hàng của DN | dm TK ngân hàng riêng (số TK, ngân hàng, hạn mức) | Một phần trong company_settings (banking) — chưa đủ cho đa tài khoản |
| Thuế TNCN | bảng thuế suất lũy tiến + khoản khấu trừ cấu hình | Chưa có (đã ghi PROJECT_STATUS) |
| Ngân sách | budget_* | Chưa có |
| Kho/Giá thành/Mua/Bán | thuộc Blueprint ERP dệt-may | Chưa thiết kế — cần khảo sát nghiệp vụ trước (rule: không suy đoán từ tên bảng) |

## 5. Kiểm tra an toàn

- Backup COPY_ONLY trước rà soát: `Database/MinERP_DEV_20260705_audit_baseline.bak` ✅
- Không có thao tác ALTER/DROP nào thực hiện trong đợt rà soát này ✅
- Kiểu tiền: các bảng mới dùng `DECIMAL/NUMERIC` (kiểm tra migration 004–006), không dùng float ✅
