# Xử lý 10 lỗi lõi hạch toán (03-accounting-core-audit.md) — 2026-07-05

Theo yêu cầu, đã xử lý toàn bộ 10 phát hiện của `03-accounting-core-audit.md` (Track B).
8/10 đã sửa/triển khai trực tiếp trên MinERP_DEV; 2/10 (Lỗi 6, 7) cố ý **hoãn** với lý do
cụ thể bên dưới — không phải bỏ sót.

## Đã xử lý

| # | Mô tả | Xử lý | File chính |
| --- | ------- | ------- | ----------- |
| 1 | Khóa kỳ vô hiệu khi Sửa/Xóa/Ghi sổ/Hủy ghi sổ | Thêm `assertPeriodOpen()` (chuyển vào `periodService.js` dùng chung) vào `updateVoucher`, `deleteVoucher`, `postVoucher`, `unpostVoucher`, `createVoucher` — **và mở rộng sang cả TSCĐ, CCDC, Lương, BHXH** (audit gốc chỉ nêu voucherController nhưng cùng lỗi tồn tại ở các phân hệ khác) | `voucherController.js`, `periodService.js`, `fixedAssetService.js`, `toolService.js`, `payrollService.js`, `insuranceService.js` |
| 2 | Admin bypass khóa kỳ | Bỏ hoàn toàn điều kiện `req.user.role !== 'admin'` quanh kiểm tra khóa kỳ — áp dụng cho mọi người dùng. Admin muốn sửa dữ liệu kỳ đã khóa phải Mở lại kỳ trước (có audit trail `period_unlock_log`), không bypass âm thầm | `voucherController.js` |
| 3 | VoucherService không kiểm soát TK tổng hợp/TK rác | Export `validateDetailAccount()` từ `postingEngine.js`, gọi kiểm tra từng TK/TK đối ứng trước khi ghi `ct00` trong `VoucherService.postVoucher` | `postingEngine.js`, `voucherService.js` |
| 4 | Thiếu ràng buộc chống ghi trùng `acc_events` | Migration 012: **filtered unique index** `UX_acc_events_active_source ON acc_events(source_module, source_ref) WHERE status='2'` — không dùng UNIQUE thường vì thiết kế hợp lệ cho phép nhiều dòng lịch sử (post→reverse→re-post), chỉ cấm 2 dòng ĐANG active cùng lúc. Đã kiểm tra không có dữ liệu vi phạm trước khi thêm | `scripts/migrations/012_*.sql` |
| 5 | Hoàn tác bằng xóa trực tiếp `ct00` — mất lịch sử trên sổ cái chính | **Không sửa cơ chế ghi/xóa hiện tại** (rủi ro cao trên 65k+ giao dịch thật — xem lý do trong mục "Cân nhắc kỹ thuật" bên dưới). Thay vào đó: bổ sung API + UI đọc trực tiếp `ct00history` (bảng lịch sử đã có sẵn qua trigger `trg_delete_ct00`, trước đây không có nơi tra cứu) — "Lịch sử hạch toán đã hủy" | `reportController.getReversalHistory`, UI `loadReversalHistoryView` |
| 8 | FX Revalue chỉ preview, chưa ghi sổ tự động | Thêm `postFxRevalue()`/`unpostFxRevalue()` — ghi toàn bộ dòng chênh lệch qua Posting Engine trong 1 event (`FX_REVALUE`, ma_ct `CL1`), kiểm tra khóa kỳ; nút "Ghi sổ đánh giá lại" / "Hủy ghi sổ" trong UI | `fxRevalueService.js`, `fxRevalueController.js`, migration 012 (posting rule) |
| 9 | Thiếu ghi sổ hàng loạt | `POST /api/v1/vouchers/:type/batch-post` — mỗi chứng từ xử lý trong transaction riêng (lỗi 1 chứng từ không rollback các chứng từ khác); UI tại menu "Ghi sổ hàng loạt" (trước đây là placeholder trống) | `voucherController.batchPostVouchers`, UI `loadBatchPostView` |
| 10 | Thiếu đối chiếu tự động `ct00` ↔ sổ chi tiết | `GET /api/v1/reconcile/summary?period=YYYYMM` — gộp 3 hàm `reconcile()` đã có sẵn (TSCĐ, CCDC) + hàm mới viết cho Lương (334 theo `tk_334` so với `ma_ct='LG1'`); hiển thị trong "Đối Chiếu & Khóa Sổ" | `reconcileController.js`, `payrollService.reconcile()`, UI trong `loadReconcileCloseView` |

## Cố ý hoãn (không phải bỏ sót)

### Lỗi 6 — Thiếu FK vật lý giữa `ct00` và `dmtk`/`dmkh`

**Lý do hoãn:** `ct00` không có bất kỳ PRIMARY KEY hay UNIQUE constraint nào (xác nhận qua
`sys.indexes`), và đây là bảng kế thừa từ hệ thống khảo sát cũ với ~65.000 giao dịch thật.
Track B's `02-database-audit.md` ghi nhận **612/754 bảng gốc thiếu Primary Key** — đây là vấn đề
toàn hệ thống, không riêng `ct00`. Thêm FK vật lý đòi hỏi:

1. Audit toàn bộ dữ liệu `ct00.tk`/`ct00.tk_du`/`ct00.ma_kh` xem có bản ghi mồ côi (tham chiếu
   tài khoản/đối tác đã xóa hoặc đổi mã) hay không — chưa thực hiện.
2. Nếu có mồ côi, phải quyết định xử lý (sửa dữ liệu gốc? nới lỏng constraint?) — cần phê duyệt
   theo đúng quy trình CLAUDE.md (không tự ý sửa dữ liệu production-derived).
3. `validateDetailAccount` (Posting Engine) + kiểm tra mới trong VoucherService (Lỗi 3) đã chặn
   **toàn bộ ghi mới** vào TK không tồn tại/TK tổng hợp — phần rủi ro lớn nhất (ghi mới sai) đã
   được xử lý ở tầng ứng dụng. FK vật lý chỉ còn giá trị bổ sung cho dữ liệu *sửa trực tiếp
   trong DB* ngoài luồng ứng dụng, rủi ro thấp hơn nhiều.

**Đề xuất:** lập ticket audit orphan riêng trước khi thêm FK — không rush trong phiên này.

### Lỗi 7 — Chuẩn hóa trạng thái chứng từ (`0`/`2` số vs `draft`/`posted` chuỗi)

**Lý do hoãn:** đây là vấn đề kiến trúc toàn hệ thống, không phải một bug cụ thể có thể sửa
bằng một patch nhỏ. Trạng thái số (`'0'`/`'2'`) được dùng xuyên suốt ~15 bảng chứng từ gốc
(`ph11`, `ph41`, `ph46`, `ph51`, `ph56`...) và mọi query/report/service hiện có đều giả định
định dạng này. Chuẩn hóa đúng cách đòi hỏi:

1. Thiết kế bảng ánh xạ trạng thái chuẩn (hoặc view) cho toàn hệ thống.
2. Rà soát và sửa **mọi** điểm đọc/ghi trạng thái (voucherController, voucherService, 5 service
   phân hệ mới, toàn bộ report) — phạm vi tương đương một đợt refactor riêng, rủi ro cao nếu làm
   vội trong lúc hệ thống đang có 65k+ giao dịch thật.

**Đề xuất:** đưa vào kế hoạch riêng (P2, không khẩn cấp — đây là vấn đề bảo trì/nhất quán code,
không phải rủi ro sai số liệu kế toán).

## Cân nhắc kỹ thuật quan trọng — vì sao không đổi cơ chế xóa trực tiếp (Lỗi 5) thành "bút toán đảo"

Đã cân nhắc phương án đổi `unpostVoucher`/`PostingEngine.reverseEvent` từ xóa dòng `ct00` sang
chèn bút toán đảo (giữ dòng gốc, thêm dòng ngược dấu). Về mặt kỹ thuật khả thi (bảng `ct00`
không có PK/UNIQUE nên không vướng ràng buộc), nhưng phát hiện một xung đột kiến trúc cụ thể:
`VoucherService.postVoucher` bước 1 luôn `DELETE FROM ct00 WHERE stt_rec=X` trước khi ghi lại
(dọn dữ liệu cũ phòng ngừa ghi trùng) — vì `stt_rec` của PK1/PT1/PC1/BC1/BN1 **cố định suốt vòng
đời chứng từ** (không đổi qua các lần sửa/ghi sổ lại, khác với Posting Engine luôn sinh `stt_rec`
mới mỗi lần `postEvent`). Nếu thêm dòng đảo khi hủy ghi sổ, lần ghi sổ lại tiếp theo (sau khi sửa
chứng từ) sẽ **tự xóa luôn cả dòng đảo vừa thêm** (cùng `stt_rec`) — không đạt được mục tiêu giữ
vết. Giải quyết đúng đòi hỏi đổi cơ chế sinh `stt_rec` cho mỗi lần ghi sổ (cấp danh tính mới thay
vì tái sử dụng) — thay đổi kiến trúc lớn hơn nhiều so với phạm vi "sửa lỗi" của phiên này. Do đó
chọn phương án an toàn hơn: giữ nguyên cơ chế ghi/xóa, bổ sung khả năng **tra cứu đầy đủ lịch sử**
(đã có sẵn qua `ct00history` + trigger) — đạt được yêu cầu "kiểm toán khắt khe" mà không đổi hành
vi ghi sổ đang chạy ổn định trên dữ liệu thật.

## Bug phát sinh trong lúc sửa (được phát hiện và xử lý luôn)

Việc bật kiểm tra `validateDetailAccount` trong `VoucherService` (Lỗi 3) làm lộ 3 vấn đề tiềm ẩn
trước đó im lặng bỏ qua:

| Bug | Nguyên nhân | Xử lý |
| ----- | ------------- | ------- |
| `validateDetailAccount` không chặn được TK tổng hợp khi gọi từ VoucherService | `tk_i` đọc từ cột `ct11.tk_i` (kiểu CHAR cố định độ dài, đệm khoảng trắng — vd `"152             "`), nhưng query `LIKE @tk + '%'` trong `validateDetailAccount` không tự trim, nên pattern dò "có TK con" luôn sai khớp | Trim `tk`/`tk_du` trước khi gọi `validateDetailAccount` trong `voucherService.js` |
| FX Revalue post báo lỗi "TK 515 là tài khoản tổng hợp" | `fxRevalueService.computeFxPositions` (code có từ trước) hard-code TK tổng hợp `515`/`635` làm định khoản đề xuất thay vì TK chi tiết | Đổi sang `5157` (Chênh lệch lãi tỷ giá chưa thực hiện) / `6357` (Chênh lệch lỗ tỷ giá chưa thực hiện) — đúng TK đã có sẵn trong hệ thống tài khoản cho mục đích này |
| FX Revalue post báo lỗi "TK 51111 không hợp lệ" (TK doanh thu) | `computeFxPositions` (code có từ trước) không lọc theo bản chất khoản mục tiền tệ — quét mọi TK có phát sinh ngoại tệ kể cả doanh thu/chi phí, sai với chuẩn mực (chỉ khoản mục tiền tệ: tiền, phải thu, phải trả mới đánh giá lại) | Thêm điều kiện lọc theo `FX_ACCOUNT_PREFIXES` (hằng số đã khai báo sẵn nhưng chưa từng được áp dụng làm điều kiện WHERE) |
| `reconcile/summary` báo lỗi "Invalid column name 'tk_334'" | `tk_334` thực ra nằm ở bảng `hr_employees`, không phải `pr_run_lines` (nhầm khi viết hàm `PayrollService.reconcile` mới) | Sửa query JOIN thêm `hr_employees` |
| `reversal-history` trả về 0 dòng dù có dữ liệu | Truy vấn cùng ngày (`fromDate=toDate=hôm nay`) nhưng `toDate` bị cắt về nửa đêm UTC trong khi `date_del` có giờ:phút thực — mọi dòng sau 00:00:00 bị loại | `toDate` cộng thêm 23:59:59.999 trước khi so sánh |
| 2 test có sẵn (`testVouchers.js`, `testStability.js`) tự nhiên fail sau khi bật Lỗi 3 | Cả hai vốn dùng nhầm TK tổng hợp (`152`, `1521`, `1121` đều có TK con) làm dữ liệu test — trước đây "pass" chỉ vì validate chưa tồn tại | Đổi sang TK chi tiết thật: `15211`/`15212`/`1111`/`1112` |

## Test

- 5 test hiện có (login/vouchers/reports/stability) — PASS (2 file cần sửa dữ liệu test, xem trên).
- 5 test banking (migration/acceptance/menu/accounts/UNC workflow) — PASS.
- 1 test mới `src/config/testAccountingCoreFixes.js` (12 kiểm tra: khóa kỳ, TK tổng hợp, batch
  post, lịch sử hủy, đối chiếu tổng hợp, FX post/unpost cân đối) — PASS, đã thêm vào `npm test`.
- Tổng cộng `npm test` chạy 10 bộ — tất cả PASS, exit code 0.
- Xem `08-acceptance-results.md` cho bảng nghiệm thu chi tiết.

## Cập nhật sau nghiệm thu độc lập (2026-07-05, xem `acceptance/COMMIT-38e2098-INDEPENDENT-REVIEW.md`)

Nghiệm thu độc lập commit `38e2098` phát hiện 3 điểm cần đính chính so với tóm tắt ở trên:

1. **Lỗi 4 (UNIQUE `acc_events`) không PASS vô điều kiện.** Business key
   `(source_module, source_ref)` thiếu `ma_dvcs`, trong khi `FixedAssetService.postPeriod` và
   `ToolService.postPeriod` chủ đích ghi nhiều `acc_events` cùng `source_ref` (`DEP:${period}`,
   `ALLOC:${period}`) cho các chi nhánh khác nhau trong **cùng một transaction**. Đã tái hiện thực
   nghiệm (insert thử 2 dòng khác `ma_dvcs`, cùng `source_ref`, trong transaction tự rollback):
   dòng thứ hai bị chặn bởi chính unique index mới thêm → khi có ≥ 2 chi nhánh phát sinh khấu
   hao/phân bổ CCDC cùng kỳ, `postPeriod` sẽ rollback toàn bộ, không chi nhánh nào ghi sổ được.
   Dòng "Đã kiểm tra không có dữ liệu vi phạm trước khi thêm" ở mục 4 phía trên chỉ đúng cho dữ
   liệu **hiện có** (chỉ 1 chi nhánh `CTY`), không phải cho thiết kế đa chi nhánh mà dự án hướng
   tới. Khuyến nghị: nhúng `ma_dvcs` vào `source_ref` của 2 sự kiện này (theo đúng khuôn mẫu
   `fxRevalueService.sourceRefFor()` đã làm đúng).
2. **Lỗi 5 nên gọi là MITIGATED, không phải đã xử lý xong.** `trg_delete_ct00` chỉ lưu
   `HOST_NAME()` (tên máy chủ DB, không phải user nghiệp vụ) và không có cột lưu lý do hủy ghi sổ.
   `PostingEngine.reverseEvent` có lưu `reversed_by`/`reversed_at` vào `acc_events` (đủ cho
   FA/CCDC/Lương/BHXH/FX/UNC/Closing) nhưng `VoucherService.unpostVoucher` (PK1/PT1/PC1/BC1/BN1 —
   nhóm chứng từ lớn nhất) không lưu ai/tại sao đã hủy ghi sổ ở đâu cả.
3. **Phát hiện dữ liệu hỏng còn sót lại:** một bút toán thật vào TK tổng hợp `152`
   (`stt_rec=APK10079281`, `so_ct='TEST_SUMMARY'`, ngày 2026-07-05 16:17 — trước thời điểm commit)
   vẫn đang active trong `ct00`/`ph11` của `MinERP_DEV`, phát sinh từ một lần chạy test trong lúc
   gỡ bug trim-padding khi bước dọn dẹp của test không kiểm tra kết quả `DELETE`. Cần xử lý qua
   đúng quy trình unpost → delete, xem chi tiết mục C.6 của báo cáo nghiệm thu độc lập.

Xem đầy đủ bằng chứng, phương pháp tái hiện, và các mục PASS khác đã xác nhận (Period Lock, FX
515/635→5157/6357 xác minh bằng `dmtk` thật, Batch Post, Reconcile) tại
`acceptance/COMMIT-38e2098-INDEPENDENT-REVIEW.md`.

## Đã xử lý cả 3 điểm đính chính (2026-07-05, sau khi người phụ trách duyệt)

- **Lỗi 4:** `source_ref` của `FA_DEP_POST`/`TOOL_ALLOC_POST` nay nhúng `ma_dvcs`
  (`DEP:${period}:${dvcs}` / `ALLOC:${period}:${dvcs}`) — đã tái hiện lại đúng kịch bản va chạm cũ
  bằng transaction thử nghiệm và xác nhận hết va chạm với định dạng mới.
- **Dữ liệu hỏng (`stt_rec=APK10079281`, TK `152`):** đã dọn qua đúng quy trình unpost → delete
  bằng API sản phẩm (không sửa SQL trực tiếp); `ct00`/`ph11`/`ct11` còn 0 dòng, `ct00history` giữ
  đủ 2 dòng lịch sử.
- **Lỗi 5:** Migration 013 (`scripts/migrations/013_ct00history_audit_*.sql`, đã chạy) thêm
  `ct00history.unposted_by`/`unpost_reason`. `VoucherService.unpostVoucher` và
  `PostingEngine.reverseEvent` (cả 8 nơi gọi) tự cập nhật 2 cột này ngay sau `DELETE FROM ct00`,
  cùng transaction. Đã xác nhận bằng dữ liệu thật: `unposted_by='admin'` được ghi đúng ở cả đường
  Voucher lẫn Posting Engine. `unpost_reason` có cột + đã nối API cho voucher, nhưng chưa có UI nhập
  lý do ở bất kỳ đâu — để ngỏ như một hạng mục P2 riêng.
- `npm test` chạy lại đầy đủ 10 bộ sau khi sửa — **12/12 PASS** (bộ accounting-core-fixes), exit
  code 0. Chi tiết đầy đủ ở phần "Phụ lục" cuối `acceptance/COMMIT-38e2098-INDEPENDENT-REVIEW.md`.
