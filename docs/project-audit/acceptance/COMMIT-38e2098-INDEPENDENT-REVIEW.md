# Nghiệm thu độc lập — commit `38e2098`

**Phạm vi:** Chỉ commit `38e2098825d2a482f8976b0b1c62533b225eb8bef` ("Fix 10 accounting-core integrity
issues found by parallel audit session"). Không mở rộng sang các hạng mục khác của MiniERP.
**Phương pháp:** Đọc trực tiếp diff của commit, đối chiếu với code hiện hành, chạy `npm test` thật,
truy vấn trực tiếp `MinERP_DEV` (read-only + 1 transaction thử nghiệm đã ROLLBACK) để kiểm chứng —
không suy diễn từ tài liệu của phiên trước.
**Ngày thực hiện:** 2026-07-05

---

## ⚠️ Phát hiện trước khi vào nội dung: có phiên thứ ba đang làm việc song song, chưa commit

`git status` cho thấy working tree hiện có thay đổi **chưa commit**, không thuộc `38e2098`, do một
phiên thứ ba ("Antigravity Agent" — xem `docs/project-audit/acceptance/CORE-P0-FIX.md`) tạo ra:

```
 M docs/project-audit/CHECKPOINT.md
 M src/services/postingEngine.js      (+ kiểm tra dmtk.status='0' — TK inactive)
?? docs/project-audit/acceptance/CORE-P0-FIX.md
?? src/config/testP0Fixes.js           (26 test case, CHƯA có trong package.json)
```

Phiên này đã **tự phát hiện độc lập** đúng rủi ro mà mục D bên dưới nêu (acc_events UNIQUE thiếu
`ma_dvcs`) nhưng xếp hạng "Thấp" mà **không tái hiện thực tế** — mục D bên dưới tái hiện được và cho
thấy mức độ nghiêm trọng hơn đánh giá đó. Báo cáo này **không đánh giá** các thay đổi chưa commit
này (ngoài phạm vi "commit 38e2098"), chỉ ghi nhận sự tồn tại để người phụ trách hợp nhất, tránh
commit đè lên nhau như đã từng xảy ra giữa Track A/Track B trước đó.

---

## A. Phạm vi commit

### A.1 — 30 file thay đổi, phân loại

| Nhóm | File | Đánh giá |
| --- | --- | --- |
| **Sửa lỗi P0/P1** | `periodService.js`, `voucherController.js`, `postingEngine.js` (export), `voucherService.js`, `fixedAssetService.js`, `toolService.js`, `payrollService.js`, `insuranceService.js`, `fxRevalueService.js`, `fxRevalueController.js`, migration `012_*` | Đúng phạm vi 10 lỗi trong `03-accounting-core-audit.md` |
| **Chức năng mới (nhưng nằm trong yêu cầu Lỗi 5/8/9/10)** | `reportController.js` (getReversalHistory), `reconcileController.js` (mới), `server.js` (route), `public/app.js` (UI) | Đúng phạm vi — 4 lỗi trong danh sách 10 lỗi chính là "thiếu chức năng" |
| **Sửa test** | `testVouchers.js`, `testStability.js` | Đúng phạm vi — hai test này dùng nhầm TK tổng hợp, xác nhận bằng dữ liệu (mục C) |
| **Test mới** | `testAccountingCoreFixes.js`, `package.json` | Đúng phạm vi |
| **Ngoài phạm vi accounting-core nhưng được gộp chung commit** | `docs/go-live/PARALLEL-RUN-PLAN.md`, `docs/go-live/RECONCILIATION-TEMPLATE.md`, `docs/uat/UAT-*.md`, `run.bat` | Đây là sản phẩm của phiên Track B chạy song song tại cùng thời điểm; đã được ghi nhận trong `README.md` là chủ đích hợp nhất (không tranh chấp file), không phải rò rỉ ngoài ý muốn — nhưng **commit message không đề cập** các file này, gây khó truy vết sau này nếu cần `git revert` cho riêng phần accounting-core. |

### A.2 — Thay đổi không được mô tả trong báo cáo (`accounting-core-fixes.md`)

Có. Ba điểm quan trọng **không xuất hiện** trong tài liệu tự báo cáo của commit:

1. **Rủi ro va chạm nhiều chi nhánh trên `acc_events` UNIQUE mới (Lỗi 4)** — xem mục D. Đây là hệ quả
   trực tiếp của chính migration 012, không phải lỗi có sẵn từ trước.
2. **`GO-LIVE-READINESS.md` sau khi sửa 372 dòng vẫn giữ nguyên kết luận "PILOT READY có điều kiện —
   3 lỗi P0 phải sửa trước khi pilot"** ở phần đầu tài liệu (dòng 9-14, 24-26) — tức tài liệu tự mâu
   thuẫn với chính nội dung mà commit này công bố là đã sửa. Cần cập nhật (xem việc đã làm ở cuối
   báo cáo này).
3. Không có dòng nào trong `accounting-core-fixes.md` nhắc đến khả năng dữ liệu rác còn sót trong
   `ct00` từ quá trình phát triển/test trước khi commit — xem phát hiện tại mục C.6.

### A.3 — Migration 012 có an toàn với dữ liệu hiện có không?

An toàn về mặt **thực thi** (idempotent, có kiểm tra `IF NOT EXISTS`, có rollback), nhưng **không an
toàn về mặt thiết kế nghiệp vụ** — xem mục D.3. Đã xác nhận bằng SQL trực tiếp: tại thời điểm chạy,
không có `(source_module, source_ref)` nào trùng ở `status='2'` (migration tạo index thành công vì
lý do này), nhưng bản thân business-key được chọn **thiếu `ma_dvcs`** trong khi ít nhất 2 module
(`FixedAssetService`, `ToolService`) chủ đích tạo nhiều `acc_events` cùng `source_ref` cho các chi
nhánh khác nhau trong cùng kỳ — xem chi tiết D.3.

---

## B. Nghiệm thu Period Lock

**Kết luận: PASS** (1 ghi chú kiến trúc mức thấp).

| Tiêu chí | Kết quả | Bằng chứng |
| --- | --- | --- |
| 1. Admin/superadmin không bypass | ✅ PASS | `grep` toàn bộ file thay đổi cho `role !== 'admin'` / `role === 'admin'` gắn với period-lock: 0 kết quả. `voucherController.js` diff xóa hẳn nhánh `if (req.user.role !== 'admin')` cũ, thay bằng `assertPeriodOpen` không điều kiện role. |
| 2. Không có tham số force/skipLock/isAdmin/internalCall | ✅ PASS | `grep -rn "force\|skipLock\|isAdmin\|internalCall\|bypassLock"` trên toàn bộ file bị thay đổi: 0 kết quả. |
| 3. Kiểm tra ở backend | ✅ PASS | Toàn bộ trong controller/service Node.js, trước khi mở transaction hoặc trước khi ghi. |
| 4. Trước khi dữ liệu bị thay đổi | ✅ PASS | Đọc code từng điểm gọi: `createVoucher`/`updateVoucher`/`deleteVoucher`/`postVoucher`/`unpostVoucher`/`batchPostVouchers` đều gọi `assertPeriodOpen` **trước** `transaction.begin()` hoặc trước bước ghi đầu tiên trong transaction. `FixedAssetService`/`ToolService`/`PayrollService`/`InsuranceService` cũng vậy. |
| 5. Document date & posting date | ✅ PASS (theo đúng thiết kế hệ thống) | Hệ thống không có khái niệm "posting date" tách biệt "document date" (`ngay_ct` là trường duy nhất). `updateVoucher` kiểm tra **cả** `ngay_ct` cũ lẫn `ngay_ct` mới khi cho sửa ngày chứng từ — chặn cả hai chiều di chuyển qua/từ kỳ khóa. |
| 6. Transaction rollback đầy đủ | ✅ PASS | Mọi nhánh lỗi `PERIOD_LOCKED` trả về **trước khi** `transaction.begin()` (không có transaction để rollback) hoặc nằm trong `try/catch` có `transaction.rollback()` (đọc trực tiếp `postVoucher`, `deleteVoucher`, `batchPostVouchers`). |
| 7. Mã lỗi ổn định | ✅ PASS | `err.code = 'PERIOD_LOCKED'`, `err.status = 409` — nhất quán ở mọi nơi gọi `assertPeriodOpen`, không phải chuỗi tự do. Xác nhận qua test thật: `Kỳ 2026/05 đã bị khóa (khóa bởi system_init)...` kèm HTTP 409. |
| 8. Kỳ ngoài phạm vi khóa hoạt động bình thường | ✅ PASS | `checkDateLocked` trả `{locked:false}` khi không có bản ghi `accounting_periods` phủ ngày đó — xác nhận đọc code, không giả định. |

**Ghi chú kiến trúc (không phải lỗi chặn):**

- `assertPeriodOpen` được gọi ở **controller**, không nằm bên trong `VoucherService.postVoucher`/
  `unpostVoucher` (service tầng dưới). Hiện không khai thác được vì không có đường gọi nào khác vào
  `VoucherService` ngoài qua controller, nhưng đây không phải phòng thủ theo chiều sâu (defense in
  depth) — nếu sau này có thêm một entrypoint khác gọi thẳng `VoucherService` (ví dụ import Excel,
  batch job), kiểm tra khóa kỳ sẽ bị bỏ sót. Phiên thứ ba (chưa commit, xem đầu báo cáo) đã tự ghi
  nhận đúng rủi ro này ở `CORE-P0-FIX.md` mục 9 rủi ro #4.
- `uncService.js` và `closingEntryService.js` **không nằm trong phạm vi commit này** nhưng đã có
  cơ chế khóa kỳ riêng từ trước (đọc trực tiếp: `uncService.js:340,390` dùng `checkDateLocked` trực
  tiếp; `closingEntryService.js:209,276` dùng `period.status === 'locked'` nội bộ) — không có admin
  bypass, không bị ảnh hưởng bởi commit này, không có khoảng trống.

---

## C. Nghiệm thu Validation tài khoản (VoucherService)

**Kết luận: PASS cho hạch toán mới** — nhưng phát hiện **1 dữ liệu hỏng còn tồn tại thực tế trong
`MinERP_DEV`** từ trước khi commit hoàn tất (mục C.6), phải xử lý riêng.

| Tiêu chí | Kết quả | Bằng chứng |
| --- | --- | --- |
| TK không tồn tại | ✅ PASS | `validateDetailAccount` throw nếu `found = 0` |
| TK tổng hợp | ✅ PASS | Throw nếu `children > 0` — xác nhận bằng test thật: TK `152` (có con `15211`,`15212`...) bị chặn với message đúng |
| TK inactive | ⚠️ NGOÀI PHẠM VI commit này | `postingEngine.js` tại `38e2098` **chưa có** kiểm tra `dmtk.status`; kiểm tra này chỉ tồn tại trong thay đổi **chưa commit** của phiên thứ ba (`CORE-P0-FIX.md`). Không tính vào PASS/FAIL của `38e2098`. |
| Mã có khoảng trắng/padding | ✅ PASS | Bug trim đã tìm và sửa đúng — xác nhận: `ct11.tk_i` là `CHAR` cố định độ dài, `String(rawTk).trim()` trước khi gọi `validateDetailAccount`. |
| Mã rỗng/null | ✅ PASS (gián tiếp) | Chuỗi rỗng → `found=0` → bị chặn với thông báo "không tồn tại". Không có test case cho `null`/`''` cụ thể nhưng logic đọc code là an toàn (không throw kiểu khác/crash). |
| Voucher nhiều dòng, 1 dòng sai | ✅ PASS | Vòng lặp `for (const line of glLines) for (const rawTk of [line.tk, line.tk_du])` kiểm **từng dòng**, dùng `Set` chỉ để tránh gọi lặp DB cho cùng 1 TK — không bỏ sót dòng nào. |
| Áp dụng cho mọi đường tạo/ghi sổ | ⚠️ Đúng theo thiết kế, cần lưu ý | Validation chỉ chạy tại **`postVoucher`** (thời điểm ghi `ct00`) — **không** chạy khi tạo chứng từ nháp (`createVoucher`, chỉ ghi `ct11`, chưa vào sổ cái). Điều này đúng về nguyên tắc kế toán (nháp chưa ảnh hưởng sổ cái) nhưng có nghĩa người dùng có thể tạo và lưu nháp với TK sai, chỉ bị chặn khi bấm "Ghi sổ" — chấp nhận được, không phải lỗi. |
| Không tạo dữ liệu mồ côi khi lỗi (voucher/ct00/acc_events) | ✅ PASS cho luồng đi qua **transaction hiện tại** | Đọc code: `VoucherService.postVoucher` validate **toàn bộ** `glLines` (bước 4b) **trước** khi insert bất kỳ dòng nào vào `ct00` (bước 5) — nếu 1 dòng sai, không dòng nào được ghi. Lỗi được ném ra trong transaction của controller, `postVoucher`/`batchPostVouchers` đều `catch` và `rollback()`. |
| Test kiểm tra DB sau lỗi, không chỉ HTTP | ❌ **Test hiện tại KHÔNG làm điều này** | `testAccountingCoreFixes.js` mục "[Lỗi 3]" chỉ kiểm `postSummary.status === 400` — không truy vấn `ct00`/`acc_events` sau đó. Tôi đã tự thực hiện truy vấn DB độc lập để bù đắp (xem C.6) và phát hiện vấn đề thật mà test HTTP-only không thấy được. |

### C.6 — Phát hiện: dữ liệu hỏng thật đang tồn tại trong `ct00` (TK tổng hợp `152`)

Truy vấn trực tiếp `MinERP_DEV`:

```sql
SELECT stt_rec, ma_ct, so_ct, tk, tk_du, ps_no, ps_co, status, ngay_ct FROM ct00 WHERE so_ct='TEST_SUMMARY';
-- APK10079281  PK1  TEST_SUMMARY  152   1111  50000.00  .00   2  2026-07-05
-- APK10079281  PK1  TEST_SUMMARY  1111  152   .00       50000.00  2  2026-07-05
SELECT stt_rec, so_ct, status FROM ph11 WHERE so_ct='TEST_SUMMARY';
-- APK10079281  TEST_SUMMARY  2   (đã ghi sổ — status = '2')
```

`date0`/`date` = `2026-07-05 16:17` — tức **trước** thời điểm commit `38e2098` (16:46:56), khớp với
giai đoạn phiên trước đang gỡ bug trim-padding (theo mô tả trong `accounting-core-fixes.md`). Diễn
giải hợp lý nhất: trong lúc gỡ lỗi, có một lần chạy `testAccountingCoreFixes.js` mà validation
**chưa** chặn được TK `152` (trước khi bug trim được sửa xong) → post thành công vào sổ cái → bước
cleanup của test (`DELETE /vouchers/PK1/${id}`) **không kiểm tra kết quả** và âm thầm thất bại vì
`deleteVoucher` từ chối xóa chứng từ đã ở trạng thái `status='2'` (đã ghi sổ) — để lại một bút toán
**thật, đang active, vào tài khoản tổng hợp `152`** trong sổ cái `MinERP_DEV` cho đến hôm nay.

**Đây chính xác là loại lỗi mà Lỗi 3 được tạo ra để ngăn chặn** — vẫn còn tồn tại dưới dạng dữ liệu
lịch sử vì fix chỉ chặn được **postings mới**, không dọn dữ liệu cũ. Không tự động sửa/xóa theo đúng
nguyên tắc "không tự động xóa dữ liệu" của dự án — **đề xuất xử lý riêng**:

1. Xác nhận với người phụ trách đây là dữ liệu test, không phải nghiệp vụ thật.
2. Hoàn tác đúng quy trình: `unpostVoucher('PK1','APK10079281')` (sẽ trigger backup sang
   `ct00history` rồi xóa khỏi `ct00`, trả `ph11.status` về `'0'`), sau đó `deleteVoucher` xóa hẳn
   header + `ct11`.
3. Bổ sung vào `testAccountingCoreFixes.js`: cleanup phải kiểm tra response của từng bước (post,
   delete) thay vì gọi API rồi bỏ qua kết quả — nếu delete thất bại vì voucher đã posted, phải
   `unpost` trước.

Không thực hiện bước dọn dữ liệu này trong phiên nghiệm thu (ngoài phạm vi "chỉ đọc + báo cáo").

---

## D. Nghiệm thu UNIQUE `acc_events` (Lỗi 4) — phát hiện quan trọng nhất

**Kết luận: CẦN SỬA TRƯỚC KHI DÙNG ĐA CHI NHÁNH — không PASS vô điều kiện.**

| Tiêu chí | Kết quả | Bằng chứng |
| --- | --- | --- |
| 1. Business key | `(source_module, source_ref) WHERE status='2'` | Xác nhận bằng `sys.indexes`/`sys.index_columns` trực tiếp trên `MinERP_DEV`. |
| 2. Filter có bỏ sót trạng thái quan trọng? | ✅ Không — đúng ý định "chỉ 1 dòng active" | Đã test: 2 lần insert cùng key, `status='2'` cả hai → lần 2 bị chặn (xem D.3). Test rollback, không để lại dữ liệu. |
| **3. Index có phân biệt đúng company/unit/source hay không** | ❌ **KHÔNG** — thiếu `ma_dvcs` | **Tái hiện thực tế** (transaction thử nghiệm, đã ROLLBACK, không để lại dữ liệu):<br>`INSERT ... ('FA','DEP:REVIEWTEST','CTY',...)` → OK<br>`INSERT ... ('FA','DEP:REVIEWTEST','BRANCH2',...)` → **FAIL**: `Cannot insert duplicate key row ... (FA, DEP:REVIEWTEST)`<br>Đối chiếu code: `FixedAssetService.postPeriod` và `ToolService.postPeriod` group dữ liệu nháp theo `ma_dvcs` rồi **lặp gọi `PostingEngine.postEvent` một lần cho mỗi chi nhánh, trong CÙNG một transaction, với `sourceRef` KHÔNG chứa `ma_dvcs`** (`DEP:${period}`, `ALLOC:${period}`) — đây là thiết kế **có chủ đích từ trước** ("1 sự kiện / chi nhánh", đọc thấy `unpostPeriod` đã lọc theo `ma_dvcs` khi tra `acc_events`, chứng tỏ nhiều dòng cùng `source_ref` khác `ma_dvcs` là **tình huống thiết kế bình thường**, không phải cạnh tranh race-condition). |
| 4. Hai chứng từ khác nhau không bị chặn nhầm | ✅ Đúng cho trường hợp 1 chi nhánh | Không có false-positive khi chỉ có 1 `ma_dvcs`. |
| 5. Hai request đồng thời cùng chứng từ không tạo 2 event | ✅ PASS | Ràng buộc DB-level (unique index), không phải pre-check ứng dụng — đảm bảo đúng dưới concurrency thật. |
| 6-7. Service xử lý unique violation có kiểm soát, không chỉ pre-check | ⚠️ Có kiểm soát nhưng thô | `postEvent` không pre-check tồn tại trước insert (đúng yêu cầu D.7) — dựa hẳn vào constraint DB (đúng thực hành tốt). Nhưng khi vi phạm xảy ra, lỗi ném ra là **thông báo SQL Server thô** ("Cannot insert duplicate key row...") lan tới người dùng cuối qua `err.message`, không được dịch sang thông báo nghiệp vụ dễ hiểu. Không phải lỗi chặn, nhưng UX kém khi xảy ra (và mục D.3 cho thấy nó **sẽ** xảy ra trong vận hành đa chi nhánh thật). |
| 8. Migration đã kiểm tra duplicate hiện hữu | ⚠️ Gián tiếp | Không có script kiểm tra tường minh **trước** khi `CREATE UNIQUE INDEX` — dựa vào việc `CREATE UNIQUE INDEX` tự fail nếu có vi phạm. Xác nhận thủ công: hiện tại `0` dòng trùng `(source_module, source_ref)` ở `status='2'` — migration đã chạy an toàn **vì dữ liệu dev hiện chỉ có 1 chi nhánh (`CTY`)**, không phải vì thiết kế đã được kiểm chứng cho đa chi nhánh. |
| 9. Migration có rollback | ✅ PASS | `012_accounting_core_fixes_down.sql` — xóa index, xóa posting rule `FX_REVALUE`, idempotent. |
| 10. Index thực sự được tạo trong DB test | ✅ PASS | Xác nhận bằng `sys.indexes` trực tiếp. |

### D.3 (mở rộng) — Vì sao đây là rủi ro thật, không phải lý thuyết

Dữ liệu hiện tại của `MinERP_DEV`:

```sql
SELECT ma_dvcs, COUNT(*) FROM fa_dep_schedules GROUP BY ma_dvcs;   -- CTY: 7
SELECT ma_dvcs, COUNT(*) FROM tool_alloc_schedules GROUP BY ma_dvcs; -- CTY: 3
```

Chỉ có 1 chi nhánh `CTY` trong dữ liệu hiện tại — **đây là lý do lỗi chưa từng xảy ra và không bộ
test nào (kể cả `testAccountingCoreFixes.js`) phát hiện ra**. Nhưng theo đúng định hướng dự án đã
xác nhận trước đó (Hướng B — ERP dệt may, doanh nghiệp **đa chi nhánh**), ngay khi có ≥ 2 chi nhánh
phát sinh khấu hao TSCĐ hoặc phân bổ CCDC trong cùng một kỳ, việc gọi `FixedAssetService.postPeriod(period, null, user)`
(ghi sổ tất cả chi nhánh cùng lúc — cách dùng dự kiến, đọc thấy tham số `branch` cho phép `null` =
tất cả) sẽ:

1. Ghi sổ thành công cho chi nhánh đầu tiên trong `Map` (branch bất kỳ do `Map` không đảm bảo thứ tự
   theo tên chi nhánh).
2. Insert `acc_events` cho chi nhánh thứ hai **thất bại** vì trùng khóa `(FA, DEP:202607)`.
3. Vì toàn bộ vòng lặp `for (const [dvcs, lines] of byDvcs)` nằm **trong cùng một `tx`**, lỗi này
   khiến **toàn bộ giao dịch rollback** — kể cả chi nhánh đầu tiên vừa ghi sổ thành công cũng bị
   hoàn tác. Kết quả: **không chi nhánh nào ghi sổ được**, kế toán nhận một thông báo lỗi SQL khó
   hiểu, không rõ nguyên nhân là do chi nhánh thứ hai.

**Payroll và Insurance không bị ảnh hưởng** — hai module này dùng `sourceRef = RUN:${runId}`, và
`runId` vốn đã là khóa duy nhất theo `(period, ma_dvcs)` (một "run" = 1 kỳ + 1 chi nhánh), nên không
có khả năng trùng `source_ref` giữa các chi nhánh.

**Khuyến nghị (không thực hiện trong phiên này):** thêm `ma_dvcs` vào business key — hoặc (a) đổi
`sourceRef` thành `DEP:${period}:${dvcs}` / `ALLOC:${period}:${dvcs}` (ít rủi ro nhất, không đổi
schema), hoặc (b) thêm cột `ma_dvcs` vào filtered unique index. Cách (a) nhất quán với cách
`fxRevalueService.sourceRefFor()` đã làm đúng (nhúng `branch` vào chuỗi `source_ref`) — nên áp dụng
cùng khuôn mẫu cho FA/Tool.

---

## E. Nghiệm thu `ct00history` (Lỗi 5)

**Kết luận: MITIGATED** (không phải FIXED) — theo đúng tiêu chí đã nêu: "vẫn xóa `ct00` nhưng có
history → mặc định ghi MITIGATED".

| Tiêu chí | Kết quả | Bằng chứng |
| --- | --- | --- |
| 1. Trigger chạy mọi DELETE trên ct00 | ✅ PASS | `OBJECT_DEFINITION('trg_delete_ct00')` — `AFTER DELETE`, không có điều kiện lọc. |
| 2. Lưu đủ dữ liệu trước khi xóa | ✅ PASS | Trigger dùng `FROM deleted` — chụp toàn bộ dòng bị xóa. |
| **3. Có `user_id`, timestamp, lý do unpost, chứng từ nguồn** | ❌ **KHÔNG đầy đủ** | Trigger chỉ ghi `HOST_NAME()` (tên máy/server chạy DB, **không phải** user nghiệp vụ đã bấm "Hủy ghi sổ") và `date_del`/`time_del`. **Không có cột lưu lý do hủy ghi sổ** — cả `ct00`, `ct00history` lẫn API `unpostVoucher`/`unpostFxRevalue`/`PostingEngine.reverseEvent` đều không nhận/lưu tham số "lý do". `PostingEngine.reverseEvent` có lưu `reversed_by`/`reversed_at` vào **`acc_events`** (không phải `ct00history`) — nhưng chỉ áp dụng cho các module dùng Posting Engine (FA/Tool/Payroll/Insurance/FX/UNC/Closing), **không áp dụng cho `VoucherService.unpostVoucher`** (PK1/PT1/PC1/BC1/BN1) — nhóm chứng từ chiếm phần lớn giao dịch (40,840 PK1 theo `testLogin.js` metrics). |
| 4. Lưu chi tiết dòng bút toán | ✅ PASS | Mỗi dòng `ct00history` = 1 dòng Nợ hoặc Có, đúng bằng dữ liệu gốc. |
| 5. Bảng lịch sử không cho sửa/xóa từ nghiệp vụ | ✅ PASS (ở tầng ứng dụng) | Không có endpoint nào trong commit hoặc trong `server.js` cho phép ghi/sửa/xóa `ct00history` — chỉ có `SELECT` trong `getReversalHistory`. |
| 6. API tra cứu có permission | ✅ PASS | `requirePermission('reports.view')`. |
| 7. UI không lộ dữ liệu khác đơn vị | ⚠️ Như toàn hệ thống, không phải riêng lỗi này | Không có ràng buộc "chỉ xem chi nhánh của mình" — nhưng đây là đặc điểm chung của **toàn bộ báo cáo hiện có** (`trial-balance`, `general-journal`... đều nhận `branch` tùy chọn không ràng buộc theo user), không phải khoảng trống riêng do commit này gây ra. |
| 8. Truy xuất được lịch sử sau unpost | ✅ PASS | Xác nhận bằng test thật: sau khi unpost 2 chứng từ BATCH, gọi `reversal-history` trả về 362 dòng cho hôm nay. |
| 9. Backup/restore bao gồm bảng lịch sử | Không kiểm chứng được trong phạm vi review | `ct00history` là bảng thường trong cùng database — theo mặc định nằm trong phạm vi full backup của `MinERP_DEV`, không thấy cấu hình loại trừ bảng này ở đâu trong repo. |
| 10. Test thực hiện unpost thật rồi kiểm tra history | ✅ PASS | `testAccountingCoreFixes.js` unpost 2 chứng từ BATCH thật rồi gọi API kiểm tra có dữ liệu — đây là test end-to-end thực, không phải mock. |

**Kết luận Lỗi 5: MITIGATED.** Truy vết được **bút toán** (số tiền, tài khoản, ngày) nhưng không truy
vết được **ai** đã hủy ghi sổ hay **vì sao** đối với nhóm chứng từ PK1/PT1/PC1/BC1/BN1 — chưa đạt
tiêu chuẩn kiểm toán đầy đủ đã nêu trong đề bài (dù đã cải thiện đáng kể so với trước, khi hoàn toàn
không có nơi tra cứu).

---

## F. Nghiệm thu các chức năng mới

### F.1 — FX Revalue: **PASS**, có xác minh thực tế bằng dữ liệu

- Chỉ xử lý TK tiền tệ: xác nhận `acctPrefixClause` lọc đúng nhóm `1112,1122,1132,131,331,136,138,141,211,242` — khớp với `FX_ACCOUNT_PREFIXES` và với `posting_rules.dr_prefixes/cr_prefixes` trong migration 012 (không lệch nhau).
- **Không hard-code sai 5157/6357** — ngược lại: đã tự truy vấn `dmtk` để xác nhận `515`/`635` **có
  TK con** (515: 5151-5158; 635: 6351-6358) nên **không thể** ghi sổ trực tiếp — `5157`/`6357` mới
  là TK chi tiết hợp lệ, đúng như tên gọi "Chênh lệch lãi/lỗ tỷ giá chưa thực hiện" trong `dmtk`. Đây
  là fix đúng, có bằng chứng dữ liệu thật, không phải giả định.
- Không ghi trùng khi chạy lại: `sourceRefFor(toDate, branch)` nhúng cả `toDate` và `branch` vào
  `source_ref` → mỗi (ngày, chi nhánh) là 1 khóa riêng, được bảo vệ bởi cùng unique index ở mục D —
  và ở đây **không có** vấn đề đa chi nhánh như FA/Tool vì `branch` đã nằm trong khóa.
- Cân đối Nợ/Có: xác nhận bằng test thật chạy hôm nay — 40 dòng, Nợ 521,700,102,677 = Có 521,700,102,677.
- Chịu Period Lock: `assertPeriodOpen` gọi trước khi build preview trong `postFxRevalue`.
- Audit trail: `logAudit` gọi trong `fxRevalueController` cho cả post/unpost.
- **Phát hiện phụ (không phải lỗi của commit này, đã tồn tại từ trước):** `branchClause` trong
  `computeFxPositions` nối chuỗi `branch` trực tiếp vào SQL (`RTRIM(c.ma_dvcs) = '${branch}'`) thay
  vì tham số hóa — dòng này **không nằm trong phần thay đổi của diff** (context không đổi), nhưng từ
  commit này, `branch` lần đầu tiên có thể dẫn tới **ghi sổ thật** (`postFxRevalue`) chứ không chỉ
  xem trước — nâng mức rủi ro của một lỗ hổng SQL injection có sẵn từ "chỉ đọc" lên "có thể ảnh hưởng
  ghi sổ", dù vẫn yêu cầu quyền `jv.approve` đã đăng nhập mới khai thác được. Khuyến nghị tham số hóa
  `branch` trong lần sửa kế tiếp.

### F.2 — Ghi sổ hàng loạt (Batch Post): **PASS**

- Mỗi chứng từ có `sql.Transaction` riêng trong vòng lặp `for (const id of ids)` — xác nhận đọc code.
- 1 chứng từ lỗi không ảnh hưởng chứng từ khác: đúng theo thiết kế partial-success (không phải
  all-or-nothing) — chính sách được thể hiện rõ ràng qua response `{results, successCount, failCount}`,
  không mập mờ.
- Kết quả trả về rõ từng chứng từ: xác nhận qua test thật `[{"id":"APK...","success":true,...}]`.
- Period Lock + permission: `assertPeriodOpen` trong vòng lặp; route yêu cầu `requireVoucherPermission('approve')`.

### F.3 — Đối chiếu tổng hợp (Reconcile Summary): **PASS có điều kiện** (1 điểm không nhất quán mức thấp)

- Đúng nguồn dữ liệu: `FixedAssetService.reconcile`/`ToolService.reconcile` (có sẵn từ trước, không
  đổi trong commit này) đối chiếu `fa_dep_schedules`/`tool_alloc_schedules` với `ct00`; `PayrollService.reconcile`
  (mới, trong commit này) đối chiếu `pr_run_lines` × `hr_employees.tk_334` với `ct00`.
- Đã xác minh sửa đúng cột `tk_334` (thực tế nằm ở `hr_employees`, không phải `pr_run_lines`) — đọc
  code xác nhận JOIN đúng.
- Không làm tròn để che giấu chênh lệch: ngưỡng `Math.abs(diff) > 1` (1 VNĐ) là dung sai làm tròn hợp
  lý, không phải che giấu (đã đối chiếu với cách làm tròn VNĐ dùng nhất quán ở nơi khác trong code).
- Số liệu truy ngược được đến chứng từ: kết quả trả về `tk`, số tiền theo từng nhóm TK, nhưng
  **không trả về `stt_rec`/danh sách chứng từ cụ thể gây lệch** — người dùng biết "TK 334 lệch X đồng"
  nhưng phải tự tra thủ công chứng từ nào gây lệch. Chấp nhận được cho bản MVP đối chiếu tổng hợp
  nhưng nên ghi nhận là giới hạn, không phải đầy đủ.
- **Không nhất quán nhỏ:** `PayrollService.reconcile` (mới, trong commit) lọc `ct00.status = '2'`,
  trong khi `FixedAssetService.reconcile`/`ToolService.reconcile` (có sẵn từ trước, không đổi) không
  lọc `status`. Kiểm tra thực tế: `ct00.status` hiện có 2 giá trị là `'2'` (320,214 dòng) và `NULL`
  (9,220 dòng, toàn bộ thuộc `ma_ct='PK3'` — không liên quan `KH1`/`ALLOC`) → **không gây sai số
  hiện tại**, nhưng là sự thiếu nhất quán trong code nên thống nhất một chuẩn.

---

## G. Kết quả chạy test thực tế (`npm test`, 2026-07-05, server đang chạy tại `localhost:3000`)

Chạy trực tiếp, không suy đoán. Toàn bộ chuỗi `&&` hoàn tất, **exit code 0**.

| # | File | Loại đếm | Kết quả | Thời gian |
| --- | --- | --- | --- | --- |
| 1 | `testLogin.js` | theo bước, không đếm số | PASS (không lỗi) | — |
| 2 | `testVouchers.js` | theo bước, không đếm số | PASS (không lỗi) | — |
| 3 | `testReports.js` | theo bước, không đếm số | PASS (không lỗi) | — |
| 4 | `testStability.js` | **16 passed / 0 failed / 16 total** | PASS | — |
| 5 | `testBankMigration.js` | theo bước, không đếm số | PASS (không lỗi) | — |
| 6 | `testBankMigrationAcceptance.js` | **27 passed / 0 failed / 27 total** | PASS | — |
| 7 | `testBankMenu.js` | **50 passed / 0 failed / 50 total** | PASS | — |
| 8 | `testBankAccounts.js` | theo bước, không đếm số | PASS (không lỗi) | — |
| 9 | `testBankUncWorkflow.js` | theo bước, không đếm số | PASS (không lỗi) | — |
| 10 | `testAccountingCoreFixes.js` | **12 passed / 0 failed / 12 total** | PASS | — |

**Tổng số assertion có đếm số tường minh: 16 + 27 + 50 + 12 = 105.** 6 file còn lại kiểm theo từng
bước tuần tự (mỗi bước tự throw/exit(1) khi sai) chứ không có bộ đếm tổng — tổng số dòng có ký hiệu
✅/✓ trong toàn bộ log chạy: **115 dòng**. Không có `❌`/`FAIL` nào ngoài các dòng mô tả hành vi "reject
đúng như kỳ vọng" (đã lọc loại trừ false-positive trong log).

**Giới hạn quan trọng của bộ test này (đã nêu ở mục C):** `testAccountingCoreFixes.js` chỉ kiểm tra
HTTP response, không kiểm tra lại `ct00`/`ph11`/`acc_events` sau mỗi bước — chính vì vậy bộ test này
"PASS" trong khi mục C.6 phát hiện một dòng dữ liệu hỏng thật vẫn đang tồn tại trong `ct00`.

---

## H. Kết luận

| Lỗi | Trạng thái | Bằng chứng | Rủi ro còn lại |
| --- | --- | --- | --- |
| 1. Khóa kỳ vô hiệu khi Sửa/Xóa/Ghi sổ/Hủy ghi sổ | **PASS** | Mục B — đọc code + test thật (409 PERIOD_LOCKED) | Thấp — `assertPeriodOpen` chỉ ở tầng controller, không ở tầng service (defense-in-depth) |
| 2. Admin bypass khóa kỳ | **PASS** | Mục B — grep xác nhận không còn `role !== 'admin'` gắn với lock | Không |
| 3. VoucherService không kiểm TK tổng hợp/rác | **PASS** cho hạch toán mới; **1 dữ liệu hỏng cũ còn tồn tại** | Mục C — test thật + phát hiện C.6 | Trung bình — cần dọn 1 bút toán TK `152` (`stt_rec=APK10079281`) còn active trong `ct00` |
| 4. Thiếu UNIQUE `acc_events` | **CONDITIONAL — cần sửa trước khi vận hành đa chi nhánh** | Mục D — tái hiện thực tế bằng transaction test (đã rollback) | **Cao khi có ≥ 2 chi nhánh** — `FixedAssetService.postPeriod`/`ToolService.postPeriod` sẽ thất bại toàn bộ khi ghi sổ nhiều chi nhánh cùng kỳ |
| 5. Hoàn tác xóa trực tiếp `ct00`, mất lịch sử | **MITIGATED** (không phải FIXED) | Mục E — trigger xác nhận, nhưng thiếu `user_id`/lý do thực trong `ct00history` | Trung bình — không truy được ai/tại sao đã hủy ghi sổ với PK1/PT1/PC1/BC1/BN1 |
| 6. Thiếu FK vật lý `ct00` ↔ `dmtk`/`dmkh` | **DEFERRED** (chủ đích, có lý do) | `accounting-core-fixes.md` | Đã ghi nhận, cần audit dữ liệu mồ côi trước khi thêm FK (612/754 bảng thiếu PK theo Track B) |
| 7. Trạng thái hạch toán chưa nhất quán 0/1/2 | **DEFERRED** (chủ đích, có lý do) | `accounting-core-fixes.md` | Xác nhận thêm bằng chứng: `ct00.status` thực tế có cả `'2'` và `NULL` (9,220 dòng `PK3`) — xác nhận rủi ro này là có thật, không phải lý thuyết |
| 8. FX Revalue chưa ghi sổ tự động | **PASS** | Mục F.1 — xác minh 515/635 vs 5157/6357 bằng truy vấn `dmtk` thật | Thấp — 1 lỗ hổng SQL injection có sẵn từ trước (`branch` không tham số hóa) nay có thể ảnh hưởng ghi sổ, không phải chỉ xem trước |
| 9. Thiếu ghi sổ hàng loạt | **PASS** | Mục F.2 | Không đáng kể |
| 10. Thiếu đối chiếu tổng hợp | **PASS** | Mục F.3 | Thấp — không trả về danh sách chứng từ gây lệch; 1 điểm không nhất quán filter `status` giữa 3 hàm reconcile |

### Kết luận tổng thể: **CORE-P0 CONDITIONAL PASS**

Lý do không chọn "CORE-P0 PASS" thuần túy:

- Lỗi 4 (D) là một **regression thật, đã tái hiện bằng thực nghiệm**, sẽ chặn đứng nghiệp vụ TSCĐ/CCDC
  đa chi nhánh — đúng mô hình doanh nghiệp mục tiêu của dự án (đa chi nhánh). Đây không phải rủi ro lý
  thuyết mà là lỗi sẽ xảy ra ở lần đầu tiên có ≥ 2 chi nhánh phát sinh khấu hao/phân bổ CCDC cùng kỳ.
- Lỗi 3 (C.6) để lại một bút toán sai thật đang active trong sổ cái `MinERP_DEV`.
- Lỗi 5 nên được xếp lại từ ngầm định "đã xử lý" thành MITIGATED tường minh.

Lý do không chọn "CORE-P0 FAIL": các lỗi trên **không chặn vận hành single-branch hiện tại** (dữ liệu
dev hiện chỉ có chi nhánh `CTY`), có thể sửa nhanh (thêm `ma_dvcs` vào `source_ref` của FA/Tool,
dọn 1 dòng dữ liệu, bổ sung cột lý do vào `ct00history`), và 7/10 lỗi đã đạt PASS đầy đủ có bằng
chứng thực nghiệm.

**Điều kiện để chuyển "CORE-P0 PASS" không điều kiện:**

1. Sửa business-key của `acc_events` để bao gồm chi nhánh (khuyến nghị: nhúng `ma_dvcs` vào
   `source_ref` của `FA_DEP_POST`/`TOOL_ALLOC_POST`, theo đúng khuôn mẫu `fxRevalueService` đã làm).
2. Dọn dữ liệu `stt_rec=APK10079281` (TK `152` trong `ct00`) qua đúng quy trình unpost → delete.
3. Quyết định có cần bổ sung cột "lý do hủy ghi sổ" + `user_id` thật (không phải `HOST_NAME()`) vào
   `ct00history`/trigger hay chấp nhận rủi ro MITIGATED cho giai đoạn pilot.

Không thực hiện các bước sửa này trong phiên nghiệm thu — theo đúng yêu cầu "không thực hiện công
việc tiếp theo trong phiên này".

---

## Phụ lục — Đã xử lý cả 3 việc tồn đọng (theo yêu cầu người phụ trách sau khi đọc báo cáo, 2026-07-05)

Người phụ trách đã xem báo cáo và yêu cầu sửa cả 3 việc ngay. Đã thực hiện, có kiểm chứng trực tiếp
trên `MinERP_DEV`:

### 1. Sửa business key `acc_events` cho FA/Tool (mục D)

Nhúng `ma_dvcs` vào `source_ref`: `DEP:${period}` → `DEP:${period}:${dvcs}` (`fixedAssetService.js`),
`ALLOC:${period}` → `ALLOC:${period}:${dvcs}` (`toolService.js`) — cùng khuôn mẫu
`fxRevalueService.sourceRefFor()` đã làm đúng. Câu truy vấn `unpostPeriod` cập nhật để khớp cả định
dạng mới (`LIKE 'DEP:${period}:%'`) lẫn định dạng cũ (`= 'DEP:${period}'`, cho các sự kiện lịch sử
đã tồn tại trước khi sửa — hiện tất cả đều `status='0'`, không ảnh hưởng).

**Kiểm chứng lại đúng kịch bản đã tái hiện lỗi ở mục D** (transaction thử nghiệm, tự ROLLBACK, không
để lại dữ liệu): insert 2 dòng `acc_events` cùng `source_module='FA'`, khác `ma_dvcs`, dùng định dạng
`source_ref` MỚI (`DEP:REVIEWTEST:CTY` và `DEP:REVIEWTEST:BRANCH2`) — **cả hai insert đều thành
công**, xác nhận đã hết va chạm.

*Giới hạn còn lại:* chưa có test tự động end-to-end cho `FixedAssetService.postPeriod`/`ToolService.postPeriod`
với dữ liệu 2 chi nhánh thật (cần tạo fixture `fa_assets`/`tool_items` cho chi nhánh thứ 2) — mới
kiểm chứng ở tầng ràng buộc DB. Đề xuất bổ sung test này khi có dữ liệu đa chi nhánh thật.

### 2. Dọn dữ liệu hỏng (mục C.6)

Gọi đúng API sản phẩm (không thao tác SQL trực tiếp): `POST /vouchers/PK1/APK10079281/unpost` rồi
`DELETE /vouchers/PK1/APK10079281` bằng tài khoản admin (kỳ 2026/07 đang mở, không bị chặn khóa kỳ).
Xác nhận sau khi xóa: `ct00`/`ph11`/`ct11` cho chứng từ này còn **0 dòng**; `ct00history` có đúng 2
dòng backup mới (TK `152`↔`1111`, `date_del`=hôm nay) — dữ liệu được bảo toàn lịch sử, không mất
dấu vết, đúng quy trình.

### 3. Bổ sung cột kiểm toán vào `ct00history` (mục E)

**Migration 013** (`scripts/migrations/013_ct00history_audit_up.sql` / `_down.sql`, đã chạy trên
`MinERP_DEV`, đã xác nhận cột tồn tại qua `INFORMATION_SCHEMA.COLUMNS`): thêm
`ct00history.unposted_by VARCHAR(64) NULL` và `unpost_reason NVARCHAR(255) NULL`. Không sửa trigger
`trg_delete_ct00` (không có ngữ cảnh người dùng ứng dụng) — thay vào đó, `VoucherService.unpostVoucher`
và `PostingEngine.reverseEvent` tự `UPDATE ct00history SET unposted_by=..., unpost_reason=...
WHERE stt_rec=... AND unposted_by IS NULL` ngay sau `DELETE FROM ct00`, trong cùng transaction —
tránh dùng `SESSION_CONTEXT` (dù đã xác nhận SQL Server 13.0 hỗ trợ) vì rủi ro rò rỉ ngữ cảnh giữa
các transaction dùng chung connection pool của `mssql`.

Áp dụng cho **cả 8 nơi gọi `PostingEngine.reverseEvent`** (FA, CCDC, Lương, BHXH×2, FX, UNC, Closing)
— `username` vốn đã được truyền vào tất cả, nên `unposted_by` giờ được điền tự động ở mọi nơi, không
cần sửa gì thêm ở tầng gọi. `voucherController.unpostVoucher` nhận thêm `reason` tùy chọn từ
`req.body.reason` (không bắt buộc, không phá vỡ client hiện tại).

**Kiểm chứng bằng dữ liệu thật sau khi chạy lại `npm test` (12/12 PASS, exit code 0):**

```sql
-- FX Revalue unpost (qua PostingEngine.reverseEvent):
CL126070007  6357  unposted_by=admin  unpost_reason=NULL
-- Voucher unpost (qua VoucherService.unpostVoucher, batch-post cleanup):
APK10079288  1111  unposted_by=admin  unpost_reason=NULL
```

*Giới hạn còn lại (nêu rõ, không claim quá mức):* `unposted_by` (AI đã hủy ghi sổ) nay đã đúng ở
**mọi** đường hủy ghi sổ. `unpost_reason` (TẠI SAO) đã có cột + đã nối dây ở tầng API cho đường
`VoucherService.unpostVoucher` (PK1/PT1/PC1/BC1/BN1), nhưng **chưa có UI nhập lý do** ở bất kỳ nút
"Hủy ghi sổ" nào, và 7/8 nơi gọi `reverseEvent` (FA/CCDC/Lương/BHXH/FX/UNC/Closing) chưa nối `reason`
qua tầng controller của từng phân hệ — nên trong thực tế trường này sẽ luôn là NULL cho đến khi bổ
sung UI. Đây là công việc UI/UX bổ sung, cố ý không làm trong đợt sửa lỗi lõi này để giữ phạm vi hẹp
đúng 3 việc đã thống nhất — đề xuất một ticket riêng nếu cần "lý do" thực sự bắt buộc trước
PRODUCTION READY.

### Kết luận sau khi sửa

Với cả 3 việc trên đã xử lý và kiểm chứng bằng thực nghiệm, kết luận nghiệm thu commit `38e2098`
(cộng phần sửa bổ sung này) nâng từ **CORE-P0 CONDITIONAL PASS** lên **CORE-P0 PASS** cho phần cơ chế
(business key acc_events, dữ liệu sạch, có `unposted_by`). Phần "lý do hủy ghi sổ" qua UI vẫn là một
hạng mục P2 còn mở, không chặn go-live.
