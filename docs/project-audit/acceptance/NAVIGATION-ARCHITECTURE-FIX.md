# Biên bản Nghiệm thu — Sửa kiến trúc Navigation (Menu/Route/View/Tab) toàn hệ thống

Ngày nghiệm thu: 2026-07-06
Kết quả: **✅ DONE** (phần kiến trúc dùng chung — nội dung các phân hệ ngoài TSCĐ/CCDC xem mục 4)

---

## 1. Thông tin Ticket

| Thuộc tính | Giá trị |
| --- | --- |
| Phạm vi | Sửa kiến trúc điều hướng dùng chung toàn hệ thống: nguồn cấu hình duy nhất, routing thật (URL), active-state đúng theo từng menu id |
| Nguyên nhân gốc | `MENU_CONFIG.tabTarget` dùng làm cả khoá active lẫn khoá dispatch nội dung — nhiều menu con cùng `tabTarget` thì cùng active + cùng mở 1 view. Không có URL routing (F5 luôn về dashboard). |
| Migration | Không có — thuần frontend, không đổi schema/dữ liệu |
| File chính | `public/navigationConfig.js` (mới), `public/app.js`, `public/index.html` |

---

## 2. Ma trận Tiêu chí Nghiệm thu

| # | Tiêu chí | Áp dụng | Kết quả | Ghi chú |
| --- | --- | --- | --- | --- |
| 1 | Luồng tạo mới | ⬜ N/A | — | Không phải nghiệp vụ CRUD |
| 2 | Luồng sửa | ⬜ N/A | — | |
| 3 | Luồng xóa / hủy | ⬜ N/A | — | |
| 4 | Luồng duyệt | ⬜ N/A | — | |
| 5 | Luồng ghi sổ | ⬜ N/A | — | Không đụng Posting Engine |
| 6 | Luồng hủy ghi sổ | ⬜ N/A | — | |
| 7 | Validation | ✅ PASS | 10/10 | `testNavigationRegistry.js`: id/route duy nhất, mọi id có entry, mọi entry có route+view, không FEATURE_REGISTRY key "chết" |
| 8 | Permission | ✅ PASS | — | Không đổi cơ chế phân quyền hiện có (`hasPermission` giữ nguyên) |
| 9 | Dữ liệu database | ⬜ N/A | — | Không đổi schema |
| 10 | Bút toán | ⬜ N/A | — | |
| 11 | Audit log | ⬜ N/A | — | |
| 12 | Trạng thái giao diện | ✅ PASS | 26/26 | Kiểm bằng Playwright thật (xem mục 3.2): URL đổi đúng, heading đổi đúng, đúng 1 menu active |
| 13 | Empty state | ⬜ N/A | — | |
| 14 | Error state | ✅ PASS | — | Menu id không có entry registry → console.error, không render (test bằng cách xoá tạm 1 entry, xác nhận item biến mất khỏi sidebar) |
| 15 | Dữ liệu trùng | ✅ PASS | 3/3 | 3 cặp `id` trùng phát hiện (trial-balance, general-journal, cash-ledger) đã đổi tên bản sao ở nhóm Báo cáo |

---

## 3. Test đã chạy

### 3.1. Test cấu trúc (testNavigationRegistry.js)

```
Lệnh:  node src/config/testNavigationRegistry.js
Kết quả: 10/10 PASS — quét 247/247 menu item
```

| # | Test case | Kết quả |
| --- | --- | --- |
| 1 | Không có `id` trùng trong toàn bộ 247 menu item | ✅ |
| 2 | Mọi menu id có entry trong NAVIGATION_REGISTRY | ✅ |
| 3 | Mọi entry có `route` hợp lệ | ✅ |
| 4 | Không có `route` trùng | ✅ |
| 5 | ROUTE_INDEX ánh xạ ngược 1-1 với registry | ✅ |
| 6 | Mọi entry có `view` | ✅ |
| 7 | Menu `done`/`partial` đều trỏ view có nhánh xử lý thật (không trỏ placeholder) | ✅ |
| 8 | Không có FEATURE_REGISTRY key "chết" (không khớp id nào) | ✅ |
| 9 | 7 màn hình TSCĐ + 8 màn hình CCDC không còn `todo` | ✅ |
| 10 | Mọi group id duy nhất | ✅ |

### 3.2. Kiểm thử trình duyệt thật (Playwright, headless Chromium)

Không có Playwright/Cypress sẵn trong dự án — đã cài tạm trong thư mục scratchpad (không thêm vào `package.json` của dự án) chỉ để xác minh 1 lần, theo đúng "không thêm framework mới nếu chưa cần thiết".

```
26/26 checks PASSED, 0 console errors
```

Đã xác nhận: 7 màn hình TSCĐ + 8 màn hình CCDC (URL/heading/active-state riêng biệt), F5 giữ nguyên màn hình, nút Back của trình duyệt hoạt động đúng, 3 menu không liên quan (Dashboard, Danh mục tài khoản, Bảng cân đối phát sinh) không bị ảnh hưởng.

**Lỗi phát hiện và đã sửa trong quá trình kiểm thử này** (không phải lỗi trước đó, phát sinh khi thêm routing thật):
`public/index.html` dùng đường dẫn tương đối `src="app.js"` / `href="style.css"`. Khi URL sâu như `/fixed-assets/reconciliation` được reload, trình duyệt phân giải đường dẫn tương đối theo URL hiện tại (`/fixed-assets/app.js`) chứ không phải gốc site → 404 → Express trả về `index.html` (catch-all) với MIME `text/html` thay vì JS → toàn bộ app không load được. **Đã sửa**: đổi thành đường dẫn tuyệt đối `/app.js`, `/style.css`.

### 3.3. Hồi quy — toàn bộ test suite hiện có

```
Lệnh:  npm test  (12 file test cũ + 3 file test mới)
Kết quả: PASS toàn bộ, exit code 0
```

---

## 4. Phạm vi chưa xử lý (ghi nhận minh bạch, không che giấu)

Kiến trúc dùng chung (registry, routing, active-state) áp dụng cho **toàn bộ 247 menu item**. Tuy nhiên **nội dung** của 16 menu item thuộc 4 nhóm dưới đây **vẫn đang dùng chung 1 view** cho nhiều chức năng khác nhau — cùng loại lỗi gốc như TSCĐ trước khi sửa, nhưng **chưa sửa nội dung** trong đợt này theo đúng phạm vi đã thống nhất (chỉ sửa kiến trúc + TSCĐ/CCDC, phần còn lại đưa vào backlog):

- Tiền lương: `payroll-employees/import/timesheet/calculate/sheet/post` (6 mục) — view `payroll`.
- BHXH & Công đoàn: `ins-rate/run/reconcile/post` (4 mục) — view `insurance`.
- Quỹ tiền mặt: `cash-receipt`/`cash-payment` (2 mục, đã phân biệt một phần qua `voucherType`).
- Ngân hàng: `bank-credit`/`bank-debit` (2 mục, đã phân biệt một phần qua `voucherType`).

Chi tiết đầy đủ + phân loại từng mục: `docs/project-audit/NAVIGATION-MATRIX.md`. Ticket backlog: `docs/project-audit/ACTIVE-BACKLOG.md`.

## 5. Files đã thay đổi

| File | Thay đổi |
| --- | --- |
| `public/navigationConfig.js` | **Mới** — MENU_CONFIG + NAVIGATION_REGISTRY (247 entry) + FEATURE_REGISTRY, nguồn duy nhất dùng chung app.js + test |
| `public/index.html` | `<script>`/`<link>` đổi sang đường dẫn tuyệt đối; `type="module"` |
| `public/app.js` | Xoá MENU_CONFIG/FEATURE_REGISTRY inline; thêm `navigateTo`/`activateFromLocation`/popstate (routing thật); `MenuManager` active-state theo `item.id`; tổng quát hoá `renderSubledgerView`/`loadFaView`/`loadCcdcView` theo mode |
| `package.json` | Thêm 3 test mới vào script `test` |
| `src/config/testNavigationRegistry.js` | **Mới** |

---

## 6. Bổ sung — NAV-T04 (2026-07-06)

Trong lúc kiểm thử ban đầu, 4 view loader (`pending-vouchers`, `unposted-vouchers`,
`payroll-adjustment`, `payroll-slip`) đã bị đánh dấu `VALID`/`done` mà **chưa thực sự kiểm chứng
bằng cách click qua trình duyệt** — thực tế các hàm loader này bị khai báo sai lexical scope trong
`app.js` (ngoài closure `DOMContentLoaded`) nên crash `ReferenceError` khi mở. Lỗi này được phát hiện
và sửa dứt điểm ở ticket riêng NAV-T04 — xem
`docs/project-audit/acceptance/NAV-T04-VIEW-SCOPE-FIX.md`. Bài học: "route/active-state đúng" (kiểm
tra được bằng cấu trúc dữ liệu) không đồng nghĩa "nội dung mở được" (chỉ kiểm chứng được bằng cách
thực sự chạy trong trình duyệt) — từ NAV-T04 trở đi, mọi tuyên bố `done` cho 1 view đều đi kèm bằng
chứng Playwright thật, không chỉ dựa vào việc dispatcher có nhánh xử lý.
