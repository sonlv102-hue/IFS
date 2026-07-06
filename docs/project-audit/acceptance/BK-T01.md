# Biên bản Nghiệm thu — BK-T01: Chạy migration DB phân hệ Ngân hàng

Ngày nghiệm thu: 2026-07-05
Kết quả: **✅ DONE**

---

## 1. Thông tin Ticket

| Thuộc tính | Giá trị |
| --- | --- |
| Mã ticket | BK-T01 |
| Ưu tiên | P0 |
| Phạm vi | Chạy migration tạo 3 bảng phân hệ Ngân hàng trên DB, thêm permission và posting rules |
| Migration | `010_bank_accounts_up.sql`, `011_unc_up.sql` |
| Ước lượng | S |

---

## 2. Ma trận Tiêu chí Nghiệm thu

| # | Tiêu chí | Áp dụng | Kết quả | Ghi chú |
| --- | --- | --- | --- | --- |
| 1 | Luồng tạo mới | ⬜ N/A | — | Ticket migration, không có UI CRUD |
| 2 | Luồng sửa | ⬜ N/A | — | |
| 3 | Luồng xóa / hủy | ⬜ N/A | — | |
| 4 | Luồng duyệt | ⬜ N/A | — | |
| 5 | Luồng ghi sổ | ⬜ N/A | — | |
| 6 | Luồng hủy ghi sổ | ⬜ N/A | — | |
| 7 | Validation | ✅ PASS | 3/3 | CHECK constraint: so_tien>0, status hợp lệ, ref_type hợp lệ, ref_amount>0 |
| 8 | Permission | ✅ PASS | 1/1 | `bank.manage` tồn tại trong bảng permissions |
| 9 | Dữ liệu database | ✅ PASS | 19/19 | 3 bảng, đủ cột, PK, FK, UNIQUE, CHECK, indexes, defaults, CASCADE DELETE, posting rules |
| 10 | Bút toán | ✅ PASS | 6/6 | Posting rules UNC_PAID và BANK_FEE đúng dr/cr prefixes, status active |
| 11 | Audit log | ⬜ N/A | — | Migration không ghi audit log |
| 12 | Trạng thái giao diện | ⬜ N/A | — | |
| 13 | Empty state | ⬜ N/A | — | |
| 14 | Error state | ⬜ N/A | — | |
| 15 | Dữ liệu trùng | ✅ PASS | 4/4 | UNIQUE(account_no, bank_name), UNIQUE(so_unc), UNIQUE(unc_id, ref_type, ref_no) |

---

## 3. Test đã chạy

### 3.1. Test Schema (testBankMigration.js)

```
Lệnh:  node src/config/testBankMigration.js
Kết quả: 16/16 PASS
```

| # | Test case | Kết quả |
| --- | --- | --- |
| 1 | dm_bank_accounts tồn tại | ✅ |
| 2 | bank_payment_orders tồn tại | ✅ |
| 3 | bank_payment_order_refs tồn tại | ✅ |
| 4 | dm_bank_accounts có 15 cột | ✅ |
| 5 | bank_payment_orders có 26 cột | ✅ |
| 6 | bank_payment_order_refs có 6 cột | ✅ |
| 7 | PK trên dm_bank_accounts | ✅ |
| 8 | UNIQUE constraint UQ_dmba_account | ✅ |
| 9 | FK bank_payment_orders → dm_bank_accounts | ✅ |
| 10 | FK bank_payment_order_refs → bank_payment_orders | ✅ |
| 11 | CHECK constraints trên bank_payment_orders (2) | ✅ |
| 12 | Permission bank.manage tồn tại | ✅ |
| 13 | Posting rule UNC_PAID tồn tại | ✅ |
| 14 | Posting rule BANK_FEE tồn tại | ✅ |
| 15 | Indexes trên 3 bảng (12 index) | ✅ |
| 16 | Idempotent — chạy lại không lỗi | ✅ |

### 3.2. Test Nghiệm thu (testBankMigrationAcceptance.js)

```
Lệnh:  node src/config/testBankMigrationAcceptance.js
Kết quả: 27/27 PASS
```

| # | Test case | Kết quả |
| --- | --- | --- |
| TC9-1 | Insert dm_bank_accounts + verify defaults (6 asserts) | ✅ |
| TC15-1 | Trùng (account_no, bank_name) → UNIQUE reject | ✅ |
| TC15-2 | Cùng account_no khác bank_name → chấp nhận | ✅ |
| TC9-2 | Insert UNC hợp lệ + verify defaults (4 asserts) | ✅ |
| TC9-3 | Trùng so_unc → UNIQUE reject | ✅ |
| TC7-1 | so_tien ≤ 0 → CHECK reject | ✅ |
| TC7-2 | status không hợp lệ → CHECK reject | ✅ |
| TC7-3 | bank_account_id không tồn tại → FK reject | ✅ |
| TC9-4 | Insert ref hợp lệ | ✅ |
| TC9-5 | Trùng (unc_id, ref_type, ref_no) → UNIQUE reject | ✅ |
| TC9-6 | ref_type không hợp lệ → CHECK reject | ✅ |
| TC9-7 | ref_amount ≤ 0 → CHECK reject | ✅ |
| TC9-8 | CASCADE DELETE: xóa UNC → refs bị xóa | ✅ |
| TC9-9..14 | Posting rules content (6 asserts) | ✅ |

---

## 4. Lỗi phát hiện trong quá trình nghiệm thu

Không phát hiện lỗi.

---

## 5. Danh sách file liên quan

| File | Hành động |
| --- | --- |
| `scripts/migrations/010_bank_accounts_up.sql` | Đã chạy (không sửa) |
| `scripts/migrations/011_unc_up.sql` | Đã chạy (không sửa) |
| `scripts/run_migration.js` | Tạo mới — migration runner |
| `src/config/testBankMigration.js` | Tạo mới — 16 test schema |
| `src/config/testBankMigrationAcceptance.js` | Tạo mới — 27 test nghiệm thu |
| `docs/project-audit/plans/ngan-hang-plan.md` | Cập nhật — BK-T01 DONE |
| `docs/project-audit/modules/ngan-hang.md` | Cập nhật — vấn đề #2 đã giải quyết |
| `docs/project-audit/CHECKPOINT.md` | Cập nhật — thêm mục 6 |

---

## 6. Kết luận

> [!IMPORTANT]
> **BK-T01 đạt toàn bộ tiêu chí nghiệm thu áp dụng.**
>
> - Tổng test: **43/43 PASS** (16 schema + 27 acceptance)
> - Schema đầy đủ: PK, FK, UNIQUE, CHECK, indexes, defaults
> - Idempotent: chạy lại migration không gây lỗi
> - Constraint enforcement: tất cả constraint hoạt động đúng
> - Dữ liệu test đã được cleanup sau nghiệm thu

**Trạng thái: ✅ DONE.**
