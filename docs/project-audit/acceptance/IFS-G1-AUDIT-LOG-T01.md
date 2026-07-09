# Biên bản nghiệm thu — IFS-G1-AUDIT-LOG-T01

**Ngày:** 2026-07-09
**Trạng thái:** ✅ DONE
**Bối cảnh:** Giai đoạn 1 (lõi kế toán dùng chung) — audit log tập trung cho vòng đời chứng từ
PK1/PT1/PC1/BC1/BN1/UNC.

## 1. Hiện trạng khảo sát (đính chính giả định ban đầu của ticket)

Yêu cầu gốc giả định audit log "rải rác từng module, cần xây dựng service dùng chung". Đọc trực
tiếp `src/utils/logger.js` + toàn bộ controller + bảng `audit_logs` (10.349 dòng thật) xác nhận
**thực tế khác đáng kể**:

- **Đã có sẵn 1 service tập trung** — `logAudit()` (`src/utils/logger.js`), được gọi từ **~20
  controller khác nhau**, không hề rải rác kiểu mỗi module tự viết INSERT riêng.
- Route đọc audit log (`GET /reports/audit-logs`, quyền `admin.view`) đã tồn tại; **không có route
  sửa/xóa** audit log qua API — đúng yêu cầu "không cho sửa/xóa qua UI thông thường" từ trước.
- Toàn bộ lời gọi `logAudit()` đặt SAU khi thao tác DB thành công, TRƯỚC khi trả response thành
  công — permission 403 (chặn ở middleware, trước khi vào controller) và lỗi nghiệp vụ 400/404/500
  (return sớm, trước dòng `logAudit()`) đều **không** tạo ra log giả.

**3 lỗ hổng thật, cụ thể** (không phải "thiếu toàn bộ"):

1. **Bug độ chính xác**: `postVoucher()`/`batchPostVouchers()` hard-code `old_values={status:'0'}`
   — sai khi ghi sổ từ "Đã duyệt" (status `3`, hợp lệ từ `IFS-G1-VOUCHER-LIFECYCLE-T01`).
2. **UNC không log old_values** — `putUpdateUnc`/mọi transition/post/unpost đều truyền `null` làm
   old_values, dù `uncService.js` đã tự fetch header cũ nội bộ trước khi ghi (chỉ chưa trả về cho
   controller dùng).
3. **Thiếu 2 cột**: `user_agent`, `note` — bảng `audit_logs` gốc chỉ có 8 cột.

## 2. Quyết định đã duyệt (qua `AskUserQuestion`)

1. Thêm cả 2 cột `user_agent NVARCHAR(500) NULL` + `note NVARCHAR(500) NULL` (migration 029).
2. **Mở rộng `logAudit()` hiện có** (thêm 2 tham số tùy chọn ở cuối) thay vì viết lại toàn bộ
   ~100 chỗ gọi sang dạng `auditLogService.record({...})` — giữ nguyên vocabulary/tên hàm đã dùng
   nhất quán toàn hệ thống, giảm rủi ro hồi quy.

## 3. Migration 029 (đã chạy trên `MinERP_DEV`)

`scripts/migrations/029_audit_log_fields_{up,down}.sql` — idempotent (`IF NOT EXISTS` theo
`sys.columns`), thêm `user_agent`/`note` vào `audit_logs`. Down script cảnh báo mất dữ liệu 2 cột
này khi rollback (không ảnh hưởng 8 cột gốc).

## 4. Code đã sửa

### `src/utils/logger.js`

`logAudit()` thêm 2 tham số tùy chọn cuối cùng: `userAgent = null, note = null` — **tương thích
ngược hoàn toàn**, ~100 chỗ gọi cũ không cần sửa, vẫn hoạt động đúng như trước.

### `src/controllers/voucherController.js`

- Sửa bug hard-code: `postVoucher`/`batchPostVouchers`/`unpostVoucher` nay dùng `header.status`
  THẬT (không còn `'0'`/`'2'` cố định).
- Mở rộng `SELECT` để có `so_ct` ở mọi điểm log (`loadVoucherHeader()`, `deleteVoucher`,
  `unpostVoucher`) — mọi log submit/approve/return-to-draft/post/unpost/cancel nay đều có `so_ct`
  trong old/new values (trước đây chỉ CREATE/UPDATE có).
- `updateVoucher`/`deleteVoucher`: đổi `SELECT status, user_id, ngay_ct` → `SELECT *` — log
  UPDATE/DELETE nay có đủ dữ liệu cũ thật (số tiền, diễn giải...), không chỉ 3-4 cột trạng thái.
  **Phát hiện qua chính test mới viết** (không phải khảo sát ban đầu): log UPDATE trước đây chỉ
  ghi `{status, user_id, ngay_ct}` làm old_values — hoàn toàn thiếu `t_tien`/`dien_giai` nên
  không thể đối chiếu "trước khi sửa là gì" cho đúng nghĩa đen yêu cầu của ticket.
- Toàn bộ 9 lời gọi `logAudit()` trong file này nay truyền thêm `req.get('user-agent')`.

### `src/services/uncService.js` + `src/controllers/uncController.js`

`updateUnc()`/`deleteUnc()`/`transitionUnc()`/`postUnc()`/`unpostUnc()` trả kèm dữ liệu cũ đã tự
fetch sẵn (`oldHeader`/`deletedHeader`/`oldStatus`) — controller dùng lại để log old_values thật,
không cần truy vấn thêm. Toàn bộ lời gọi `logAudit()` trong `uncController.js` nay truyền thêm
`req.get('user-agent')`.

### Frontend — không đổi

Không có yêu cầu UI mới cho ticket này (chỉ backend + hạ tầng log).

## 5. Test — `src/config/testAuditLog.js` (mới, 39/39 PASS)

Gọi thẳng API REST bằng user thật (`admin`/`thuquy`=treasurer):

- **PK1 đủ vòng đời** (create→update→submit→approve→return-to-draft→submit→approve→post→
  unpost→delete-thành-"Đã hủy") — đối chiếu từng bước trực tiếp bảng `audit_logs`: đúng 8 action
  (CREATE/UPDATE/SUBMIT/APPROVE/RETURN_TO_DRAFT/POST/UNPOST/CANCEL), đúng `user_id`, đúng
  `so_ct`, có `created_at`, old/new values đúng cả trạng thái lẫn số tiền thật (xác nhận bug
  hard-code đã sửa: log POST ghi đúng old status "0" từ Nháp, không còn giả định sai).
- **Không ghi log khi bị chặn**: treasurer (không có `jv.create`) bị 403 khi tạo PK1 → đếm
  `audit_logs` trước/sau bằng nhau; ghi sổ chứng từ "Đã hủy" (lỗi nghiệp vụ 400) → không phát
  sinh log POST giả.
- **UNC**: xác nhận `old_values` không còn `null` cho UPDATE/SUBMIT (đã sửa gap).
- Dọn dẹp toàn bộ dữ liệu test qua SQL trực tiếp, xác nhận DB sạch.

**39/39 PASS.**

## 6. `npm test` toàn bộ

**42 bộ** (thêm `testAuditLog.js`) — segment trước và sau điểm crash libuv quen thuộc (dòng
`Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)`, đã ghi nhận từ trước là hiện tượng
libuv/Windows không liên quan code) đều **PASS 100%** khi chạy tách đoạn.

**Phát hiện phụ, KHÔNG thuộc phạm vi ticket này** (ghi backlog, không tự sửa): trong lúc chạy lại
`testLimitTruncationAudit.js` phát hiện 1 FAIL thật (mục 4-C: "Tập hợp chứng từ thu được từ nhiều
trang nhỏ giống hệt tập hợp từ 1 lần tải lớn"). **Đã xác minh bằng `git stash`** — tái hiện được
trên đúng code đã commit trước ticket này (chưa có bất kỳ thay đổi nào của `IFS-G1-AUDIT-LOG-T01`)
→ xác nhận đây là lỗi tồn tại từ trước, không liên quan đến audit log. Nghi vấn kỹ thuật: `ORDER BY
ngay_ct DESC, so_ct DESC` trong `getVouchers()` (`voucherController.js`) không đảm bảo thứ tự ổn
định tuyệt đối khi có nhiều dòng trùng cả `ngay_ct` lẫn `so_ct`, khiến phân trang OFFSET/FETCH qua
nhiều lần gọi API riêng biệt có thể trả về tập hợp khác nhau dù tổng số dòng khớp. Ghi ticket mới
`ACC-PAGINATION-TIEBREAK-T01` (P2) vào backlog.

**Sự cố tự phát hiện trong lúc test**: một lần chạy `testAuditLog.js` sớm (trước khi sửa payload
UNC dùng sai `tk_no='331'` — TK tổng hợp bị từ chối đúng nghiệp vụ) bị crash giữa chừng, để sót 1
chứng từ PK1 test (`APK10079313`, `so_ct='AL-PK1-01'`, status "Đã hủy") trong `ph11` — đã dọn qua
SQL trực tiếp, xác nhận 0 dòng còn sót trước khi kết luận nghiệm thu.

## 7. File đã thay đổi

**Migration:** `scripts/migrations/029_audit_log_fields_{up,down}.sql`

**Code:** `src/utils/logger.js`, `src/controllers/voucherController.js`,
`src/services/uncService.js`, `src/controllers/uncController.js`

**Test:** `src/config/testAuditLog.js` (mới), `package.json` (42 bộ)

**Tài liệu:** tài liệu này (mới), `docs/database/MIGRATION-REGISTRY.md`,
`docs/project-audit/ACTIVE-BACKLOG.md`, `docs/project-audit/CHECKPOINT.md`

## 8. Kết luận

Audit log tập trung cho PK1/PT1/PC1/BC1/BN1/UNC đã đủ: create/update/delete/submit/approve/
return-to-draft(reject)/post/unpost/cancel đều có log, đúng user, đúng mã chứng từ, có old/new
value đủ để đối chiếu số tiền/trạng thái thay đổi, không ghi log khi bị chặn quyền hoặc lỗi
nghiệp vụ, không có route sửa/xóa log qua UI. Bổ sung `user_agent`/`note` cho ngữ cảnh đầy đủ hơn.
`export`/`print` log — theo đúng phạm vi người phụ trách xác nhận, để dành cho
`IFS-G1-EXPORT-PRINT-FOUNDATION-T01`.

**Tiếp theo theo đúng thứ tự đã chốt:** `IFS-G1-EXPORT-PRINT-FOUNDATION-T01` (hạ tầng export/in
dùng chung).
