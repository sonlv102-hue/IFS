# Biên bản nghiệm thu — AUDIT-LIMIT-T01: Rà soát chủ động lỗi "limit cứng che dữ liệu"

**Ngày:** 2026-07-08

## Bối cảnh

Sau khi G1-06-T01 và G1-06-T02 phát hiện **cùng một lớp lỗi 2 lần liên tiếp** (UNC preload
`/partners?limit=500` bỏ sót 73% đối tác; form chứng từ preload `/partners?limit=200` bỏ sót
89%), chủ động audit toàn bộ `public/app.js` để tìm các chỗ khác có cùng mẫu hình: preload
một danh sách với `limit` cố định rồi lọc/đếm ở phía client, có nguy cơ âm thầm bỏ sót dữ
liệu khi bảng đủ lớn hoặc dữ liệu cần tìm không nằm trong "cửa sổ" đã tải.

## Phương pháp

`grep` toàn bộ `limit=[0-9]` trong `public/app.js`, phân loại từng chỗ theo 2 tiêu chí:
1. Nguồn dữ liệu có khả năng vượt quá `limit` hay không (đối chiếu `COUNT(*)` thật trong DB).
2. Nếu vượt quá, có bị **ẩn hoàn toàn** (không có `total`/không có phân trang hiển thị) hay
   chỉ là giới hạn hiển thị có cảnh báo (`total` vẫn hiển thị đúng, chỉ giới hạn số dòng vẽ ra
   bảng — chấp nhận được, không phải lỗi "ẩn dữ liệu").

## Kết quả — 2 lỗi thật, đã sửa

### 1. Đối Chiếu & Khóa Sổ (`queryReconcileClose`) — sai số "Số dòng bút toán"

**Trước:** `apiCall('/api/v1/reports/general-journal?...&limit=100')` rồi hiển thị
`journalData.length` (tối đa 100) làm "Số dòng bút toán" trên màn hình kiểm tra trước khi
khóa sổ. Kỳ 2026 có **2944 dòng bút toán thật** nhưng màn hình luôn hiển thị tối đa **100**
— sai lệch ~29 lần, ngay trước thời điểm kế toán quyết định khóa sổ kỳ.

**Đánh giá mức ảnh hưởng:** quyết định "Sẵn sàng khóa sổ" (`readyToClose`) tính từ
`trialData` (bảng cân đối phát sinh — API tổng hợp, không giới hạn dòng) nên **không sai**,
chỉ có DÒNG HIỂN THỊ THÔNG TIN bị sai — vẫn nghiêm trọng vì đây là thông tin kế toán trưởng
xem để đánh giá mức đầy đủ dữ liệu trước khi khóa sổ.

**Sửa:** backend `getGeneralJournal` vốn đã trả `meta.total` (từ `COUNT(*)` riêng, không phụ
thuộc `limit`) — chỉ cần đổi frontend dùng `journalRes.meta.total` thay vì `.data.length`.
Nhân tiện giảm `limit` từ 100 xuống 1 (không cần dữ liệu dòng thật cho màn hình này, chỉ cần
tổng số) — giảm tải không cần thiết.

### 2. Ghi sổ hàng loạt (`loadDraftList`) — chứng từ nháp cũ biến mất vĩnh viễn

**Trước:** `apiCall('/api/v1/vouchers/${t}?page=1&limit=200')` (không lọc status) rồi lọc
`status !== '2'` **ở client**. Backend sắp xếp `ORDER BY ngay_ct DESC` — nếu chứng từ nháp có
`ngay_ct` cũ, và bảng có hàng chục nghìn dòng mới hơn, chứng từ đó bị "chôn" ngoài 200 dòng
đầu — **biến mất hoàn toàn** khỏi công cụ ghi sổ hàng loạt, không có cách nào trong UI để tìm
lại (không có ô tìm kiếm theo trạng thái nháp, không phân trang).

**Bằng chứng cụ thể (không phải giả thuyết):** PK1 có 41,021 dòng, chỉ 6 dòng `status='0'`
(nháp) + 174 dòng `status IS NULL` (dữ liệu cũ thiếu status — vấn đề dữ liệu riêng, không kết
luận thêm ở ticket này). Xếp theo `ngay_ct DESC`, 2 chứng từ nháp **APK10044663** (2024-12-31)
và **APK10011422** (2023-08-28) rơi vào vị trí thứ **17,124** và **35,038** trong tổng
41,021 dòng — không cách nào `limit` hợp lý nào bắt được nếu lọc ở client.

**Sửa:** thêm tham số `excludeStatus` cho `GET /api/v1/vouchers/:type` (backend,
`voucherController.js`) — lọc `WHERE status IS NULL OR RTRIM(status) <> @excludeStatusFilter`
**trước** `OFFSET/LIMIT` (giữ nguyên đúng ngữ nghĩa "khác status 2, kể cả NULL" mà client cũ
đã dùng — không tự suy đoán ý nghĩa dữ liệu NULL, chỉ dời đúng logic lọc hiện có lên server).
Frontend đổi sang gọi `?...&excludeStatus=2`, bỏ filter client-side (dư thừa).

## Không phải lỗi — đã kiểm tra và loại trừ

| Chỗ preload | Nguồn dữ liệu | Kết luận |
| --- | --- | --- |
| `loadBankReconView` — `/bank/statements?limit=100` | `bank_statements` có 52 dòng thật | An toàn — bảng nhỏ, tăng chậm |
| `loadReversalHistoryView` — `/reports/reversal-history?...&limit=500` | Trả kèm `total` thật, hiển thị đúng ("Tổng N dòng") | Không "ẩn" dữ liệu — nếu vượt 500 vẫn biết đúng tổng số, chỉ thiếu phân trang (chưa có bằng chứng đã vượt) |
| `loadUnpostedVouchersView`/`loadApprovalPendingView` (`getUnpostedVouchers`/`getApprovalPendingVouchers`) | Backend đã lọc `WHERE status IN (...)` **trước** limit | Đúng thiết kế — cùng mẫu hình vừa sửa cho `getVouchers`, nhưng 2 API này vốn đã làm đúng từ đầu |
| Các view có `page`/`limit` + nút Trước/Sau (accounts, partners, vouchers list, audit logs, exchange rates) | Phân trang đầy đủ, người dùng lật trang thấy hết | Không phải lỗi — đúng thiết kế danh sách phân trang |
| `enhanceSelectSearch()` — `.slice(0, 60)` | Chỉ giới hạn số gợi ý HIỂN THỊ CÙNG LÚC trong dropdown, dữ liệu gốc vẫn tải đủ (danh mục TK 628 dòng) | Không phải lỗi — gõ thêm để lọc hẹp vẫn tìm được, không mất khả năng chọn |

## File sửa

- `public/app.js`: `queryReconcileClose()` (đếm dòng bút toán), `loadDraftList()` (lọc chưa
  ghi sổ server-side).
- `src/controllers/voucherController.js`: `getVouchers()` — thêm tham số `excludeStatus`.

## Test

## Cập nhật 2026-07-08 — đóng ticket theo 3 tiêu chí cụ thể

Trước khi coi ticket là DONE, người phụ trách yêu cầu xác nhận rõ 3 điểm sau đây có test bao
phủ hay không. Rà soát lại thấy bộ test ban đầu (8 case) mới chỉ bao phủ được 1/3 điểm đầy
đủ — đã bổ sung test và **sửa thêm 1 chỗ code** trước khi xác nhận đóng:

| # | Tiêu chí | Trạng thái ban đầu | Đã bổ sung |
| --- | --- | --- | --- |
| A | `excludeStatus` không gây regression cho API/màn hình cũ | Chưa test | Test gọi `GET /vouchers/PK1` KHÔNG kèm `excludeStatus` — xác nhận vẫn trả về cả dòng `status='2'` như hành vi cũ (đúng vì tham số là tùy chọn, `WHERE` chỉ thêm điều kiện khi có mặt) |
| B | `total` phản ánh đúng tổng số SAU khi lọc | Test một phần (chỉ so `total === items.length` khi total ≤ limit) | Test so sánh trực tiếp `total` CÓ lọc (180) vs KHÔNG lọc (41021) — chênh lệch rõ ràng, chứng minh `total` tính trên tập đã lọc; test thêm `total` không đổi khi đổi `limit` (200 → 5), áp dụng cho cả `general-journal` và `vouchers` |
| C | Ghi sổ hàng loạt xử lý được chứng từ nháp ở **mọi trang** | **Chưa đúng** — `loadDraftList()` chỉ gọi `page=1&limit=200` một lần, không có vòng lặp | **Phát hiện lỗi thiết kế còn sót lại**: nếu số chứng từ chưa ghi sổ của 1 loại vượt quá 200 (hiện tại PK1 đã có 180, gần chạm ngưỡng), vẫn sẽ tái diễn đúng lỗi đã sửa — chỉ ở ngưỡng cao hơn. **Đã sửa `public/app.js`**: `loadDraftList()` đổi thành vòng lặp tải liên tiếp các trang cho đến khi đủ `data.total`, không giả định 1 trang luôn đủ |

**Test bổ sung** (`testLimitTruncationAudit.js`, nay 16/16 PASS): xác nhận không regression
khi không truyền `excludeStatus`; xác nhận `total` chênh lệch đúng theo bộ lọc và không đổi
theo `limit` (cả 2 API); mô phỏng đúng vòng lặp phân trang mới bằng cách tải nhiều trang nhỏ
(`limit=7`, 26 trang) rồi so với 1 lần tải lớn — **kết quả giống hệt nhau, không trùng, không
thiếu** (180 chứng từ cả 2 cách); xác nhận 2 chứng từ nháp cũ (APK10044663, APK10011422) có
mặt ở CẢ 2 cách tải.

**Kiểm chứng UI thật** (Playwright thủ công, script đã xóa sau khi ghi kết quả):

- Đối Chiếu & Khóa Sổ hiển thị đúng "Số dòng bút toán: 2944" (khớp API). **1/1 PASS** (đợt 1).
- Ghi sổ hàng loạt PK1 sau khi sửa vòng lặp phân trang: hiển thị đúng 180/180 dòng, không
  trùng lặp, có đủ 2 chứng từ cũ, chọn "Tất cả" chọn đúng toàn bộ 180 dòng (kể cả các dòng
  đến từ trang tải sau, không chỉ trang đầu). **6/6 PASS** (đợt 2, sau khi sửa vòng lặp).

`npm test` toàn bộ 32 bộ — PASS 100%, không hồi quy, chạy trọn vẹn không bị crash libuv lần
này (exit code 0). [Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "36 bộ", số
thật = 32.]

**Kết luận: cả 3 tiêu chí A/B/C nay đều có test bao phủ rõ ràng và PASS — xác nhận đóng
ticket.**

## Bài học

Đây là lần thứ 3 phát hiện cùng lớp lỗi (UNC → form chứng từ → 2 chỗ khác) trong 3 đợt audit
liên tiếp — cho thấy đây là một **anti-pattern lặp lại** trong codebase (preload-with-fixed-
limit-then-filter-client), không phải các lỗi độc lập ngẫu nhiên. Khi thêm màn hình mới có
preload danh sách, nên mặc định hỏi: "danh sách này có thể vượt quá limit không, và nếu có,
dữ liệu bị bỏ sót có hiển thị được cho người dùng biết (qua `total`) hay biến mất hoàn toàn
im lặng?" — ưu tiên lọc/đếm ở server trước khi giới hạn dòng, không lọc ở client sau khi đã
cắt bớt.
