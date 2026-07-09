# Biên bản nghiệm thu — RPT-B05-T01: Thuyết minh BCTC (B09-DN)

**Ngày:** 2026-07-07

## Bối cảnh

`RPT-B05-T01` (P1, bắt buộc TT99) là ticket duy nhất còn TODO trong Giai đoạn 6 sau đợt rà soát trước.
Khác B01/B02/B03: nội dung B05/B09-DN chủ yếu là **văn bản thuyết minh** (chính sách kế toán, giải
trình) do kế toán tự soạn, không phải công thức tính từ số dư TK — không tái dùng được
`report_templates`/`report_lines` (chỉ hỗ trợ `calc_type: formula|balance|pl_activity|cashflow`).

## Nguồn cấu trúc

Trích xuất **nguyên văn** từ `TT99/tmbctc-theo-tt99.docx` (Mẫu B09-DN, kèm Thông tư 99/2025/TT-BTC
ngày 27/10/2025) — không suy đoán/soạn lại nội dung. Xác nhận cấu trúc thật có 9 phần: I, II, III, IV,
V, VII, VIII, IX, X (**bản gốc bỏ số VI** — đã xác minh trực tiếp, không phải lỗi trích xuất).

## Đã xây

- Migration 017: bảng `report_disclosure_sections` (cấu trúc chuẩn + `guidance_text` tham khảo, seed 1
  lần) và `report_disclosure_entries` (nội dung kế toán tự nhập theo từng kỳ — không đụng sổ cái/bút
  toán). Permission mới `reports.manage` (soạn thảo; xem vẫn qua `reports.view` có sẵn).
- `017_seed_report_disclosures.js`: seed 9 section với tiêu đề + hướng dẫn trích nguyên văn (~44KB text).
- `src/services/reportDisclosureService.js`: `listDisclosures`, `getDisclosureSection`,
  `saveDisclosureEntry` (upsert theo UNIQUE `section_id+period_year+period_type`), và
  `getFaMovementSummary` — **bảng phụ tự động** "Tăng giảm TSCĐ hữu hình" (mục V.9) tính trực tiếp từ
  `fa_assets`/`fa_movements` đã có sẵn, không yêu cầu kế toán nhập tay.
- Controller + 4 route `/api/v1/report-disclosures*`.
- UI: menu có sẵn từ trước (`rpt-notes`, chưa từng có nội dung) — nay hiển thị danh sách 9 phần + trạng
  thái đã nhập/chưa nhập, modal xem hướng dẫn tham khảo (thu gọn được) + textarea nhập nội dung (chỉ
  hiện nút Lưu cho người có `reports.manage`), panel bảng phụ TSCĐ tự động theo năm.

## Test

`testReportDisclosures.js` mới (15/15 PASS): 401 không token; đủ 9 phần đúng thứ tự; guidance_text có
nội dung; upsert đúng (tạo mới lần 1, cập nhật không tạo dòng mới lần 2); đọc lại đúng nội dung; bảng
phụ TSCĐ trả đủ trường; 403 cho người không có `reports.manage`/`reports.view`. Dùng `periodType` riêng
theo từng lần chạy để test độc lập, không đụng dữ liệu thật. `npm test` toàn bộ — **27/27 bộ PASS**.
[Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "30/30 bộ", số thật = 27.]

## Giới hạn

- `guidance_text` là văn bản tham khảo trích từ mẫu quy định (không phải nội dung chính thức) — có vài
  chỗ xuống dòng chưa hoàn hảo do trích xuất tự động từ bảng trong .docx (nội dung chữ giữ nguyên 100%,
  chỉ định dạng trình bày còn thô ở một số đoạn dài, ví dụ mục V). Không ảnh hưởng tính chính xác nội
  dung, chỉ ảnh hưởng thẩm mỹ hiển thị.
- Chưa kiểm chứng UI qua trình duyệt thật — `FEATURE_REGISTRY['rpt-notes']` giữ `partial`.
- Chưa hỗ trợ kỳ giữa niên độ (`period_type` khác 'annual') qua UI — schema đã hỗ trợ (cột có sẵn),
  chỉ chưa có bộ chọn kỳ khác trên giao diện; có thể bổ sung sau khi có nhu cầu thật.
- Chỉ có 1 bảng phụ tự động (TSCĐ). Các bảng phụ khác (phải thu/phải trả theo tuổi nợ, hàng tồn kho...)
  chưa làm — có thể tái dùng API `ar-ap-ledger` đã có sẵn khi cần, để lại backlog P2/P3.
