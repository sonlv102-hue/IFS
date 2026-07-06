# Rà soát MiniERP — Chỉ mục (2 phiên song song, đã hợp nhất 2026-07-05)

Ngày 2026-07-05, hai phiên Claude Code độc lập cùng thực hiện nhiệm vụ "rà soát toàn bộ MiniERP"
trên cùng một working tree, mỗi phiên tự đánh số tài liệu riêng. Không có file nào bị ghi đè lẫn
nhau (tên khác nhau), nhưng cả hai cùng sửa `public/app.js` (FEATURE_REGISTRY) và cùng chạy migration
010/011. Đã đối chiếu và hợp nhất tại `08-acceptance-results.md` (mục "Đối chiếu 2 phiên song song").
Cả hai bộ tài liệu được **giữ nguyên**, không xóa, để không mất bằng chứng audit của bên nào.

## Track A — 01-current-state.md … 08-acceptance-results.md

Toàn hệ thống: đường cơ sở, feature matrix 241 menu item, database/API/UI audit, gap analysis,
kế hoạch triển khai theo giai đoạn (G1 nền tảng → GĐ2 Ngân hàng), sổ nghiệm thu.

| File | Nội dung |
| ------ | ---------- |
| `01-current-state.md` | Đường cơ sở source + DB + kết quả 4 test gốc + 5 lỗi BROKEN đã sửa |
| `02-feature-matrix.md` | 241 menu item, sinh tự động từ MENU_CONFIG + FEATURE_REGISTRY |
| `03-database-audit.md` | 34 bảng mới, bảng gốc đọc/ghi, khoảng trống dữ liệu Ngân hàng |
| `04-api-audit.md` | ~100 endpoint, 4 phát hiện (quyền tiền tệ, token URL, thiếu API, npm test) |
| `05-ui-audit.md` | Kiến trúc SPA, cơ chế FEATURE_REGISTRY, tồn tại UI |
| `06-gap-analysis.md` | Bảng chi tiết 14 chức năng Ngân hàng, nguyên nhân gốc |
| `07-implementation-plan.md` | 6 giai đoạn, thiết kế UNC/sao kê chờ duyệt |
| `08-acceptance-results.md` | Sổ nghiệm thu theo đợt — **có mục đối chiếu 2 phiên song song** |
| `accounting-core-fixes.md` | Xử lý toàn bộ 10 lỗi lõi hạch toán của Track B (`03-accounting-core-audit.md`) — bảng ánh xạ lỗi→file, lý do hoãn Lỗi 6/7, các bug phát sinh trong lúc sửa |

## Track B — 00-project-map.md, 01-menu-placeholder-audit.md, 02-database-audit.md, 03-accounting-core-audit.md, CHECKPOINT.md, modules/, plans/, acceptance/

Cùng phạm vi kiểm kê menu (241 item, khớp số liệu với Track A) nhưng đào sâu thêm hai hướng
Track A chưa làm:

| File | Nội dung | Trạng thái |
| ------ | ---------- | ----------- |
| `00-project-map.md` | Bản đồ tổng thể dự án | Tham khảo |
| `01-menu-placeholder-audit.md` | Kiểm kê 241 menu item (độc lập, khớp 55 DONE / 186 TODO với Track A) | Tham khảo |
| `02-database-audit.md` | **Phát hiện: 612/754 bảng gốc thiếu Primary Key, thiếu Foreign Key vật lý toàn hệ thống** | ⚠ Chưa xử lý — đưa vào backlog |
| `03-accounting-core-audit.md` | **10 lỗi lõi hạch toán theo mức ưu tiên** — xem tóm tắt bên dưới | ⚠ Chưa xử lý — đưa vào backlog |
| `CHECKPOINT.md` | Nhật ký tiến độ của track này | Tham khảo |
| `modules/ngan-hang.md` | Rà soát chuỗi Menu→...→Test cho BANK-MASTER/BANK-UNC | Đã cập nhật — 2 test BK-T03/BK-T04 nay đã PASS (xem Track A 08) |
| `modules/report-tt99.md` | 13 mục kiểm tra báo cáo tài chính/sổ kế toán, 10 lỗi P1 + 17 P2 | Tham khảo |
| `plans/ngan-hang-plan.md` | Kế hoạch chi tiết phân hệ Ngân hàng | Tham khảo |
| `acceptance/BK-T01.md` | Biên bản nghiệm thu migration 010/011 (43/43 test PASS) | Đã xác nhận |
| `integration/*.md` (payroll, production, purchase, sales) | Rà soát chuỗi tích hợp nghiệp vụ khác (đang được Track B tiếp tục mở rộng sau thời điểm hợp nhất này) | Tham khảo — ngoài phạm vi đối chiếu của README này |
| `GO-LIVE-READINESS.md` | Đánh giá tổng hợp mức sẵn sàng vận hành, tổng hợp từ cả hai track (đã tự tham chiếu `06-gap-analysis.md` của Track A) | Tham khảo — tài liệu tổng hợp mới nhất của Track B |

### Tóm tắt 10 lỗi lõi hạch toán (03-accounting-core-audit.md) — CHƯA SỬA, vào backlog P0

1. Khóa sổ kỳ vô hiệu khi Sửa/Xóa/Ghi sổ/Hủy ghi sổ chứng từ (chỉ chặn ở tạo mới?).
2. Admin bypass luôn cả kiểm tra khóa kỳ — có thể ghi sổ vào kỳ đã khóa.
3. VoucherService không kiểm soát tài khoản tổng hợp/tài khoản rác (khác với PostingEngine đã có `validateDetailAccount`).
4. Thiếu ràng buộc UNIQUE trên `acc_events (source_module, source_ref)` — nguy cơ hạch toán trùng khi gọi lại API.
5. Hoàn tác (reverse) bằng xóa trực tiếp dòng `ct00` — mất lịch sử, nên chuyển sang bút toán đảo có dấu vết.
6. Thiếu FK giữa `ct00` và `dmtk`/`dmkh`.
7. Đồng bộ trạng thái hạch toán chưa nhất quán giữa chứng từ cũ/mới.
8. FX Revalue chưa hỗ trợ ghi sổ tự động (chỉ preview).
9. Thiếu ghi sổ hàng loạt (Batch Post) qua giao diện.
10. Thiếu đối chiếu tự động `ct00` ↔ sổ chi tiết phân hệ.

**Quan trọng:** mục 4 (thiếu UNIQUE trên `acc_events`) liên quan trực tiếp đến `postingEngine.js` mà
BANK-UNC (Track A) đang dùng — rủi ro thực tế nhưng giảm nhẹ vì `uncService.postUnc` chỉ gọi
`postEvent` một lần theo trạng thái `paid→posted` được kiểm soát ở tầng ứng dụng. Đã ghi vào
`07-implementation-plan.md` Giai đoạn 1 (bổ sung) làm việc tiếp theo, **chưa sửa trong đợt này** để
tránh trùng công việc với phiên đã phát hiện — chờ xác nhận ai sẽ đảm nhận trước khi động vào
`postingEngine.js` (ảnh hưởng toàn bộ 6 phân hệ đang chạy qua Posting Engine).

## Test hiện có (hợp nhất, chạy qua `npm test`)

`testLogin → testVouchers → testReports → testStability → testBankMigration →
testBankMigrationAcceptance → testBankMenu → testBankAccounts → testBankUncWorkflow`
— 9 bộ, tất cả PASS tại 2026-07-05 (xem `08-acceptance-results.md`).
