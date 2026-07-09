# Quyết định: Phạm vi tối thiểu "Hóa đơn bán hàng cần hạch toán" (SALES-INV-T01)

**Ngày:** 2026-07-07
**Người phê duyệt:** Người phụ trách dự án (phê duyệt trực tiếp qua trao đổi, phá lệ có kiểm soát đối với quy tắc BLOCKED của Giai đoạn 4)

## 1. Hiện trạng

- `docs/project-audit/07-implementation-plan.md` Giai đoạn 4 và `CLAUDE.md` §"Blueprint ERP dệt-may"
  đã chốt: module Bán hàng (SO→Delivery→Invoice→AR) **BLOCKED** cho tới khi Blueprint dệt-may được
  duyệt — lý do: tránh suy đoán nghiệp vụ dẫn đến thiết kế sai phải làm lại.
- Menu `ar-invoice` ("Hóa đơn bán hàng cần hạch toán", `public/navigationConfig.js`) là placeholder
  TODO — không có controller/service/API/bảng DB nào phục vụ.
- Khảo sát `MinERP_DEV`: bảng `ph81`/`ct81` (quy ước tên "hóa đơn bán — 81") có **0 dòng**. Bảng
  `cthhd` có 60,611 dòng nhưng cấu trúc (`ma_qs`, `so_luong`, không có khách hàng/tiền/thuế) xác nhận
  đây **không phải** dữ liệu hóa đơn bán hàng — khớp kết luận cũ trong
  `docs/project-audit/integration/sales-cycle.md` ("cthhd tồn tại nhưng không sử dụng").
- Danh mục chứng từ legacy `dmct` đã có sẵn dòng `ma_ct='HD1'`, tên "Hóa đơn dịch vụ và bán hàng
  khác" — mã này chưa từng phát sinh trong `ct00` thực tế (0 dòng) → tái sử dụng làm mã chứng từ cho
  bút toán hóa đơn bán, không phải suy đoán mới.

## 2. Phương án được duyệt

Xây dựng **một lát cắt dọc tối thiểu**, đúng phạm vi người phụ trách đã duyệt:

- **CÓ:** hóa đơn bán hàng ở mức đầu (header-only): số hóa đơn, ngày, khách hàng, tiền hàng, thuế
  GTGT, tổng tiền, TK Nợ (131x do kế toán chọn), TK Có doanh thu (511x), TK Có thuế (3331x); vòng đời
  draft → confirmed → posted, cancel từ draft/confirmed; hạch toán qua `PostingEngine` (không tự ghi
  `ct00`); danh sách "cần hạch toán" (confirmed, chưa có `acc_event_id`, kèm lỗi hạch toán lần cuối
  nếu có).
- **KHÔNG có trong lần này** (thuộc Blueprint-Bán hàng, vẫn BLOCKED): đơn bán hàng (SO), giao hàng,
  xuất kho, giá vốn (COGS), quản lý tồn kho, matching đơn hàng↔hóa đơn↔thu tiền, chiết khấu/khuyến
  mãi, hóa đơn điện tử. Việc thu tiền khách hàng dùng lại BC1 hiện có (không đổi).

## 3. Lý do

- Đáp ứng đúng yêu cầu vận hành cấp bách (đã phát sinh hóa đơn thật cần hạch toán) mà không lấn sang
  toàn bộ thiết kế nghiệp vụ dệt-may (SO/giao hàng/kho/giá vốn) — phần đó vẫn chờ Blueprint đúng như
  quyết định cũ.
- Tái sử dụng toàn bộ hạ tầng đã có: `PostingEngine.postEvent`, `posting_rules`, `checkDateLocked`,
  `validateDetailAccount` — không tạo logic kế toán song song.
- TK hạch toán do kế toán tự chọn theo từng hóa đơn (giống mọi chứng từ khác trong hệ thống: PK1,
  UNC...), không hard-code TK con cụ thể (vd `51111`) — vì hệ thống tài khoản 511/131/3331 có nhiều
  TK con và việc chọn TK con đúng là nghiệp vụ của kế toán, không phải giả định của lập trình viên.

## 4. Ảnh hưởng

- **Database:** thêm bảng mới `sales_invoices` (không đổi bảng cũ), thêm 1 dòng `posting_rules`
  (`SALES_INV_POST`), thêm 2 permission (`sales_invoice.view`, `sales_invoice.manage`). Không đổi/xóa
  cột hay bảng hiện có.
- **Không ảnh hưởng** module khác — bảng mới độc lập, không có FK vật lý ra `ct00`/`dmkh`/`dmtk` (theo
  đúng quy ước hiện tại của dự án — validate ở tầng service, xem `ACC-P1-01` đã `DEFERRED`).
- **Menu:** `ar-invoice` chuyển từ placeholder TODO sang chức năng thật; `FEATURE_REGISTRY['ar-invoice']`
  cập nhật theo tiến độ thật (không đánh `done` cho tới khi có test + kiểm thử UI).

## 5. Rollback

- Migration DOWN: `DROP TABLE dbo.sales_invoices`; xóa dòng `posting_rules` `SALES_INV_POST`; xóa 2
  permission (và các dòng `role_permissions` tham chiếu, nếu có gán).
- Vì bảng độc lập, không có dữ liệu module khác phụ thuộc — rollback an toàn, không mất dữ liệu ngoài
  phạm vi.
