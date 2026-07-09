# Biên bản nghiệm thu — IFS-TT99-ACCOUNT-FOUNDATION-T01

**Ngày:** 2026-07-09
**Bối cảnh:** Ticket con của `IFS-TT99-REBUILD-ROADMAP-T01` — nền tảng hệ thống tài khoản theo
Thông tư 99/2025/TT-BTC. Người phụ trách chọn **Phương án A** (giữ nền `dmtk`, bổ sung metadata,
không rebuild), duyệt 5 quyết định thiết kế trước khi code, và duyệt riêng gói dry-run trước khi
chạy migration thật trên `MinERP_DEV`.

## 1. Phạm vi đã duyệt

1. Migration `030` thêm 3 cột `dmtk`: `is_posting_account`, `normal_balance`, `tt99_source`.
2. Script seed đọc trực tiếp `TT99.xlsx`, insert 16 tài khoản còn thiếu, backfill metadata cho
   toàn bộ 644 dòng.
3. Hàm dùng chung `checkPostingAccount()` (`postingEngine.js`), refactor 5 service trùng lặp
   logic kiểm tra tài khoản cha.
4. **Không** trong phạm vi: `account_type`, UI/sidebar, báo cáo tài chính, module mua/bán/kho,
   rebuild database.

## 2. Bảng đọc / bảng ghi

| Loại | Bảng/file |
| --- | --- |
| Đọc | `TT99.xlsx` (sheet `Detail`, 184 dòng), `dmtk` (628 dòng ban đầu) |
| Ghi | `dmtk` (thêm 3 cột + 16 dòng mới + backfill metadata toàn bộ) |
| Không đổi | `ten_tk`/`tk_me`/`bac_tk`/mọi cột khác của 628 dòng đã tồn tại trước |

## 3. Quy trình đã thực hiện (đúng thứ tự đã duyệt)

1. **Dry-run** (`node scripts/migrations/030_dmtk_tt99_metadata_seed.js --dry-run`) — chạy trong 1
   transaction bao gồm cả ADD COLUMN lẫn seed/backfill, ROLLBACK toàn bộ ở cuối. Gửi báo cáo 10
   mục cho người phụ trách, không có bất thường.
2. **Phê duyệt** — người phụ trách xác nhận "chạy đi" sau khi xem báo cáo dry-run.
3. **Backup** `MinERP_DEV` trước khi chạy thật: `BACKUP DATABASE` qua Windows Auth (sysadmin) →
   `backups/MinERP_DEV_before_030_20260709_215102.bak` (SQL Server Web Edition không hỗ trợ
   `COMPRESSION`, dùng bản backup không nén).
4. **Chạy thật** (`node scripts/migrations/030_dmtk_tt99_metadata_seed.js`) — COMMIT, báo cáo
   giống hệt dry-run, cộng `ALTER COLUMN is_posting_account BIT NOT NULL` sau khi xác nhận 0 NULL.
5. **Xác minh độc lập** (query riêng, ngoài script) — khớp 100% với báo cáo script.
6. **Refactor 5 service** dùng `checkPostingAccount()` dùng chung.
7. **Viết test + chạy toàn bộ `npm test`**.

## 4. Kết quả dry-run / migration thật (giống hệt nhau)

| # | Nội dung | Kết quả |
| --- | --- | --- |
| 1 | Tổng dmtk sau chạy | 644 (trước: 628) |
| 2 | TT99 đã tồn tại trước | 168 |
| 3 | TT99 insert mới | 16 |
| 4 | TT99 update metadata (chỉ `tt99_source`/`normal_balance`/`is_posting_account`) | 168 |
| 5 | `tt99_source=1` sau chạy | 184 (kỳ vọng 184) ✓ |
| 6 | `is_posting_account IS NULL` sau backfill | 0 (kỳ vọng 0) ✓ |
| 7 | `normal_balance IS NULL` sau backfill | 14 |
| 8 | Danh sách NULL | 13 TK legacy gốc trước TT99 (`161/1611/1612/417/441/461/4611/4612/466/611/6111/6112/631`) + TK `911` (chấp thuận NULL) |
| 9 | Không xác định được cha khi insert | 0 ✓ |
| 10 | TK là cha theo `tk_me` nhưng 0 con theo LIKE-prefix | 0 ✓ |
| — | Trùng mã `tk` | 0 ✓ |

16 tài khoản mới, đúng thứ tự cha trước con (tự tính, không hardcode):
`1383(cha=138), 215(root), 2151(cha=215), 21511(cha=2151), 21512(cha=2151), 215121(cha=21512),
215122(cha=21512), 2152(cha=215), 2153(cha=215), 2295(cha=229), 2414(cha=241), 332(root),
3525(cha=352), 6275(cha=627), 82111(cha=8211), 82112(cha=8211)`.

**Xác minh độc lập sau migration thật** (query riêng, ngoài script):
- `215`/`2151`/`21512` → `is_posting_account=false` (đúng, có con).
- `1383`/`215121`/`215122`/`332` → `is_posting_account=true` (đúng, không con).
- TK `911` → `normal_balance=NULL` (đúng, được chấp thuận).

## 5. Đính chính "8 file" → 5 file thật sự trùng lặp

Grep rộng ban đầu (dùng để lập acceptance criteria) khớp 8 file vì lẫn cả comment/tên biến liên
quan đến "TK tổng hợp". Grep chính xác trên đúng mẫu SQL trùng lặp
(`RTRIM(tk) <> @tk AND RTRIM(tk) LIKE`) xác nhận **chỉ 5 file thật sự trùng logic**:

| File | Trước | Sau |
| --- | --- | --- |
| `uncService.js` | Tự viết SELECT COUNT LIKE-prefix trong `assertValidPayload()` | Gọi `checkPostingAccount(pool, tkNo)` |
| `bankService.js` | Tự viết SELECT COUNT LIKE-prefix khi tạo `dm_bank_accounts` | Gọi `checkPostingAccount(pool, tkTrim)` |
| `payrollService.js` | Tự viết SELECT COUNT LIKE-prefix khi import nhân viên | Gọi `checkPostingAccount(pool, tkCp)` |
| `toolService.js` | Helper `checkTk()` tự viết query | `checkTk()` gọi `checkPostingAccount()` bên trong |
| `fixedAssetService.js` | Helper `checkTk()` tự viết query (copy từ `toolService.js`) | `checkTk()` gọi `checkPostingAccount()` bên trong |

**Loại khỏi danh sách refactor** (không trùng lặp thật): `voucherService.js` (đã gọi đúng
`validateDetailAccount()` từ trước), `fxRevalueService.js` (chỉ có comment, không có query
trùng), `postingEngine.js` (nguồn hàm gốc, không phải file cần sửa).

## 6. Test

`src/config/testAccountFoundation.js` (mới, 19/19 PASS) — gọi thẳng API, không mock:
1. Trạng thái `dmtk` sau migration (6 assertion).
2. `checkPostingAccount()`/`validateDetailAccount()` cho TK cha (`215` mới, `331` cũ) và TK lá
   (`1383` mới, `11212` cũ) (5 assertion).
3. FA (`/fa/assets/import`): từ chối `tk_ts=211` (TK cha), tạo được với `21111/21411/642111`.
4. Tool (`/tools/import`): từ chối `tk_tt=242` (TK cha), tạo được với `15311/24211/642111`.
5. Payroll (`/hr/employees/import`): từ chối `tk_cp=642` (TK cha), tạo được với `642111`.
6. Bank (`/bank-accounts`): từ chối `tk=112` (TK cha), tạo được với `11212`.

`npm test` — 43 bộ. Chỉ 1 FAIL đã biết trước, không liên quan
(`testLimitTruncationAudit.js` mục `[4][C]`, phân trang `getVouchers()` thiếu tie-breaker — đã ghi
backlog `ACC-PAGINATION-TIEBREAK-T01` từ `IFS-G1-AUDIT-LOG-T01`, xác minh lại bằng `git stash`
trong ticket đó là lỗi tồn tại từ trước, không phải do ticket này). Toàn bộ test còn lại — bao
gồm mọi test hiện có của FA/CCDC/Payroll/Bank/UNC — PASS 100%, xác nhận refactor không gây hồi quy.

DB sạch sau test (0 dữ liệu `TESTAFT*` còn sót trong `tool_items`/`hr_employees`/`fa_assets`/
`dm_bank_accounts`).

## 7. Rollback

`030_dmtk_tt99_metadata_down.sql` — xóa 3 cột metadata (mất `is_posting_account`/
`normal_balance`/`tt99_source` đã backfill, không ảnh hưởng `tk`/`ten_tk`/`tk_me`/`bac_tk` hay bất
kỳ cột gốc nào khác). **Không tự xóa 16 tài khoản đã seed** — nếu cần gỡ cả dữ liệu, phải chạy
`DELETE FROM dmtk WHERE tt99_source=1 AND tk IN (...)` trước khi DROP cột `tt99_source` (ghi rõ
trong file down.sql). Có backup đầy đủ trước migration (`backups/MinERP_DEV_before_030_*.bak`)
làm phương án khôi phục cuối cùng nếu cần.

## 8. File đã thay đổi

- `scripts/migrations/030_dmtk_tt99_metadata_up.sql`, `030_dmtk_tt99_metadata_down.sql` (mới)
- `scripts/migrations/030_dmtk_tt99_metadata_seed.js` (mới)
- `src/services/postingEngine.js` (hàm mới `checkPostingAccount()`, refactor `validateDetailAccount()`)
- `src/services/uncService.js`, `bankService.js`, `payrollService.js`, `toolService.js`, `fixedAssetService.js` (dùng helper chung)
- `src/config/testAccountFoundation.js` (mới)
- `package.json` (thêm test vào chuỗi `npm test`)
- `docs/database/MIGRATION-REGISTRY.md` (dòng 030)
- `docs/project-audit/CHECKPOINT.md` (checkpoint 46)
- `docs/PROJECT_STATUS.md`

## 9. Kết luận

Đạt đủ 14 tiêu chí nghiệm thu đã duyệt trước migration. Không có thay đổi nào ngoài phạm vi đã
chốt (không đụng `account_type`, UI, báo cáo, module khác). Sẵn sàng chuyển sang bước tiếp theo
theo roadmap đã chốt.
