# Xử lý an toàn bút toán active dùng TK tổng hợp 152 — `APK10079281` (+ `APK10079282`)

**Phạm vi:** Điều tra và xử lý an toàn 2 bút toán active dùng tài khoản tổng hợp `152` trong
`MinERP_DEV`. Không sửa `acc_events`, không sửa `ct00history`, không phát triển chức năng mới.
**Ngày thực hiện:** 2026-07-05

---

## A. Điều tra

### A.1 — Toàn bộ bảng tham chiếu `stt_rec` = `APK10079281` / `APK10079282`

Quét trực tiếp (read-only, dynamic SQL) toàn bộ 262 bảng trong `MinERP_DEV` có cột tên `stt_rec`
(bao gồm cả bảng legacy `x_*`/`Imex*` từ hệ thống khảo sát cũ), khớp chính xác 2 giá trị:

| Bảng | Khớp | Vai trò |
| --- | --- | --- |
| `ph11` | Có (trước khi xử lý) | Đầu phiếu PK1 |
| `ct11` | Có (trước khi xử lý) | Chi tiết phiếu PK1 |
| `ct00` | Có (trước khi xử lý) | Sổ cái — nơi TK tổng hợp `152` bị ghi sai |
| `ct00history` | Có | Lịch sử xóa `ct00` (trigger `trg_delete_ct00` tự backup) |
| `x_ph11` | Có (2 dòng, chỉ cột `stt_rec` có giá trị, mọi cột khác NULL) | **Phát hiện ngoài phạm vi** — bảng legacy, không có trigger nào trên `ph11` ghi vào đây (đã kiểm tra `sys.triggers`), không được tham chiếu ở bất kỳ đâu trong source code ứng dụng (`grep` toàn bộ `src/`). Có 6.070 dòng, không rõ cơ chế nào tạo ra — **không thuộc phạm vi xử lý của task này**, đề xuất một ticket điều tra riêng cho toàn bộ nhóm bảng `x_*` (khả năng là snapshot backup thủ công lúc tạo `MinERP_DEV`, không phải dữ liệu nghiệp vụ). Không sửa/xóa gì ở đây. |

Không còn bảng nào khác trong 262 bảng quét được có dòng khớp 2 `stt_rec` này.

### A.2 — Chứng từ nguồn, người/tiến trình tạo, thời điểm, số tiền, TK đối ứng, chi nhánh, trạng thái

**`APK10079281`** (`so_ct = 'TEST_SUMMARY'`):

| Trường | Giá trị | Bằng chứng |
| --- | --- | --- |
| Loại chứng từ | PK1 (Phiếu kế toán) | `ph11` |
| Số tiền | 50.000 VNĐ | `ct00`/`ct11` |
| TK ghi sai / TK đối ứng | `152` (tổng hợp, có TK con `15211..15219`, `1521`, `1522`, `1523`) ↔ `1111` (Tiền mặt VNĐ) | `ct00history` (đã xóa khỏi `ct00`) |
| Chi nhánh | `CTY` | `ct00history.ma_dvcs` |
| Người/tiến trình tạo | **Script test tự động** `src/config/testAccountingCoreFixes.js` (test case "[Lỗi 3]") chạy qua API dưới định danh `admin` | `audit_logs`: `CREATE ph11 APK10079281` lúc `2026-07-05 16:17:27.770`, `ip_address='::1'` (localhost), `new_values` khớp CHÍNH XÁC payload test (`so_ct=TEST_SUMMARY`, `dien_giai=Test TK tổng hợp`, `t_tien=0`) |
| Bị ghi sổ (bug) | Có — `POST ph11 APK10079281 {"status":"0"}→{"status":"2"}` lúc `16:17:27.810`, **40ms sau CREATE** | `audit_logs` — xảy ra trong lúc gỡ bug trim-padding của `validateDetailAccount` (xem `accounting-core-fixes.md`), tại thời điểm đó kiểm tra chưa chặn được TK `152` |
| Cleanup gốc thất bại | Có — script gọi `DELETE` ngay sau nhưng **không unpost trước và không kiểm tra kết quả**; `deleteVoucher` từ chối xóa chứng từ `status='2'` nên xóa thất bại âm thầm, không có bản ghi `audit_logs` nào cho DELETE ngay sau đó | Không có dòng `DELETE`/`UNPOST` nào trong khoảng 16:17:27 → 19:39:24 |
| `acc_events` liên quan | Không có (0 dòng) | `VoucherService` (PK1..BN1) không dùng `acc_events`, chỉ `PostingEngine` (FA/CCDC/Lương/BHXH/FX/UNC/Closing) mới dùng |
| Trạng thái hiện tại | **Đã xử lý xong** — 0 dòng còn lại ở `ct00`/`ph11`/`ct11` | Xem mục B |

**`APK10079282`** (`so_ct = 'DEBUG152'`, phát hiện thêm trong lúc quét A.1 — cùng lớp lỗi, liền kề `stt_rec`):

| Trường | Giá trị | Bằng chứng |
| --- | --- | --- |
| Loại chứng từ | PK1 | `ph11` |
| Số tiền | 50.000 VNĐ | `ct00`/`ct11` |
| TK ghi sai / TK đối ứng | `152` ↔ `1111` | `ct00` (trước xử lý) |
| Chi nhánh | `CTY` | `ct00` |
| Người/tiến trình tạo | **Thao tác debug thủ công** (không khớp payload của bất kỳ script test nào trong repo — `dien_giai='debug'`, `so_ct='DEBUG152'` là các giá trị đặt tay, không phải mẫu sinh tự động) qua API dưới định danh `admin` | `audit_logs`: `CREATE ph11 APK10079282` lúc `16:18:29.987`, `ip_address='::1'`, `new_values={"so_ct":"DEBUG152","dien_giai":"debug","t_tien":0}` |
| Bị ghi sổ (bug) | Có — `POST` thành công lúc `16:18:30.373`, ngay sau CREATE | `audit_logs` |
| Cleanup gốc | **Không có** — không một lần `UNPOST`/`DELETE` nào được gọi từ 16:18:30 cho tới khi xử lý trong task này | `audit_logs` không có dòng nào sau `POST` cho tới bản ghi xử lý của task này |
| `acc_events` liên quan | Không có (0 dòng) | như trên |
| Trạng thái hiện tại | **Đã xử lý xong trong task này** | Xem mục B |

### A.3 — Phân loại

**Kết luận: Cả hai là dữ liệu sinh ra từ bug + sót lại từ test/debug — KHÔNG phải chứng từ nghiệp vụ
thật.** Căn cứ:

- `t_tien = 0` ở đầu phiếu, không có `ma_kh` (đối tác) — chứng từ nghiệp vụ thật của PK1 luôn có số
  tiền và ngữ cảnh nghiệp vụ cụ thể.
- `dien_giai` ghi rõ ràng là dữ liệu thử nghiệm ("Test TK tổng hợp", "debug").
- Người tạo là `admin` qua `ip_address='::1'` (localhost) — trùng khớp với các phiên phát triển/gỡ
  lỗi đang chạy server cục bộ, không phải phiên làm việc nghiệp vụ thực tế của kế toán viên.
- Thời điểm tạo (`16:17`–`16:18` ngày 2026-07-05) nằm **chính giữa** cửa sổ phát triển/gỡ bug
  trim-padding đã ghi nhận trong `accounting-core-fixes.md` (commit `38e2098` lúc `16:46:56`).
- Payload `APK10079281` khớp nguyên văn với test case "[Lỗi 3]" hiện có trong
  `src/config/testAccountingCoreFixes.js`.

Không có bằng chứng nào cho thấy đây là chứng từ nghiệp vụ thật hoặc dữ liệu chưa rõ nguồn gốc —
không cần dừng để chờ phê duyệt theo nhánh "chứng từ nghiệp vụ thật" hoặc báo BLOCKED.

---

## B. Xử lý

### Nguyên tắc đã áp dụng

Không viết script SQL xóa trực tiếp mới. Sử dụng lại chính cơ chế ứng dụng đã có — an toàn hơn một
script tay vì đã tự động: chạy trong transaction, xóa đúng thứ tự bảng (`ct00` → header/detail qua
`unpostVoucher` rồi `deleteVoucher`), tự kiểm tra điều kiện trạng thái/khóa kỳ trước khi xóa, và tự
ghi `audit_logs` đầy đủ — đúng tinh thần "xóa đúng thứ tự, ghi audit đầy đủ" mà không cần phát triển
thêm công cụ mới.

### `APK10079281` — đã xử lý trước đó (2026-07-05 19:39:24, trong phiên nghiệm thu trước)

1. Kiểm tra khóa kỳ: kỳ `2026/07` đang **mở** (`status='open'`) — không bị chặn.
2. `POST /vouchers/PK1/APK10079281/unpost` → `{"success":true}` — xóa 2 dòng `ct00`, trigger tự
   backup sang `ct00history`, `ph11.status` về `'0'`.
3. `DELETE /vouchers/PK1/APK10079281` → `{"success":true}` — xóa `ph11` + `ct11`.
4. Xác nhận sau xử lý: `ct00`=0, `ph11`=0, `ct11`=0, `acc_events`=0, `ct00history`=2 (dòng backup).

*(`unposted_by`/`unpost_reason` của lần này là `NULL` vì migration 013 — bổ sung 2 cột này vào
`ct00history` — được tạo SAU thời điểm xử lý `APK10079281`, cùng trong phiên nghiệm thu trước.)*

### `APK10079282` — xử lý trong task này (2026-07-05 20:26:27)

**Số dòng dự kiến trước khi xóa** (đã truy vấn trước khi thao tác):

| Bảng | Trước |
| --- | --- |
| `ct00` | 2 |
| `ph11` | 1 |
| `ct11` | 2 |
| `acc_events` | 0 |
| `ct00history` | 2 *(từ một chu kỳ tái sử dụng `stt_rec` không liên quan trước đó — xem Phụ lục)* |

**Thao tác:**

1. Kiểm tra khóa kỳ `2026/07`: `open` — không bị chặn.
2. `POST /vouchers/PK1/APK10079282/unpost` kèm `reason` mô tả rõ lý do dọn dẹp → `{"success":true}`.
3. `DELETE /vouchers/PK1/APK10079282` → `{"success":true}`.

**Số dòng thực tế sau khi xóa** (khớp đúng dự kiến — không cần rollback):

| Bảng | Sau | Chênh lệch dự kiến | Khớp? |
| --- | --- | --- | --- |
| `ct00` | 0 | −2 | ✅ |
| `ph11` | 0 | −1 | ✅ |
| `ct11` | 0 | −2 | ✅ |
| `acc_events` | 0 | 0 | ✅ |
| `ct00history` | 4 | +2 | ✅ |

**Kiểm tra toàn cục cuối cùng** (không còn TK tổng hợp active ở bất kỳ đâu trong `ct00`):

```sql
SELECT COUNT(*) FROM ct00 WHERE RTRIM(tk)='152' OR RTRIM(tk_du)='152';
-- kết quả: 0
```

### Phương án rollback (không cần dùng tới)

Vì thao tác đi qua API sản phẩm (không phải script SQL tay), rollback tự nhiên là: nếu số dòng sau
khi xóa không khớp dự kiến, **không có bước xóa thủ công tiếp theo nào được thực hiện** — mỗi lệnh
(`unpost`, `delete`) đã tự nằm trong transaction riêng của nó (xem `voucherController.js`); nếu một
bước trả về lỗi, transaction của chính bước đó tự rollback, và bước sau sẽ không được gọi. Đã xác
nhận thực tế: cả hai lệnh trả `success:true` và số dòng khớp chính xác dự kiến — không phát sinh
tình huống cần rollback.

---

## C. Gia cố test cleanup

Rà soát toàn bộ test hiện có gọi `unpost`/`DELETE` cho voucher PK1 (nguồn gốc của lỗi này) và áp
dụng các yêu cầu bắt buộc:

| # | Yêu cầu | Đã áp dụng ở đâu |
| --- | --- | --- |
| 1 | Cleanup phải kiểm tra số dòng bị xóa | `testAccountingCoreFixes.js` (Lỗi 3, Lỗi 9), `testStability.js` (TEST 3): mọi bước `unpost`/`delete` nay đều `check(...)`/`throw` trên `response.status`/`response.body.success`, không gọi API rồi bỏ qua kết quả nữa |
| 2 | Cleanup lỗi phải làm test fail | `testStability.js` TEST 3: `throw new Error(...)` nếu unpost/delete/reread thất bại (dừng cả suite, đúng cơ chế exit code hiện có). `testAccountingCoreFixes.js`: `check(...)` ghi nhận FAIL bình thường; riêng kịch bản "post lẽ ra phải bị chặn nhưng lại thành công" (đúng kịch bản đã gây ra APK10079281/282) có thêm `process.exit(1)` ngay nếu cleanup sau đó cũng thất bại — không để test PASS âm thầm trong tình huống nghiêm trọng nhất |
| 3 | Sau test phải truy vấn xác nhận không còn dữ liệu | Thêm bước `GET /vouchers/PK1/:id` xác nhận `404` sau mỗi `DELETE`, ở cả 3 vị trí đã sửa |
| 4 | Không dùng database nghiệp vụ chung nếu có thể dùng DB test riêng | **Không áp dụng được trong phạm vi task này** — toàn bộ 10 bộ test hiện có là E2E qua HTTP nhắm vào server đang chạy trên `MinERP_DEV`, không có kiến trúc DB test riêng; tách riêng là một thay đổi kiến trúc lớn hơn nhiều so với phạm vi "xử lý dữ liệu + gia cố cleanup" của task này — không thực hiện, ghi nhận là hạn chế cấu trúc hiện tại |
| 5 | Ưu tiên transaction rollback hoặc fixture riêng | Không tái cấu trúc (lý do như mục 4) — bù lại bằng mục 7 (kiểm tra toàn cục) làm lưới an toàn không phụ thuộc cách mỗi test tạo/dọn dữ liệu |
| 6 | Không để `finally` nuốt lỗi cleanup | Không có `try/finally` nào bọc quanh các bước cleanup đã sửa — lỗi throw thẳng ra ngoài, làm suite dừng đúng như test hiện có vốn hoạt động (không có cleanup nào chạy trong `finally` trong 3 file đã sửa) |
| 7 | Kiểm tra toàn cục: không còn `ct00` active dùng TK tổng hợp do test tạo | Thêm assertion mới trong `testAccountingCoreFixes.js` sau mục Lỗi 3: gọi `GET /reports/trial-balance` cho TK `152` trong ngày chạy test, assert `period_no=0 AND period_co=0` — bắt được cả dữ liệu debug thủ công còn sót (như `APK10079282`), không chỉ dữ liệu do chính lần chạy hiện tại sinh ra |

`testVouchers.js` đã kiểm tra kết quả `unpost`/`delete` từ trước (dùng `throw` khi `!success`) — xác
nhận qua đọc code, không cần sửa.

**Kết quả sau khi gia cố:** `npm test` chạy lại toàn bộ — **exit code 0**, `testAccountingCoreFixes.js`
tăng từ 12 → 22 assertion (thêm 10 kiểm tra cleanup/toàn cục), tất cả PASS.

---

## D. Bằng chứng không còn dữ liệu hỏng

```sql
-- Không còn dòng nào của cả 2 stt_rec trong bảng nghiệp vụ:
SELECT COUNT(*) FROM ct00  WHERE stt_rec IN ('APK10079281','APK10079282');  -- 0
SELECT COUNT(*) FROM ph11  WHERE stt_rec IN ('APK10079281','APK10079282');  -- 0
SELECT COUNT(*) FROM ct11  WHERE stt_rec IN ('APK10079281','APK10079282');  -- 0

-- Không còn bất kỳ bút toán active nào (của bất kỳ chứng từ nào) dùng TK tổng hợp 152:
SELECT COUNT(*) FROM ct00 WHERE RTRIM(tk)='152' OR RTRIM(tk_du)='152';       -- 0

-- Lịch sử vẫn được bảo toàn đầy đủ (không mất dấu vết kiểm toán):
SELECT COUNT(*) FROM ct00history WHERE stt_rec IN ('APK10079281','APK10079282'); -- 6
```

---

## Phụ lục — Một hạn chế phát hiện trong lúc xử lý (không sửa trong task này)

`ct00history.unposted_by`/`unpost_reason` (thêm ở migration 013, phiên trước) được ứng dụng cập
nhật bằng `UPDATE ... WHERE stt_rec = @stt_rec AND unposted_by IS NULL` ngay sau mỗi lần unpost.
Vì `stt_rec` là giá trị **được tái sử dụng** qua nhiều chu kỳ tạo/xóa test không liên quan (đã thấy
rõ qua `audit_logs` — cùng một `stt_rec` được strings CREATE/POST/UNPOST/DELETE cho hàng chục
voucher test khác nhau trong 2 ngày), câu `UPDATE` này có thể gán nhầm `unposted_by`/`unpost_reason`
của lần unpost **hiện tại** cho các dòng lịch sử cũ hơn, không liên quan, cùng `stt_rec`, vẫn còn
`unposted_by IS NULL` từ trước khi migration 013 tồn tại. Đã quan sát trực tiếp: khi xử lý
`APK10079282`, 2 dòng `ct00history` cũ (từ một chu kỳ test khác lúc `16:17:27`, hoàn toàn không liên
quan tới TK 152) bị gán chung lý do "Dọn dữ liệu debug thủ công (DEBUG152)..." cùng với 2 dòng đúng
của lần xử lý này.

**Không sửa trong task này** — vì yêu cầu rõ ràng "không sửa `ct00history`", và vì sửa đúng cách đòi
hỏi thay đổi logic khớp dòng trong `voucherService.js`/`postingEngine.js` (ví dụ giới hạn `UPDATE`
theo mốc thời gian gần nhất thay vì chỉ `stt_rec + IS NULL`) — vượt phạm vi "xử lý dữ liệu + gia cố
cleanup" đã giao. Ghi nhận làm một hạng mục sửa riêng cho lần sau.
