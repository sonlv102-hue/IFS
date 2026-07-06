# Biên bản Nghiệm thu — NAV-T04: Sửa 4 view loader khai báo sai scope (crash khi mở)

Ngày nghiệm thu: 2026-07-06
Kết quả: **✅ DONE**

---

## 1. Thông tin Ticket

| Thuộc tính | Giá trị |
|---|---|
| Mã | NAV-T04 |
| Phạm vi | Chỉ 4 hàm: `loadApprovalPendingView`, `loadUnpostedVouchersView`, `loadPayAdjView`, `loadPaySlipView`. Không xử lý NAV-T01/T02/T03, không phát triển API mới, không sửa nghiệp vụ/database, không refactor toàn bộ `app.js` |
| Migration | Không |
| File chính | `public/app.js`, `public/navigationConfig.js` |

## 2. Nguyên nhân gốc

`public/app.js` đóng gói toàn bộ logic trong `document.addEventListener('DOMContentLoaded', () => { ... });`. Bốn hàm trên được khai báo **sau dấu đóng `});`** của closure này — tức ở scope top-level của module, không phải bên trong closure.

JavaScript resolve biến tự do theo **scope nơi hàm được khai báo** (lexical scoping), không phải nơi hàm được gọi. Vì cả 4 hàm được gọi từ **bên trong** closure (qua dispatcher `navigateTo`/`renderViewContent`) nhưng lại được khai báo **bên ngoài**, khi chạy chúng không nhìn thấy các biến `tabContent`, `apiCall`, `MenuManager` vốn là `const`/function khai báo bên trong closure → `ReferenceError` ngay khi mở màn hình.

Ngoài ra, `menuNav` (dùng thay cho `MenuManager`) và `showToast` (dùng ở 39 vị trí khác trong toàn file, không riêng 4 hàm này) **chưa từng được định nghĩa ở bất kỳ đâu** — xác nhận bằng `grep -n "function showToast" public/app.js` → không có kết quả, và `grep -n "menuNav\s*="` → không có kết quả.

**Không phải lỗi kiến trúc menu/route** (route/NAVIGATION_REGISTRY/active-state của 4 menu này đã đúng từ đợt sửa Navigation Architecture trước) — đây thuần túy là lỗi vị trí khai báo + 2 phụ thuộc còn thiếu (`menuNav`, `showToast`).

## 3. Đã sửa

1. **Di chuyển cả 4 hàm vào trong closure** (trước dấu đóng `});`), giữ nguyên toàn bộ logic nghiệp vụ — không viết lại.
2. **Thêm hàm `showToast(message, type)`** — tiện ích UI nhỏ (toast góc màn hình, tự ẩn sau 3s), không phải API mới, không đổi nghiệp vụ. Dùng lại được cho 39 lệnh gọi `showToast` khác đã có sẵn trong file (trước đây đều sẽ crash khi chạm tới).
3. **Sửa `menuNav.setActive(...)` → `MenuManager.setActive(...)`** — biến đúng đã tồn tại từ đợt sửa Navigation Architecture, chỉ là 4 hàm này lỡ dùng tên cũ chưa từng được định nghĩa.
4. **Sửa 3 chỗ truyền menu id không hợp lệ** (không phải leaf id thật trong `NAVIGATION_REGISTRY`):
   - `menuNav.setActive('bank-unc', ...)` → `MenuManager.setActive('bank-transfer-order', ...)` (`'bank-unc'` là `tabTarget`, không phải `id`)
   - `tab: 'cash'` trong bảng tra loại chứng từ → `tab: 'cash-payment'`
   - `tab: 'bank'` → `tab: 'bank-credit'`
   (`'cash'`/`'bank'` là group id, không phải leaf id — click sẽ không điều hướng được gì)
5. **Chuẩn hoá thành `VIEW_LOADERS` registry** (chỉ 4 entry, không đụng 35 nhánh còn lại của `renderViewContent`):
   ```js
   const VIEW_LOADERS = {
     'payroll-adjustment': { title, subtitle, fn: loadPayAdjView },
     'payroll-slip':       { title, subtitle, fn: loadPaySlipView },
     'pending-vouchers':   { title, subtitle, fn: loadApprovalPendingView },
     'unposted-vouchers':  { title, subtitle, fn: loadUnpostedVouchersView },
   };
   ```
   `renderViewContent` tra `VIEW_LOADERS[tabId]` trước, báo `console.error` nếu `loader.fn` không phải function (không fallback âm thầm), bắt cả lỗi đồng bộ lẫn promise reject của `loader.fn()` để hiển thị error state thay vì crash trắng trang.
6. **Thêm `SHOW_DEVELOPMENT_FEATURES`** (cờ cấu hình trong `navigationConfig.js`, mặc định `true`) + `isMenuVisible(menuId, showDevFeatures = SHOW_DEVELOPMENT_FEATURES)`: status `broken`/`hidden` luôn ẩn; `todo`/`partial` ẩn khi cờ tắt. Mặc định `true` để **không đổi hành vi hiện tại** của 247 menu item (điều này là quyết định vận hành khi triển khai production nghiêm ngặt, không phải quyết định trong phạm vi NAV-T04). Wire vào `MenuManager.buildLeafItem` — menu không hợp lệ theo cờ thì `return null` (không render), cùng cơ chế với menu thiếu registry entry.

## 4. Feature status — không đánh DONE chỉ vì mở được

| Menu id | Trước NAV-T04 | Sau NAV-T04 | Vì sao |
|---|---|---|---|
| `pending-vouchers` | `done` (nhưng thực crash) | `done` (nay thật sự đúng) | Playwright xác nhận: mở đúng, API lọc đúng `status IN ('pending','approved')` (không đồng nhất với `status='0'`), empty state đúng khi 0 UNC chờ duyệt |
| `unposted-vouchers` | `done` (nhưng thực crash) | `done` (nay thật sự đúng) | Playwright xác nhận: hiển thị đúng 13 chứng từ thật từ DB, không lẫn với danh sách chờ duyệt |
| `payroll-adjustment` | *(không có trong registry → todo)* | `partial` | Mở đúng, không crash, empty state đúng (chưa có bản ghi điều chỉnh nào). Test tạo mới thật qua UI trả lỗi validate nghiệp vụ có sẵn ("nhân viên không tồn tại hoặc đã nghỉ") với dữ liệu mẫu hiện có trong `MinERP_DEV` — **chưa xác nhận được luồng tạo mới thành công đầu-cuối**, nên không đánh `done` |
| `payroll-slip` | `partial` | `partial` (không đổi) | Mở đúng, không crash, empty state đúng (chưa có kỳ lương nào tính). Chưa xác nhận với dữ liệu payroll run thật (chưa có kỳ lương nào trong DB để thử) |

## 5. Ma trận Tiêu chí Nghiệm thu

| # | Tiêu chí | Áp dụng | Kết quả | Ghi chú |
|---|---|---|---|---|
| 1 | Luồng tạo mới | ✅ PASS | — | `payroll-adjustment`: modal tạo mới hoạt động, validate lỗi hiển thị đúng (không crash) |
| 2 | Luồng sửa | ⬜ N/A | — | Ngoài phạm vi test sâu (chỉ xác nhận UI mở đúng) |
| 3 | Luồng xóa / hủy | ⬜ N/A | — | |
| 4 | Luồng duyệt | ⬜ N/A | — | `pending-vouchers` là màn hình xem, không test luồng duyệt thật |
| 5 | Luồng ghi sổ | ⬜ N/A | — | Không đụng Posting Engine |
| 6 | Luồng hủy ghi sổ | ⬜ N/A | — | |
| 7 | Validation | ✅ PASS | — | Lỗi validate nghiệp vụ (`payroll-adjustment`) hiển thị đúng trong form, không crash |
| 8 | Permission | ✅ PASS | — | Không đổi (`jv.view`/`payroll.view` giữ nguyên) |
| 9 | Dữ liệu database | ⬜ N/A | — | Không đổi schema |
| 10 | Bút toán | ⬜ N/A | — | |
| 11 | Audit log | ⬜ N/A | — | |
| 12 | Trạng thái giao diện | ✅ PASS | 10/10 | Playwright: URL/heading/active đúng cho cả 4 màn hình |
| 13 | Empty state | ✅ PASS | 3/4 xác nhận có dữ liệu rỗng thật | `pending-vouchers` (0 UNC chờ), `payroll-adjustment` (chưa có điều chỉnh), `payroll-slip` (chưa có kỳ lương) |
| 14 | Error state | ✅ PASS | — | `payroll-adjustment` tạo mới với nhân viên không hợp lệ → lỗi hiển thị đúng trong form, modal không đóng, không crash |
| 15 | Dữ liệu trùng | ⬜ N/A | — | |

## 6. Test đã chạy

### 6.1. Test cấu trúc (testNavT04ViewLoaders.js)

```
Lệnh:  node src/config/testNavT04ViewLoaders.js
Kết quả: 31/31 PASS
```

Phủ đủ 12 yêu cầu kiểm thử của ticket (mục 8 trong yêu cầu gốc):

| # | Yêu cầu | Cách kiểm | Kết quả |
|---|---|---|---|
| 1 | Click menu không phát sinh ReferenceError | Playwright — 0 console error qua toàn phiên | ✅ |
| 2 | Loader tồn tại trong registry | `testNavT04ViewLoaders.js` — entry + `route`/`view` | ✅ |
| 3 | URL thay đổi đúng | Playwright — so khớp `location.pathname` | ✅ |
| 4 | Heading đúng | Playwright — so khớp `#page-title` | ✅ |
| 5 | Chỉ một menu active | Playwright — `activeCount === 1` mọi lần click | ✅ |
| 6 | F5 vẫn mở đúng màn hình | Playwright — reload tại `/payroll/payroll-slip`, URL giữ nguyên | ✅ |
| 7 | Back/Forward hoạt động | Playwright — Back về `payroll-adjustment`, Forward về `payroll-slip`, active đồng bộ | ✅ |
| 8 | API lỗi hiển thị error state | Test tạo điều chỉnh công với emp_code không hợp lệ → lỗi hiển thị trong form | ✅ |
| 9 | API rỗng hiển thị empty state | Playwright — cả 3/4 màn hình thực tế đang rỗng đều hiển thị thông báo rỗng đúng | ✅ |
| 10 | Không có console error | Playwright — `consoleErrors.length === 0` toàn phiên (kể cả sau thao tác tạo lỗi validate) | ✅ |
| 11 | Menu PARTIAL/TODO ẩn khi `SHOW_DEVELOPMENT_FEATURES=false` | `testNavT04ViewLoaders.js` — `isMenuVisible(id, false)` | ✅ |
| 12 | Menu hiện trong DEV khi flag=true | `testNavT04ViewLoaders.js` — `isMenuVisible(id, true)` | ✅ |

### 6.2. Kiểm thử trình duyệt thật (Playwright headless Chromium)

```
10/10 checks PASSED, 0 console errors
```

Click 4 menu → URL/heading/active đúng từng màn hình → F5 tại `/payroll/payroll-slip` giữ nguyên → Back về `/payroll/payroll-adjustment` (active đồng bộ) → Forward về `/payroll/payroll-slip`.

### 6.3. Hồi quy — toàn bộ test suite + Playwright FA/CCDC

```
npm test (16 bộ)          → PASS, exit code 0
Playwright FA/CCDC (26 checks) → 26/26 PASS, 0 console error (không hồi quy)
```

## 7. Phát hiện phụ trong lúc kiểm thử (không thuộc phạm vi NAV-T04)

Khi test bằng cách click `unposted-vouchers` **ngay sau khi đăng nhập** (trước khi `loadDashboardView()`'s fetch đã hoàn tất), nội dung dashboard cũ ghi đè lên nội dung `unposted-vouchers` mới — một race condition có thật (fetch dashboard chậm resolve sau khi đã điều hướng đi nơi khác, không kiểm tra "view này còn active không" trước khi ghi `tabContent`). Xác nhận: khi đợi dashboard tải xong trước (hành vi người dùng bình thường), không còn hiện tượng này. Đã ghi ticket `NAV-T05` (P2) vào `ACTIVE-BACKLOG.md` — không sửa vì cần cơ chế chung cho mọi view loader async, vượt phạm vi "chỉ 4 hàm" của NAV-T04.

## 8. Điều kiện DONE (đối chiếu yêu cầu gốc)

- [x] Cả 4 route không crash.
- [x] Loader nằm trong scope đúng (bên trong closure).
- [x] Không dùng fallback âm thầm (báo lỗi console + hiển thị error state nếu loader thiếu/throw).
- [x] Không có console error (xác nhận bằng Playwright toàn phiên, kể cả khi cố ý kích hoạt lỗi validate).
- [x] F5 và Back/Forward hoạt động.
- [x] Production không hiển thị chức năng chưa sẵn sàng — cơ chế `SHOW_DEVELOPMENT_FEATURES` đã sẵn sàng (mặc định `true`, giữ nguyên hành vi hiện tại; chuyển `false` là quyết định vận hành ngoài phạm vi ticket này).
- [x] Test mục tiêu (`testNavT04ViewLoaders.js`, 31/31) và `npm test` (16 bộ) đều PASS.

## 9. Files đã thay đổi

| File | Thay đổi |
|---|---|
| `public/app.js` | Di chuyển 4 hàm vào trong closure; thêm `showToast()`; thêm `VIEW_LOADERS`; sửa `menuNav`→`MenuManager` + 3 menu id sai; wire `isMenuVisible()` vào `buildLeafItem` |
| `public/navigationConfig.js` | Thêm `SHOW_DEVELOPMENT_FEATURES`, `isMenuVisible()`; cập nhật `FEATURE_REGISTRY['payroll-adjustment']` = `'partial'` (mới), `FEATURE_REGISTRY['payroll-slip']` giữ `'partial'` |
| `src/config/testNavT04ViewLoaders.js` | **Mới** — 31 test case |
| `package.json` | Thêm `testNavT04ViewLoaders.js` vào script `test` |
