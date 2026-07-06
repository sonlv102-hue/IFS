# Biên bản Nghiệm thu — NAV-T03: Mapping menu/route/voucherType Tiền mặt & Ngân hàng

Ngày nghiệm thu: 2026-07-06
Kết quả: **✅ DONE** (không cần migration — sửa thuần code frontend + backend)

---

## 1. Thông tin Ticket

| Thuộc tính | Giá trị |
|---|---|
| Phạm vi | Sửa liên kết menu, route và `voucherType` của phân hệ Tiền mặt (Phiếu thu/Phiếu chi) và Ngân hàng (Báo Có/Báo Nợ) |
| Không xử lý | NAV-T01, NAV-T02, NAV-T05, NAV-T06 |
| Migration | **Không** — toàn bộ sửa đổi là code (frontend routing + backend permission), không đổi schema |
| Quyền DB được cấp | Có, theo chính sách "QUYỀN SỬA VÀ BỔ SUNG DATABASE" — thực tế không cần dùng vì lỗi không nằm ở schema |

---

## 2. Xác minh trước khi sửa (ma trận mapping)

| Menu ID | Label | Route (registry) | View loader | voucherType lúc click (trước sửa) | voucherType lúc F5/Back-Forward (trước sửa) | Loại chứng từ DB thực tế | Kết quả trước sửa |
|---|---|---|---|---|---|---|---|
| cash-receipt | Phiếu thu | `/cash/cash-receipt` | cash (renderViewContent) | PT1 | **mất — rơi về default `PC1`** | ph41/ct41 | ❌ Crash (mục 2.1) + ❌ F5/Back sai loại (mục 2.2) |
| cash-payment | Phiếu chi | `/cash/cash-payment` | cash | PC1 | mất (trùng default nên tình cờ đúng) | ph46/ct46 | ❌ Crash |
| bank-credit | Báo Có | `/bank/bank-credit` | bank | BC1 | **mất — rơi về default `BN1`** | ph51/ct51 | ❌ Crash + ❌ F5/Back sai loại |
| bank-debit | Báo Nợ | `/bank/bank-debit` | bank | BN1 | mất (trùng default nên tình cờ đúng) | ph56/ct56 | ❌ Crash |
| bank-transfer-order | Ủy nhiệm chi | `/bank/bank-transfer-order` | bank-unc (module riêng, không dùng ma_ct PK1-BN1) | — | — | bảng UNC riêng | ✅ Không ảnh hưởng |
| jv | Phiếu kế toán | `/general-ledger/jv` | jv | PK1 (chỉ 1 loại, không có nguy cơ lẫn) | luôn PK1 | ph11/ct11 | ✅ Không ảnh hưởng (nhưng thiếu khai báo tường minh trong registry) |

**Câu hỏi bắt buộc theo mục 1 của ticket — trả lời:**

1. Leaf menu ID thật: `cash-receipt`, `cash-payment`, `bank-credit`, `bank-debit` (đã đúng, duy nhất, không đổi).
2. Giá trị `voucherType` hợp lệ trong backend: `PK1`/`PC1`/`PT1`/`BC1`/`BN1` (whitelist trong `getHeaderTableName()`/`getDetailTableName()`, `src/services/voucherService.js`).
3. Mã loại chứng từ thực tế trong database: khớp đúng bảng `ph41`(PT1)/`ph46`(PC1)/`ph51`(BC1)/`ph56`(BN1)/`ph11`(PK1) — xác nhận qua `getHeaderTableName()`.
4. Có nơi nào truyền `bank-unc`/`cash`/`bank`/module cha thay vì leaf ID? — **Không còn** (đã sửa ở NAV-T04, xem `acceptance/NAV-T04-VIEW-SCOPE-FIX.md`; NAV-T03 xác nhận lại, không phát hiện thêm).
5. API có tin hoàn toàn vào `voucherType` từ frontend hay tự kiểm soát? — **Trước khi sửa: một phần không kiểm soát** (mục 2.3 dưới đây) — `requireVoucherPermission()` bỏ qua kiểm tra quyền nếu `type` không khớp whitelist phân biệt hoa/thường; `getHeaderTableName()`/`getDetailTableName()` đã whitelist đúng qua `switch` + `.toUpperCase()`, không có rủi ro SQL injection (tên bảng hard-code, không nối chuỗi từ input).
6. Một menu có thể tải nhầm dữ liệu của loại chứng từ khác? — **Có, trước khi sửa**, qua 2 đường: (a) F5/Back/Forward rơi vào `defaults` cứng trong `renderViewContent()`; (b) không phát hiện lẫn dữ liệu qua API (mỗi bảng vật lý tách riêng theo `ma_ct`, không JOIN nhầm).

---

## 3. Ba lỗi gốc phát hiện (không phải 1 như mô tả ban đầu trong ACTIVE-BACKLOG.md)

### 3.1. Crash khi click — hàm `getTypeName()` chưa từng tồn tại

`renderViewContent()` (`public/app.js`) gọi `pageTitle.innerText = getTypeName(voucherType)`. Hàm `getTypeName` **không được định nghĩa ở bất kỳ đâu** trong `app.js` — chỉ có `getVoucherName(maCt)` (dòng ~4706) làm đúng việc map `ma_ct` → nhãn tiếng Việt, đã được dùng thành công ở nơi khác (dòng ~1304, thống kê dashboard). Mọi lượt click vào 4 menu Phiếu thu/Phiếu chi/Báo Có/Báo Nợ đều ném `ReferenceError` ngay tại dòng này, dừng hàm trước khi gọi `loadVouchersView()` — xác nhận trực tiếp bằng Playwright (browser thật) trước khi sửa:

```
URL after click cash-receipt: http://localhost:3000/cash/cash-receipt
Heading: Trang Tổng Quan          ← không đổi, vẫn là dashboard cũ
New errors: ["pageerror: getTypeName is not defined"]
```

**Sửa:** đổi `getTypeName(voucherType)` → `getVoucherName(voucherType)`.

### 3.2. F5/Back/Forward hiển thị nhầm loại chứng từ

`voucherType` chỉ tồn tại trong `MENU_CONFIG` item (`public/navigationConfig.js`), truyền tay lúc click qua `MenuManager.setActive()` → `navigateTo(menuId, {voucherType})`. `NAVIGATION_REGISTRY` — nguồn mà `activateFromLocation()` (dùng khi F5) và `popstate` handler (Back/Forward) tra cứu — **không có trường này**. Cả hai đường gọi `renderViewContent()` mà không có `voucherType`, rơi vào `defaults` cứng (`cash→PC1`, `bank→BN1`) trong code cũ:

```js
const defaults = { jv: 'PK1', cash: 'PC1', bank: 'BN1' };
const type = validTypes[tabId].includes(voucherType) ? voucherType : defaults[tabId];
```

F5 tại `/cash/cash-receipt` (Phiếu thu, PT1) từng hiển thị nhầm Phiếu chi (PC1) — một dạng "fallback âm thầm" ticket yêu cầu loại bỏ.

**Sửa:** đưa `voucherType` vào chính `NAVIGATION_REGISTRY` entry (sinh từ `MENU_CONFIG.item.voucherType` trong `buildNavigationRegistry()`), route quyết định loại chứng từ thay vì lượt click. `navigateTo()`/`popstate` đọc `entry.voucherType`. Bỏ `defaults`, thay bằng lỗi tường minh (console.error + thông báo lỗi trên UI) nếu registry thiếu/sai — không còn fallback âm thầm.

### 3.3. Lỗ hổng phân quyền backend — `requireVoucherPermission()` so khớp phân biệt hoa/thường

`src/middlewares/authMiddleware.js` (dòng 68 trước sửa) so khớp `type === 'PK1'` (case-sensitive), khác với `getHeaderTableName()`/`getDetailTableName()` (`src/services/voucherService.js`) vốn dùng `.toUpperCase()`. Khi `type` không khớp bất kỳ nhánh nào (vd chữ thường `pk1`, hoặc chuỗi lạ), biến `requiredPerm` giữ nguyên `''`, và điều kiện `if (requiredPerm && !permissions.includes(requiredPerm))` bị bỏ qua hoàn toàn → **request lọt qua middleware không kiểm tra quyền gì cả**, trong khi controller vẫn xử lý đúng bảng (vì có `.toUpperCase()` riêng).

**Xác nhận bằng ca kiểm chứng thật** (vai trò `treasurer`/`thuquy`, seed sẵn trong `src/config/setupDb.js`, chỉ có `cash.view`/`bank.view`, **không có bất kỳ quyền `jv.*` nào**):

| Request | Trước khi sửa | Sau khi sửa |
|---|---|---|
| `GET /vouchers/PK1` (treasurer) | 403 (đúng — có kiểm tra) | 403 |
| `GET /vouchers/pk1` (chữ thường, treasurer) | **200 — LỌT QUA kiểm tra quyền** | 403 (chuẩn hoá hoa/thường → nhận đúng là PK1 → áp đúng permission `jv.view` → từ chối) |
| `GET /vouchers/xyz` (ngoài whitelist, treasurer) | 200 (lọt qua, rồi 500 ở tầng dưới do `getHeaderTableName` throw) | 400 `INVALID_VOUCHER_TYPE` (từ chối ngay tại middleware) |

**Sửa:** chuẩn hoá `const type = (req.params.type || '').toUpperCase()`; thêm nhánh `else` từ chối rõ ràng (400) khi `type` ngoài whitelist PK1/PT1/PC1/BC1/BN1, thay vì để `requiredPerm` rỗng lọt qua. Đã kiểm chứng chuẩn hoá không chặn nhầm người dùng hợp lệ: `kttruong` (chief_accountant, có `jv.view`) gọi `GET /vouchers/pk1` (chữ thường) vẫn trả 200.

Lưu ý: **Admin luôn bypass permission check trước khi chạy tới đoạn whitelist này** (đúng theo quy tắc dự án tại `CLAUDE.md` mục 7 — "Admin role luôn full quyền — bypass permission check ở cả middleware") — hành vi này giữ nguyên, không sửa.

---

## 4. Files đã thay đổi

| File | Thay đổi |
|---|---|
| `public/navigationConfig.js` | `buildNavigationRegistry()`: mang `voucherType` từ `MENU_CONFIG.item.voucherType` vào entry; thêm `voucherType: 'PK1'` cho menu `jv` |
| `public/app.js` | Sửa `getTypeName` → `getVoucherName` (hàm đúng đã có sẵn); `navigateTo()`/`popstate` đọc `entry.voucherType` thay vì `opts.voucherType`; bỏ `defaults` fallback trong `renderViewContent()`, thay bằng lỗi tường minh; `MenuManager.setActive()` bỏ tham số `voucherType` (không còn cần — registry là nguồn duy nhất) |
| `src/middlewares/authMiddleware.js` | `requireVoucherPermission()`: chuẩn hoá `.toUpperCase()`; thêm nhánh từ chối 400 khi `type` ngoài whitelist (đóng lỗ hổng bypass permission) |
| `src/config/testNavT03VoucherTypeMapping.js` | **Mới** — 41 test case (registry mapping, API whitelist/permission, lọc đúng loại chứng từ, luồng tạo mới, dọn dẹp dữ liệu test) |
| `package.json` | Thêm `testNavT03VoucherTypeMapping.js` vào script `test` |
| `docs/project-audit/{NAVIGATION-MATRIX,ACTIVE-BACKLOG,CHECKPOINT,07-implementation-plan}.md` | Cập nhật theo mục 6 |

---

## 5. Test đã chạy

### 5.1. `testNavT03VoucherTypeMapping.js` (mới) — 41/41 PASS

```
node src/config/testNavT03VoucherTypeMapping.js  (cần server chạy ở :3000)
Kết quả: 41/41 PASS
```

Phủ đủ 14 yêu cầu kiểm thử của ticket (mục 7): mapping menu→route→voucherType đúng registry (1-3); API chỉ trả đúng loại chứng từ, không lẫn loại khác (4-5); `voucherType` ngoài whitelist bị từ chối 400 — kể cả ca tái hiện lỗ hổng phân biệt hoa/thường (6); thiếu/sai `voucherType` không fallback âm thầm — kiểm tra qua registry (7); permission theo vai trò hoạt động đúng — treasurer (8); luồng tạo mới PT1 lưu đúng `ma_ct` (14); dọn dẹp dữ liệu test ngay sau khi kiểm tra, xác nhận 0 dòng rác còn lại trong `ph41` (truy vấn trực tiếp `MinERP_DEV`).

### 5.2. Playwright thật (browser thật, không mock) — 18/18 PASS, 0 console error

```
Click [cash-receipt] → url=/cash/cash-receipt heading="Phiếu thu tiền mặt" activeCount=1 newConsoleErrors=0
Click [cash-payment] → url=/cash/cash-payment heading="Phiếu chi tiền mặt" ...
F5 tại /cash/cash-receipt: heading vẫn "Phiếu thu..." (KHÔNG lật thành "Phiếu chi")
Back về /cash/cash-payment, heading đúng "Phiếu chi" | Forward về /cash/cash-receipt, heading đúng "Phiếu thu"
Click [bank-credit]/[bank-debit] + F5 tại /bank/bank-credit: heading đúng "Báo có..." (KHÔNG lật thành Báo nợ)
Hồi quy: bank-transfer-order, jv, accounts, dashboard vẫn hoạt động đúng
=== 18/18 checks passed ===
```

Kịch bản Playwright tái hiện chính xác 2 bug đã sửa (crash lúc click, và F5/Back/Forward hiển thị nhầm loại chứng từ) — chạy trước khi sửa để xác nhận lỗi có thật, chạy lại sau khi sửa để xác nhận đã hết.

### 5.3. Hồi quy — toàn bộ

```
npm test (18 bộ) → PASS, exit code 0
```

Không bộ test nào trong 17 bộ hiện có bị ảnh hưởng bởi thay đổi `authMiddleware.js`/`navigationConfig.js`/`app.js` (đã kiểm tra `testAccountingCoreFixes.js`, `testP0Fixes.js` — toàn bộ dùng type viết hoa đúng chuẩn, không phụ thuộc hành vi lọt-qua cũ).

---

## 6. Điều kiện DONE (đối chiếu yêu cầu gốc)

- [x] Tất cả leaf menu truyền đúng loại chứng từ (qua `NAVIGATION_REGISTRY.voucherType`, không qua module cha).
- [x] Không menu nào dùng module cha (`cash`/`bank`) làm `voucherType` — mỗi leaf có `voucherType` riêng trong registry.
- [x] Backend có whitelist (đã có sẵn ở `getHeaderTableName`/`getDetailTableName`; nay `requireVoucherPermission` cũng whitelist nhất quán).
- [x] Không có fallback sang loại mặc định (đã bỏ `defaults` ở frontend; backend từ chối 400 thay vì lọt qua).
- [x] Route/F5/Back/Forward đúng — xác nhận bằng Playwright thật.
- [x] Không lẫn dữ liệu giữa Tiền mặt và Ngân hàng — mỗi bảng vật lý tách riêng theo `ma_ct`, xác nhận qua test API.
- [x] Test mục tiêu (41/41) và toàn bộ `npm test` (18 bộ) PASS.
- [x] Không còn dữ liệu test rác — đã xác nhận `SELECT ... FROM ph41 WHERE so_ct LIKE 'NAVT03%'` trả 0 dòng sau khi chạy test.

## 7. Rủi ro còn lại / ngoài phạm vi

- `payroll`/`insurance` (12 menu) vẫn dùng chung 1 view không phân biệt nội dung — khác loại lỗi với cash/bank, để lại cho `NAV-T01`/`NAV-T02`.
- `NAV-T05` (race condition dashboard) và `NAV-T06` (thiếu ô giá bán/chi phí thanh lý) không thuộc phạm vi ticket này, giữ nguyên trong `ACTIVE-BACKLOG.md`.
