# 05 — Rà soát giao diện (SPA)

Ngày lập: 2026-07-05. Nguồn: `public/app.js` (~5.400 dòng), `public/index.html`, `public/style.css`.

## 1. Kiến trúc UI

- SPA thuần (không framework), sidebar động theo quyền (`MENU_CONFIG` 16 phân hệ, 240 menu item).
- Điều hướng: `MenuManager.setActive` → `navigateTo(tabId, label, voucherType)` → `load*View()`.
- 23 view thật đã triển khai (danh sách trong `FEATURE_REGISTRY`); các menu khác rơi vào trang giữ chỗ.
- Dark theme chuẩn hóa; menu có tìm kiếm, ghim (chuột phải), accordion, thu gọn, responsive mobile (overlay).

## 2. Lỗi UI phát hiện & đã sửa trong đợt này

| Mã | Trước | Sau |
| ---- | ------- | ----- |
| BUG-001 | "Báo Nợ" mở BC1, "Báo Có / UNC" mở BN1 (nhãn gắn chéo) | "Báo Có" ↔ BC1 (tiền vào), "Báo Nợ" ↔ BN1 (tiền ra); UNC tách thành mục riêng (backlog BANK-UNC) |
| BUG-002 | `voucherType` bị vứt bỏ khi điều hướng — menu Phiếu thu (PT1)/Báo Có (BC1) không thể mở đúng danh sách | `voucherType` truyền xuyên suốt menu → setActive → navigateTo → loadVouchersView; có whitelist loại CT hợp lệ theo tab; ghim menu giữ voucherType |
| BUG-003 | Menu "Luồng kế toán thực tế" hiện trang "Sắp có" dù `loadAccountingFlowView()` đã viết xong | Thêm nhánh `accounting-flow` vào navigateTo |
| BUG-005 | Badge "Sắp có" hard-code (`isReal` array) — view đã xong (`setup-currency`, `fx-revalue`, `closing-entries`, `setup-period`) vẫn đeo badge | `FEATURE_REGISTRY` tập trung: `done/partial/todo/broken/disabled`; badge và trang giữ chỗ đọc từ registry |

## 3. Cơ chế trạng thái chức năng mới (chuẩn từ nay)

```js
// public/app.js
const FEATURE_REGISTRY = { 'dashboard': 'done', 'jv': 'done', ... };
// Khi nghiệm thu một view mới: thêm '<tabTarget>': 'done' — badge tự biến mất,
// KHÔNG sửa từng menu item, KHÔNG hard-code <span>Sắp có</span>.
```

Trang giữ chỗ phân biệt hai trạng thái:

- `partial` → "Chức năng đang hoàn thiện" (không nói "Sắp ra mắt").
- `todo` → "Chưa triển khai — đã vào backlog" kèm tham chiếu 07-implementation-plan.md.
Đã xóa nội dung "Phase 2 / Phase 3" và badge "Sắp ra mắt" cứng.

## 4. Đánh giá theo Definition of Done (các view thật)

| View | Loading | Empty | Error | Phân trang | Tìm kiếm | Ghi chú |
| ------ | --------- | ------- | ------- | ----------- | ---------- | --------- |
| Vouchers (PK1/PT1/PC1/BC1/BN1) | ✅ | ✅ | ✅ | ✅ | ✅ | In chứng từ popup |
| Trial balance / Ledger / NKC | ✅ | ✅ | ✅ | ✅ | lọc TK/kỳ | Xuất Excel CĐPS ✅ (mới) |
| BCTC (tt200) | ✅ | ✅ | ✅ | — | chọn kỳ/khung | Xuất Excel B01/B02/B03 ✅ (mới) |
| FA/CCDC/Payroll/Insurance | ✅ | ✅ | ✅ | ✅ | ✅ | wizard compute→preview→post |
| Users / Audit logs / Currency / Periods / Closing / Company | ✅ | ✅ | ✅ | ✅ | ✅ | |

## 5. Tồn tại UI (chưa sửa — vào backlog)

| Mã | Vấn đề | Ưu tiên |
| ---- | -------- | --------- |
| UI-001 | Dropdown tài khoản/đối tác trong modal chứng từ chưa có tìm kiếm gõ-để-lọc với danh sách dài (628 TK, 1.869 đối tác) | GĐ1 |
| UI-002 | 188 menu item TODO vẫn hiển thị cho người dùng có quyền — cân nhắc ẩn bớt nhóm chưa có gì hoặc thu gọn về mục "Lộ trình" | GĐ1 |
| UI-003 | Chưa kiểm thử tự động cho frontend (chỉ syntax check) | GĐ6 |
| UI-004 | Kiểm tra tương phản dark mode chưa chạy công cụ đo (WCAG) | GĐ6 |
