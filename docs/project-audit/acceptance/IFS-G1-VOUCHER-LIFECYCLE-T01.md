# Biên bản nghiệm thu — IFS-G1-VOUCHER-LIFECYCLE-T01

**Ngày:** 2026-07-09
**Trạng thái:** ✅ DONE
**Bối cảnh:** Giai đoạn 1 (lõi kế toán dùng chung) — chuẩn hóa vòng đời chứng từ 5 trạng thái
(Nháp/Chờ duyệt/Đã duyệt/Đã ghi sổ/Đã hủy) cho PK1/PT1/PC1/BC1/BN1, thay cho mô hình 2 trạng
thái cũ (Nháp/Đã ghi sổ, không CHECK constraint).

## 1. Phạm vi đã duyệt (A/B/C)

| Quyết định | Nội dung |
| --- | --- |
| **A** | Giữ `status` `CHAR(1)`, không đổi sang VARCHAR — thêm mã `1`=Chờ duyệt, `3`=Đã duyệt, `4`=Đã hủy (giữ nguyên `0`=Nháp, `2`=Đã ghi sổ) |
| **B** | Cấu hình "bắt buộc duyệt" theo `ma_ct`, có default cấp công ty — chưa làm theo hạn mức tiền |
| **C** | Nháp xóa vật lý được CHỈ KHI đủ 4 điều kiện (chưa gửi duyệt/chưa ghi sổ/không bút toán liên quan/không bị tham chiếu) — không đủ thì chuyển "Đã hủy" thay vì xóa |

## 2. Migration 027 (đã chạy trên `MinERP_DEV`)

`scripts/migrations/027_voucher_lifecycle_{up,down}.sql`:

- Thêm CHECK constraint **mới** (trước đây chưa có) trên `ph11`/`ph41`/`ph46`/`ph51`/`ph56.status`:
  `IN ('0','1','2','3','4')`.
- Seed `company_settings`: `require_approval_default = 'false'` (nhóm `approval`) — mặc định
  KHÔNG bắt buộc duyệt, giữ nguyên luồng vận hành hiện tại.
- Override theo `ma_ct` (nếu cần): thêm dòng `require_approval_{PK1|PT1|PC1|BC1|BN1}` vào
  cùng bảng — không có dòng = dùng theo default công ty. Không tạo bảng mới.
- Down script chặn rollback nếu còn chứng từ ở status `1`/`3`/`4`.

**Khảo sát trước khi chạy (đúng nguyên tắc audit mới — route→controller→service→DB→UI/test):**
- Dữ liệu status hiện tại: chỉ `0`/`2`/NULL (226 dòng NULL là dữ liệu cũ trước dự án — không
  vi phạm CHECK `IN()` vì SQL Server coi NULL thỏa constraint).
- Grep "20 file dùng `status='0'/'2'`" ban đầu — xác nhận lại **18/20 là false positive**
  (đụng bảng khác dùng chung quy ước: `ct00`, `acc_events`, `fa_dep_schedules`, `ins_runs`,
  `pr_runs`, `dmtk.tk_status`). Chỉ đúng 2 file code thật đụng 5 bảng này:
  `voucherController.js`, `voucherService.js`. 4 file test (`testDocNumberWidth.js`,
  `testG106T02.js`, `testNavT03VoucherTypeMapping.js`, `testStability.js`) chỉ tham chiếu tên
  bảng/cột khác, không giả định số trạng thái — xác nhận không cần sửa (2 trong số này vẫn cần
  sửa cleanup logic sau, xem mục 5).
- `VoucherService.postVoucher()` không dùng `acc_events`/PostingEngine — ghi thẳng `ct00`, nên
  "chưa có bút toán liên quan" (điều kiện C) tương đương "chưa từng ghi sổ" (kiểm tra `ct00`+
  `ct00history`), không cần truy vấn `acc_events` riêng cho nhóm chứng từ này.
- `sys.foreign_keys`: 0 FK tham chiếu `ph11/ph41/ph46/ph51/ph56` — điều kiện "chưa bị tham
  chiếu" luôn thỏa, không cần truy vấn thêm.

## 3. Code đã sửa

### `src/constants/voucherStatus.js` (mới)

`VOUCHER_STATUS` + `VOUCHER_STATUS_LABELS` + helper `canEdit/canSubmit/canApprove/
canReturnToDraft/canPost/canUnpost/canDeleteDirectly/isTerminalCancelled`. Mọi code mới dùng
constant, không hard-code `'0'`..`'4'`.

### `src/services/voucherService.js`

- `resolveRequireApproval(maCt)` (mới, export) — đọc `company_settings` (tái dùng
  `getCompanyInfoFromDB()` có sẵn), override theo `ma_ct` nếu có, không thì dùng default.
- `postVoucher()`/`unpostVoucher()`: dùng `VOUCHER_STATUS` thay vì `'0'`/`'2'` hard-code ở
  UPDATE header. Không đổi `status: '2'` của DÒNG `ct00` (khái niệm khác — quy ước riêng của
  `ct00`, không phải vòng đời chứng từ header).

### `src/controllers/voucherController.js`

- `updateVoucher`/`deleteVoucher`: chặn theo `canEdit()`/`canDeleteDirectly()` (chỉ Nháp), thay
  vì chỉ chặn riêng "đã ghi sổ" như trước.
- `deleteVoucher`: thêm kiểm tra 4 điều kiện (Quyết định C) — đủ điều kiện thì `DELETE` vật lý
  (giữ nguyên hành vi cũ), không đủ thì `UPDATE status = CANCELLED` + `logAudit('CANCEL', ...)`.
- 3 handler mới: `submitVoucher` (Nháp→Chờ duyệt), `approveVoucher` (Chờ duyệt→Đã duyệt),
  `returnVoucherToDraft` (Chờ duyệt/Đã duyệt→Nháp) — mỗi handler kiểm tra đúng điều kiện chuyển
  trạng thái, ghi `logAudit()`.
- `postVoucher`/`batchPostVouchers`: thêm `canPost(status, requireApproval)` — Đã duyệt luôn
  ghi sổ được; Nháp chỉ ghi sổ trực tiếp được nếu `ma_ct` không bắt buộc duyệt.
- `getUnpostedVouchers`: mở rộng từ chỉ `status='0'` sang `status IN ('0','3')` (Nháp + Đã
  duyệt — cả 2 đều ghi sổ được ngay); không lấy `'1'` Chờ duyệt (chưa đủ điều kiện) hay `'4'`
  Đã hủy (terminal).

### `server.js`

3 route mới: `POST /vouchers/:type/:id/submit|approve|return-to-draft` — dùng đúng vocabulary
quyền đã có (`write`/`approve`/`cancel` qua `requireVoucherPermission()`), **không** thêm chuỗi
action lạ để tránh lặp lại lỗ hổng fail-open đã sửa ở AUTH-T01 (action không khớp switch cho
PK1 sẽ bỏ qua kiểm tra quyền hoàn toàn).

### `public/app.js` + `public/style.css`

- `renderVouchersTable()`: hiện đúng nút theo 5 trạng thái (Nháp: Sửa/Gửi duyệt/Ghi sổ/Xóa;
  Chờ duyệt: Duyệt/Trả về nháp; Đã duyệt: Ghi sổ/Trả về nháp; Đã ghi sổ: Hủy ghi sổ; Đã hủy:
  không có nút thao tác nào khác ngoài Xem/In).
- `viewVoucherDetails()`: badge modal chi tiết cập nhật theo 5 trạng thái.
- CSS mới: `.status-pending` (vàng), `.status-approved` (xanh dương).

## 4. Test — `src/config/testVoucherLifecycle.js` (mới, 37/37 PASS)

Gọi thẳng API REST, cả 2 chế độ:

**Chế độ 1 (không bắt buộc duyệt, default):** Nháp tạo/sửa/xóa vật lý (đủ điều kiện) → Nháp
ghi sổ trực tiếp thành công → Nháp gửi duyệt → Chờ duyệt (sửa/xóa/ghi sổ trực tiếp đều bị chặn)
→ Duyệt → Đã duyệt (trả về nháp được) → Nháp đã từng gửi duyệt: xóa chuyển "Đã hủy" (không xóa
vật lý) → Đã hủy (sửa/ghi sổ lại/xóa vật lý đều bị chặn) → Nháp đã từng ghi sổ (rồi hủy ghi sổ):
xóa cũng chuyển "Đã hủy" → Đã ghi sổ (sửa/xóa bị chặn, không hồi quy) → các chuyển trạng thái
sai đều bị chặn (duyệt thẳng từ Nháp, trả về nháp khi đang Nháp, hủy ghi sổ khi chưa ghi sổ) →
PT1/BC1 xác nhận dùng chung code path hoạt động đúng.

**Chế độ 2 (bắt buộc duyệt theo `ma_ct`, override `require_approval_PK1=true`):** Nháp KHÔNG
ghi sổ trực tiếp được; đủ chu trình Nháp→Chờ duyệt→Đã duyệt→Ghi sổ hoạt động đúng.

**37/37 PASS**, dọn dẹp override + dữ liệu test sau mỗi lần chạy, DB sạch.

### UI smoke test (script tạm, không commit)

Đăng nhập → điều hướng sidebar thật tới Phiếu kế toán (PK1) → tạo chứng từ → bấm "Gửi duyệt" →
xác nhận: badge cập nhật "Chờ duyệt", nút "Duyệt" xuất hiện, nút "Sửa" biến mất (không hiện nút
sai trạng thái). **PASS 5/5 kiểm tra**, 0 pageerror, 0 console error ngoài dự kiến.

## 5. Hồi quy phát hiện + sửa (lỗi giả định cũ, không phải lỗi code mới)

2 test đã có từ trước giả định "xóa luôn = xóa vật lý hoàn toàn (404 khi đọc lại)" — nay sai vì
chứng từ ĐÃ TỪNG ghi sổ (dù đã hủy ghi sổ) không còn xóa vật lý được (đúng Quyết định C), chuyển
"Đã hủy" thay vì mất hẳn:

- `testStability.js` (TEST 3): sửa cleanup dùng SQL trực tiếp (đã import `sql, poolPromise`)
  thay vì tin API `DELETE` xóa hẳn.
- `testAccountingCoreFixes.js` (Batch Post cleanup): sửa tương tự.

Không sửa business logic để né 2 test này — xác nhận đây là thay đổi hành vi CÓ CHỦ ĐÍCH theo
đúng yêu cầu, cập nhật lại cleanup của test cho khớp thực tế mới.

## 6. `npm test` toàn bộ

**40 bộ** (đếm trực tiếp) — chạy 1 lần liền mạch không đứt đoạn, không gặp crash libuv lần này.
**PASS 100%, EXIT_CODE=0.** 33 chỗ khớp "FAIL" trong log quét bằng tay đều lành tính (dòng tổng
kết "0 failed", tên test bảo mật "fail-open", 1 nhãn log cũ không chính xác).

## 7. File đã thay đổi

**Migration:** `scripts/migrations/027_voucher_lifecycle_{up,down}.sql`

**Code:** `src/constants/voucherStatus.js` (mới), `src/services/voucherService.js`,
`src/controllers/voucherController.js`, `server.js`, `public/app.js`, `public/style.css`

**Test:** `src/config/testVoucherLifecycle.js` (mới), `src/config/testStability.js`,
`src/config/testAccountingCoreFixes.js` (sửa cleanup), `package.json` (40 bộ)

**Tài liệu:** tài liệu này (mới), `docs/database/MIGRATION-REGISTRY.md`,
`docs/project-audit/ACTIVE-BACKLOG.md`, `docs/project-audit/CHECKPOINT.md`

## 8. Kết luận

Đủ 12 tiêu chí nghiệm thu người phụ trách nêu, cả 2 chế độ (không/có bắt buộc duyệt), UI ẩn/hiện
đúng nút theo trạng thái, API không bypass được (gọi thẳng REST), full test PASS, DB sạch. Debt
kỹ thuật đã ghi vào backlog Giai đoạn 1: chuyển guard khóa kỳ của PK1/PT1/PC1/BC1/BN1 từ
controller xuống service (ghi từ ticket trước); guard vòng đời hiện đặt ở controller — cùng vị
trí tầng với khóa kỳ, nên gộp chung khi xử lý debt đó.
