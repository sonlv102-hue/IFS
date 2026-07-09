# Biên bản Nghiệm thu — NAV-T01 + NAV-T02: Tách màn hình Tiền lương (6) + BHXH & Công đoàn (4) thành route/mode riêng biệt

Ngày nghiệm thu: 2026-07-06
Kết quả: **✅ DONE**

---

## 1. Thông tin Ticket

| Thuộc tính | Giá trị |
| --- | --- |
| Mã ticket | NAV-T01 (Tiền lương) + NAV-T02 (BHXH & Công đoàn) |
| Phạm vi | 6 route/mode riêng cho Tiền lương + 4 route/mode riêng cho BHXH & Công đoàn |
| Migration | Không có |
| API | Dùng nguyên API hiện có (`/api/v1/hr/*`, `/api/v1/payroll/*`, `/api/v1/insurance/*`) — không thêm/sửa backend |
| Nguyên nhân gốc | Cùng lỗi kiến trúc đã sửa cho TSCĐ/CCDC: cả 6 (rồi 4) menu con dùng chung `tabTarget: 'payroll'`/`'insurance'`, `NAVIGATION_REGISTRY` sinh `mode: null` cho tất cả — `loadPayrollView()`/`loadInsuranceView()` gọi không tham số nên luôn mở đúng 1 subtab mặc định ("Nhân viên"/"Phiên bảo hiểm") bất kể người dùng bấm menu nào |

---

## 2. Cách tiếp cận

Khác với TSCĐ/CCDC (dùng chung 1 hàm `renderSubledgerView` theo mô hình kỳ tính/ghi sổ/hoàn tác),
Tiền lương và BHXH vốn đã có 3 "section" nội bộ hoạt động tốt (subtab tự viết tay: Nhân viên/Bảng
công/Kỳ lương cho Tiền lương; Phiên bảo hiểm/Tỷ lệ đóng/Đối chiếu cho BHXH). 6 menu Tiền lương và 4
menu BHXH không ánh xạ 1-1 vào các section này (ví dụ "Tính lương", "Bảng thanh toán lương", "Hạch
toán tiền lương" đều xoay quanh section "Kỳ lương" nhưng với mục đích khác nhau).

**Quyết định:** không viết lại logic hiển thị (3 section vẫn giữ nguyên, đã hoạt động đúng), chỉ
thêm tham số `mode` để mỗi menu id: (a) mở đúng route riêng, (b) có tiêu đề/mô tả riêng phản ánh
đúng mục đích của menu đó, (c) mặc định vào đúng section liên quan nhất khi vừa mở màn hình — người
dùng vẫn có thể chuyển subtab thủ công như cũ (không giới hạn, vì cả 3 section vẫn là các bước liền
mạch trong cùng một quy trình nghiệp vụ, không phải các chức năng tách biệt cần ẩn nhau).

## 3. 6 màn hình Tiền lương

| Menu id | Route | Mode | Subtab mặc định | Ghi chú riêng |
| --- | --- | --- | --- | --- |
| payroll-employees | `/payroll/employees` | employees | Nhân viên | — |
| payroll-import | `/payroll/import` | import | Bảng công | **Tự động mở modal "Nhập bảng công"** khi vào màn hình (đúng mục đích "Nhập dữ liệu chấm công") |
| payroll-timesheet | `/payroll/timesheet` | timesheet | Bảng công | Chỉ xem, không tự mở modal |
| payroll-calculate | `/payroll/calculate` | calculate | Kỳ lương | Nút "Tính lương kỳ" vẫn ở toolbar chung |
| payroll-sheet | `/payroll/sheet` | sheet | Kỳ lương | Xem bảng lương đã tính (modal "Chi tiết") |
| payroll-post | `/payroll/post` | post | Kỳ lương | Nút Duyệt/Ghi sổ/Hoàn tác nằm trong từng dòng kỳ lương |

`payroll-adjustment`/`payroll-slip` **không** thuộc phạm vi NAV-T01 — đã tách riêng trước đó ở NAV-T04
(dùng `VIEW_LOADERS`, hàm `loadPayAdjView()`/`loadPaySlipView()` độc lập), giữ nguyên `partial`.

## 4. 4 màn hình BHXH & Công đoàn

| Menu id | Route | Mode | Subtab mặc định | Ghi chú riêng |
| --- | --- | --- | --- | --- |
| ins-rate | `/insurance/rate` | rate | Tỷ lệ đóng | — |
| ins-run | `/insurance/run` | run | Phiên bảo hiểm | Nút "Tính phiên bảo hiểm" vẫn ở toolbar chung |
| ins-reconcile | `/insurance/reconcile` | reconcile | Đối chiếu bảng lương | — |
| ins-post | `/insurance/post` | post | Phiên bảo hiểm | Nút Ghi sổ/Hoàn tác nằm trong từng dòng phiên |

---

## 5. Ma trận Tiêu chí Nghiệm thu

| # | Tiêu chí | Áp dụng | Kết quả | Ghi chú |
| --- | --- | --- | --- | --- |
| 1 | Luồng tạo mới | ✅ PASS | — | Nhập nhân viên/bảng công, tính lương/bảo hiểm giữ nguyên hành vi, chỉ đổi entry point |
| 5 | Luồng ghi sổ | ✅ PASS | — | Duyệt/Ghi sổ/Hoàn tác kỳ lương và phiên bảo hiểm giữ nguyên, qua Posting Engine, không đổi |
| 7 | Validation | ✅ PASS | 41/41 + 27/27 | `testPayrollNavigation.js` + `testInsuranceNavigation.js` |
| 8 | Permission | ✅ PASS | — | Giữ nguyên `payroll.view`/`payroll.manage`, `insurance.view`/`insurance.manage`, không đổi |
| 9 | Dữ liệu database | ⬜ N/A | — | Không đổi schema |
| 10 | Bút toán | ⬜ N/A | — | Không đổi Posting Engine/posting_rules |
| 12 | Trạng thái giao diện | ⚠ CHƯA KIỂM CHỨNG BẰNG TRÌNH DUYỆT THẬT | — | Xem mục 7 — Playwright không có sẵn trong môi trường thực hiện đợt này; chỉ xác nhận bằng test cấu trúc (mục 6) + `node --check` (không lỗi cú pháp) + server phục vụ `app.js`/`navigationConfig.js` bình thường (HTTP 200) |
| 14 | Error state | ✅ PASS | — | Mode không hợp lệ → `console.error` + thông báo lỗi rõ, không âm thầm về mặc định |

---

## 6. Test đã chạy

```
node src/config/testPayrollNavigation.js    → 41/41 PASS
node src/config/testInsuranceNavigation.js  → 27/27 PASS
npm test (toàn bộ 21 bộ, bao gồm 2 bộ trên)  → PASS, exit code 0
```

> [!NOTE]
> Đính chính DOC-TEST-COUNT-AUDIT-T01 (2026-07-09): số gốc ghi nhầm "22 bộ", số thật git-verified qua
> commit `caf2a00` = 21.

Kiểm tra: mỗi trong 6+4 menu id có `route`/`mode`/`featureKey` riêng biệt, 6 route Tiền lương khác
nhau từng đôi một, 4 route BHXH khác nhau từng đôi một, không còn `mode: null` (trạng thái lỗi gốc
trước khi sửa), `payroll-adjustment`/`payroll-slip` không lẫn vào phạm vi NAV-T01.

## 7. Giới hạn kiểm thử đợt này

Không có Playwright/Cypress cài sẵn trong môi trường thực hiện đợt này (khác với đợt TSCĐ/CCDC và
NAV-T03/NAV-T04 trước đó, vốn cài Playwright tạm thời). Đã xác nhận:
- `node --check public/app.js` và `node --check public/navigationConfig.js` — không lỗi cú pháp.
- Server phục vụ `app.js`/`navigationConfig.js`/`index.html` bình thường (HTTP 200 qua `curl`).
- Test cấu trúc Node xác nhận registry đúng 100%.

**Chưa** tự xác nhận bằng cách click thật qua trình duyệt (URL đổi, heading đổi, F5, Back/Forward,
0 console error) như các đợt trước. Khuyến nghị: cài Playwright tạm thời và click qua 10 màn hình
(6 Tiền lương + 4 BHXH) trước khi coi đây là nghiệm thu người dùng cuối đầy đủ.

## 8. Files đã thay đổi

| File | Nội dung |
| --- | --- |
| `public/navigationConfig.js` | Thêm `PAYROLL_MODE_OVERRIDES`/`INSURANCE_MODE_OVERRIDES`, wire vào `buildNavigationRegistry()`; cập nhật comment `FEATURE_REGISTRY` |
| `public/app.js` | `loadPayrollView(mode)`/`loadInsuranceView(mode)` nhận tham số mode; thêm `PAYROLL_MODE_META`/`INSURANCE_MODE_META`; tách `openAttImportModal()` thành hàm riêng để tự động gọi khi mode='import'; `renderViewContent()` không còn hardcode tiêu đề cho 'payroll'/'insurance' |
| `src/config/testPayrollNavigation.js` | Mới — 41 test |
| `src/config/testInsuranceNavigation.js` | Mới — 27 test |
| `package.json` | Thêm 2 file test vào `npm test` |
| `docs/project-audit/NAVIGATION-MATRIX.md` | 10 dòng payroll/insurance: `SHARED_VIEW_DEFERRED` → `VALID`; cập nhật mục 4, mục 6 tổng kết số liệu |
| `docs/project-audit/ACTIVE-BACKLOG.md` | Đóng ticket NAV-T01, NAV-T02 |
| `docs/project-audit/CHECKPOINT.md` | Thêm checkpoint mới |
