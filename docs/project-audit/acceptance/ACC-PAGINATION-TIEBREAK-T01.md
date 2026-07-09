# Biên bản nghiệm thu — ACC-PAGINATION-TIEBREAK-T01

**Ngày:** 2026-07-10
**Bối cảnh:** Phát hiện phụ khi nghiệm thu `IFS-G1-AUDIT-LOG-T01` (2026-07-09), xác nhận bằng
`git stash` là lỗi tồn tại từ trước, không phải do ticket đó gây ra. Ghi backlog P2, sửa ở lượt
làm việc này theo lựa chọn của người phụ trách.

## 1. Hiện trạng

`getVouchers()` (`src/controllers/voucherController.js:142`) — `ORDER BY ngay_ct DESC, so_ct DESC`
không phải khóa duy nhất tuyệt đối. Khi nhiều dòng trùng cả 2 cột (cùng ngày hạch toán + cùng số
chứng từ, hoặc cả 2 đều NULL), SQL Server không đảm bảo thứ tự ổn định giữa các lần gọi
`OFFSET/FETCH` riêng biệt — `testLimitTruncationAudit.js` mục `[4][C]` phát hiện tập hợp chứng từ
ghép từ nhiều trang nhỏ (limit=7) có thể khác tập hợp từ 1 lần tải lớn, dù tổng số dòng khớp và
không trùng lặp nội bộ ở mỗi cách tải.

## 2. Phương án đã chọn (đúng gợi ý có sẵn trong `ACTIVE-BACKLOG.md`)

Thêm `stt_rec` — cột khóa duy nhất tuyệt đối của cả 5 bảng header (`ph11`/`ph41`/`ph46`/`ph51`/
`ph56`, đã xác nhận `COUNT(*) = COUNT(DISTINCT stt_rec)` cho cả 5 bảng) — làm tie-breaker cuối
cùng: `ORDER BY ngay_ct DESC, so_ct DESC, stt_rec DESC`.

## 3. Phát hiện thêm trong lúc sửa: test tự nó có 1 giả định lỗi thời (không phải bug SQL)

Sau khi thêm tie-breaker, test `[4][C]` **vẫn FAIL**. Điều tra bằng cách gọi API trực tiếp với
`limit` đủ lớn (250) cho thấy 2 tập hợp **giống hệt nhau** — chứng minh fix ORDER BY đúng. Nguyên
nhân FAIL còn lại: biến `itemsA` trong test dùng `limit=200` cứng cho "1 lần tải lớn", nhưng
`filteredTotal` (chứng từ PK1 chưa ghi sổ tích lũy qua nhiều lần chạy test suốt dự án) đã tăng lên
**217** — vượt 200, khiến `itemsA` chỉ là 200/217 dòng đầu, tự nó không thể bằng tập đầy đủ 217
dòng dù ORDER BY có đúng hay không. Đây là lỗi thiết kế test (giả định `total ≤ 200` không còn
đúng theo thời gian), không phải lỗi sản phẩm.

**Đã sửa test:** thay `itemsA` (limit=200 cứng) bằng `itemsBig` — gọi lại API với
`limit = filteredTotal + 10` (tính động theo tổng số thật) để đảm bảo "1 lần tải lớn" luôn lấy đủ
toàn bộ dữ liệu bất kể dữ liệu test tích lũy bao nhiêu trong tương lai.

## 4. File đã sửa

- `src/controllers/voucherController.js` — thêm `stt_rec DESC` vào `ORDER BY` của `getVouchers()`,
  kèm comment giải thích lý do.
- `src/config/testLimitTruncationAudit.js` — `itemsA` (limit=200 cứng) → `itemsBig` (limit tính
  động theo `filteredTotal`), sửa lại 3 chỗ tham chiếu tương ứng.

## 5. Test

`testLimitTruncationAudit.js` — 17/17 PASS (trước: 15/16, luôn FAIL đúng 1 mục `[4][C]`).
`npm test` — **44 bộ, PASS 100%, EXIT_CODE=0, chạy 1 lần liền mạch không đứt đoạn** — lần đầu
tiên trong phiên làm việc này không còn FAIL nào.

## 6. Kết luận

Đóng `ACC-PAGINATION-TIEBREAK-T01`. Không đổi schema/dữ liệu. Bài học: test so sánh "1 lần tải
lớn" với dữ liệu thật tích lũy theo thời gian nên luôn tính limit động theo tổng số thật, không
hardcode một ngưỡng cố định — đã ghi nhận cho các test tương tự sau này.
