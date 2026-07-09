# Biên bản nghiệm thu — NAV-T06: Ô giá bán/chi phí thanh lý TSCĐ

**Ngày:** 2026-07-07

## Phạm vi

Ticket gốc (`ACTIVE-BACKLOG.md`, phát hiện phụ từ `docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md`):
modal Thanh lý (`openMovementModal`, `mv-type=DISPOSAL`) chỉ có Ngày/Bộ phận đích/Lý do, thiếu ô nhập
giá bán và chi phí thanh lý dù `FixedAssetService.dispose()` đã đọc `mv.disposal_proceeds`/`mv.disposal_cost`
và cột tương ứng đã có sẵn trong `fa_movements`.

## Phát hiện khi triển khai (đính chính ghi chú cũ)

Ticket gốc mô tả "cột tương đương CCDC" cũng đã có sẵn trong `tool_movements`. **Xác minh trực tiếp
schema DB (`MinERP_DEV`) cho thấy điều này KHÔNG đúng**: `tool_movements` không có cột
`disposal_proceeds`/`disposal_cost`, và `ToolService.writeOff()` không đọc/dùng 2 field này. Đây là
thiếu sót ở tầng dữ liệu cho CCDC, không phải chỉ thiếu UI như TSCĐ — **không sửa `tool-disposal` trong
ticket này** (cần đề xuất migration riêng, ngoài phạm vi NAV-T06 vốn chỉ đề cập UI).

## Đã sửa

- `public/app.js` (`openMovementModal`): thêm 2 ô input số "Giá bán thanh lý"/"Chi phí thanh lý", chỉ
  hiện khi `mv-type=DISPOSAL` **và** đang ở màn hình TSCĐ (`isFa === true`) — không thêm cho CCDC vì lý
  do ở trên (tránh UI gây hiểu lầm: nhập vào nhưng không được lưu/dùng).
- `public/navigationConfig.js`: `FEATURE_REGISTRY['fa-disposal']`: `partial` → `done`; sửa lại ghi chú
  sai của `tool-disposal` (giữ `partial`, lý do đúng).
- `docs/project-audit/07-implementation-plan.md`, `NAVIGATION-MATRIX.md`: cập nhật theo trạng thái mới.

## Test

`testNavT06FaDisposal.js` (mới, 5/5 PASS) — tạo tài sản test qua `/fa/assets/import`, thanh lý qua
`/fa/assets/:id/movements` kèm `disposal_proceeds=15000000`/`disposal_cost=500000`, xác nhận
`GET .../movements` trả về đúng giá trị đã lưu (trước đây luôn `NULL`).

`npm test` toàn bộ — chạy lại xác nhận không hồi quy (xem báo cáo batch cuối hội thoại).

## Giới hạn

Chưa kiểm chứng UI qua trình duyệt thật (không có Playwright). Test tầng API xác nhận backend nhận và
lưu đúng field mà UI mới gửi lên — đủ cơ sở đánh `done` theo tiêu chí "test liên quan vượt qua", nhưng
khuyến nghị xác nhận thêm bằng click thật khi có Playwright.
