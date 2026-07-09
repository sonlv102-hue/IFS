# Biên bản Nghiệm thu — AUTH-T01: Rà soát fail-open trong phân quyền backend

Ngày nghiệm thu: 2026-07-06
Kết quả: **✅ DONE** (không cần migration — sửa thuần code)

---

## 1. Thông tin Ticket

| Thuộc tính | Giá trị |
|---|---|
| Phạm vi | Rà soát toàn bộ middleware xác thực/phân quyền để tìm mẫu lỗi fail-open tương tự `requireVoucherPermission()` (NAV-T03) |
| Không xử lý | NAV-T06, phát triển UI, nghiệp vụ kế toán |
| Migration | **Không** — không phát hiện bằng chứng database phân quyền sai; toàn bộ sửa đổi là code |

---

## 2. Phạm vi đã rà soát

Xác nhận bằng `grep -rl` toàn bộ `src/` cho các tên hàm liệt kê trong ticket (`requirePermission`, `requireRole`, `requireVoucherPermission`, `checkPermission`, `authorize`, `canAccess`, `hasPermission`, `isAdmin`, `superadmin`, `bypass`, `skipPermission`, `allowedTypes`, `permissionMap`): **chỉ có 1 file middleware** — `src/middlewares/authMiddleware.js` (3 hàm: `authenticateToken`, `requirePermission`, `requireVoucherPermission`). Không có middleware phân quyền nào khác trong repo. Đã đọc toàn bộ file này (131 dòng) và toàn bộ ~110 route trong `server.js` (356 dòng) — không đọc sâu logic nghiệp vụ bên trong controller/service ngoài phần cần thiết để xác minh guard.

Ma trận đầy đủ: [SECURITY-PERMISSION-MATRIX.md](file:///f:/MiniERP/docs/project-audit/SECURITY-PERMISSION-MATRIX.md).

---

## 3. Kết luận rà soát 3 middleware

| Middleware | Fail-open? |
|---|---|
| `authenticateToken` | Không — 401 khi thiếu token, 403 khi token sai/hết hạn, chỉ `next()` khi verify JWT thành công |
| `requirePermission(code)` | Không — `code` là chuỗi cố định khai báo tại thời điểm đăng ký route (không phải từ input request), không có bước "mapping" nên không có nhánh "không tìm thấy mapping nhưng vẫn next()" |
| `requireVoucherPermission(action)` | **Đã sửa ở NAV-T03** trước phiên này (so khớp phân biệt hoa/thường → whitelist rỗng lọt qua) — nay đã chuẩn hoá + fail-closed |

---

## 4. Hai phát hiện mới — cả hai đã sửa

### 4.1. MISSING_GUARD (P0) — `GET /api/v1/print/:type/:id`

**Hiện trạng trước khi sửa:** route đăng ký chỉ có `authenticateToken`, **không có** `requireVoucherPermission`/`requirePermission`, trong khi route JSON tương đương (`GET /api/v1/vouchers/:type/:id`) đã được `requireVoucherPermission('view')` bảo vệ đúng. `printController.js` render toàn bộ nội dung chứng từ (đối tác, tài khoản hạch toán, số tiền, diễn giải, thông tin công ty) thành HTML — dữ liệu tài chính nhạy cảm tương đương API JSON.

**Bằng chứng thực nghiệm (trước khi sửa):**

```
treasurer (role: treasurer, permissions: cash.view, bank.view — KHÔNG có bất kỳ jv.* nào)

GET /api/v1/vouchers/PK1?limit=1   → 403 (đúng — có kiểm tra)
GET /api/v1/print/PK1/APK10078395  → 200, trả về đầy đủ HTML "PHIẾU KẾ TOÁN"
                                       với số tiền/tài khoản/diễn giải thật
```

**Đã sửa:** thêm `requireVoucherPermission('view')` vào route trong `server.js`:

```js
app.get('/api/v1/print/:type/:id', authenticateToken, requireVoucherPermission('view'), printVoucher);
```

**Xác nhận sau khi sửa:**

```
treasurer: GET /print/PK1/APK10078395  → 403 (chặn đúng, không có jv.view)
treasurer: GET /print/PT1/<id>          → 200 (vẫn hoạt động — có cash.view, không bị xiết nhầm)
admin:     GET /print/PK1/APK10078395  → 200 (admin bypass giữ nguyên, không đổi)
Không token: GET /print/PT1/<id>       → 401
Type ngoài whitelist: GET /print/xyz/1 → 400
Chữ thường: GET /print/pk1/<id> (treasurer) → 403 (không lọt qua như mẫu lỗi NAV-T03)
```

### 4.2. Thiếu kiểm tra trạng thái khóa tài khoản khi refresh token (P1) — `refreshMe()`

**Hiện trạng trước khi sửa:** `GET /api/v1/auth/me` (gọi tự động ở mọi lần khởi động app theo CLAUDE.md mục 2) chỉ tra lại `role`/`permissions` từ DB, **không tra `users.status`**. JWT là stateless — `authenticateToken` chỉ verify chữ ký/hạn token, không tra DB — nên nếu admin khóa 1 tài khoản, token cũ của user đó (nếu chưa hết hạn 8h) vẫn tiếp tục hoạt động bình thường, kể cả qua chính endpoint có nhiệm vụ "làm mới quyền."

**Bằng chứng thực nghiệm (trước khi sửa):**

```
1. treasurer đăng nhập, lấy token T.
2. admin khóa tài khoản treasurer (PUT /users/:id/status {status:'0'}) → 200.
3. GET /auth/me với token T (đã bị khóa) → 200 (refresh thành công, quyền vẫn hoạt động)
```

**Đã sửa:** thêm truy vấn `SELECT status FROM users WHERE id=@userId` đầu hàm `refreshMe()`, từ chối 403 `USER_INACTIVE` nếu khác `'1'`.

**Xác nhận sau khi sửa:**

```
GET /auth/me trước khi khóa            → 200
admin khóa tài khoản                    → 200
GET /auth/me với token CŨ sau khi khóa  → 403 USER_INACTIVE (đã chặn)
Mở lại tài khoản (cleanup)              → 200
GET /auth/me sau khi mở lại             → 200 (khôi phục bình thường)
```

**Giới hạn còn lại (không sửa, ghi ticket riêng):** đây chỉ thu hẹp cửa sổ rủi ro (tối đa tới lần `/auth/me` tiếp theo hoặc 8h), không phải revocation tức thời cho MỌI request — xem `AUTH-T03` trong `ACTIVE-BACKLOG.md`.

---

## 5. Đối chiếu 15 mẫu lỗi bắt buộc rà soát

Xem bảng đầy đủ tại `SECURITY-PERMISSION-MATRIX.md` mục 3. Tóm tắt: chỉ phát hiện mẫu #1/#2/#3 (đã sửa ở NAV-T03, trong `requireVoucherPermission`) và mẫu #7/#8 (route quên gắn middleware — `/print/:type/:id`, đã sửa). Mẫu #9 (thiếu company_id/ma_dvcs scope) có thật nhưng là đặc điểm kiến trúc từ đầu dự án — ghi ticket `AUTH-T02`, không tự sửa. 11 mẫu còn lại: không phát hiện.

---

## 6. Test thực nghiệm — `testAuthT01PermissionFailClosed.js` (mới) — 33/33 PASS

```
node src/config/testAuthT01PermissionFailClosed.js  (cần server chạy ở :3000)
Kết quả: 33/33 PASS
```

Test bằng **API thật** (không mock middleware), theo đúng thứ tự ưu tiên của ticket:

1. **Không đăng nhập → 401** trên 9 route đại diện: Chứng từ kế toán, Tiền mặt, Ngân hàng, TSCĐ, CCDC, Tiền lương, BHXH, Báo cáo tài chính, Quản trị người dùng, In chứng từ.
2. **treasurer** (role thật, seed sẵn `src/config/setupDb.js`: `dashboard.view/accounts.view/partners.view/cash.view/bank.view`, KHÔNG có `jv.*/assets.*/payroll.*/insurance.*/admin.*`) **thiếu quyền → 403** trên 8 route thuộc 6 module ưu tiên đầu (Chứng từ kế toán, TSCĐ, CCDC, Lương, BHXH, Báo cáo, Quản trị).
3. **treasurer đúng quyền → 200** trên 4 route Tiền mặt/Ngân hàng (PT1/PC1/BC1/BN1).
4. **Fix #1** — `/print/:type/:id`: treasurer bị chặn đúng cho PK1 (403), vẫn dùng được cho PT1 (200 — không xiết nhầm), admin không đổi hành vi (200), không token → 401, type rác → 400, chữ thường `pk1` → 403 (không lọt qua).
5. **Fix #2** — khóa tài khoản `thuquy` giữa phiên bằng token thật đã cấp trước đó, xác nhận `/auth/me` bị từ chối 403 `USER_INACTIVE` với token cũ; **luôn mở lại tài khoản trong khối `finally`** (không để lại trạng thái khóa dù test pass hay fail) — xác nhận khôi phục bình thường sau khi mở khóa.
6. **Route alias** — `/unc/:id/print` (route riêng cho UNC, đã có `requirePermission('bank.view')` từ trước) đối chiếu nhất quán với `/print/:type/:id` (route chung, vừa thêm guard).

Không dùng tài khoản/dữ liệu giả lập ngoài các user seed sẵn (`admin`, `thuquy`) — không tạo user mới, không để lại dữ liệu test nào trong `MinERP_DEV` (chỉ đọc + 1 lock/unlock được hoàn tác ngay trong cùng lần chạy).

---

## 7. Test hồi quy

```
npm test (19 bộ, gồm testAuthT01PermissionFailClosed.js mới — testNavT03VoucherTypeMapping.js đã có từ trước, thuộc NAV-T03) → PASS, exit code 0
```

> [!NOTE]
> Đính chính DOC-TEST-COUNT-AUDIT-T01 (2026-07-09): số gốc ghi nhầm "20 bộ", số thật git-verified qua
> commit `dd124aa` = 19.

Tổng số test case cộng dồn từ các bộ có in kết quả dạng đếm được: **~410 test case, 0 fail, 0 skip** (một số bộ test cũ hơn — `testLogin`, `testVouchers`, `testReports`, `testBankMigration*`, `testBankMenu` — không in dòng tổng kết dạng đếm, nhưng `npm test` dùng `&&` nối tiếp nên bất kỳ bộ nào exit khác 0 sẽ dừng toàn chuỗi; exit code 0 cuối cùng xác nhận cả 19 bộ đều pass).

Không bộ test nào trong 18 bộ hiện có bị ảnh hưởng bởi 2 thay đổi (`server.js` thêm 1 tham số middleware; `authController.js` thêm 1 bước kiểm tra đầu `refreshMe`) — đã xác nhận `testStability.js`/`testP0Fixes.js`/`testAccountingCoreFixes.js` (đều dùng token admin, không bị ảnh hưởng bởi kiểm tra `status` vì admin luôn active) vẫn PASS nguyên vẹn.

---

## 8. Điều kiện DONE (đối chiếu yêu cầu gốc)

- [x] Không còn middleware fail-open đã biết (`requireVoucherPermission` đã sửa ở NAV-T03, xác nhận lại; không phát hiện middleware nào khác).
- [x] Type/action/module ngoài whitelist đều bị từ chối (400) — áp dụng nhất quán cho cả `/vouchers/:type` và `/print/:type/:id`.
- [x] Mọi route quan trọng có guard — phát hiện 1 route thiếu (`/print/:type/:id`), đã sửa.
- [x] Phạm vi đơn vị/chi nhánh được kiểm tra — **kết luận: hiện KHÔNG có scope theo `ma_dvcs`** trong toàn bộ hệ thống (đặc điểm kiến trúc, không phải regression); ghi ticket `AUTH-T02` (P1) thay vì tự sửa vì cần quyết định thiết kế.
- [x] Không còn case mismatch bypass — `requireVoucherPermission` đã chuẩn hoá, áp dụng cho cả route mới thêm guard.
- [x] Test role thực nghiệm PASS (33/33, dùng API thật + user thật, không mock).
- [x] Toàn bộ `npm test` PASS (19 bộ, exit code 0; đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09 —
      số gốc "20 bộ").

## 9. Files đã thay đổi

| File | Thay đổi |
|---|---|
| `server.js` | Route `GET /api/v1/print/:type/:id`: thêm `requireVoucherPermission('view')` |
| `src/controllers/authController.js` | `refreshMe()`: thêm kiểm tra `users.status` trước khi cấp lại token, từ chối 403 `USER_INACTIVE` nếu tài khoản bị khóa |
| `src/config/testAuthT01PermissionFailClosed.js` | **Mới** — 33 test case (401/403/200 theo module, 2 ca tái hiện lỗ hổng đã sửa, dọn dẹp trạng thái khóa) |
| `package.json` | Thêm `testAuthT01PermissionFailClosed.js` vào script `test` |
| `docs/project-audit/SECURITY-PERMISSION-MATRIX.md` | **Mới** — ma trận ~110 route, đối chiếu 15 mẫu lỗi |
| `docs/project-audit/{ACTIVE-BACKLOG,CHECKPOINT,GO-LIVE-READINESS}.md` | Cập nhật theo mục 10 |

## 10. Rủi ro còn lại / ngoài phạm vi

- `AUTH-T02` (P1) — không có scope theo `ma_dvcs`/chi nhánh trong toàn bộ mô hình phân quyền — cần quyết định thiết kế, ảnh hưởng rộng, không tự mở rộng trong ticket này.
- `AUTH-T03` (P2) — JWT không có revocation tức thời; đã giảm thiểu một phần qua `refreshMe()`, chưa triệt để (cần tra DB mỗi request hoặc bảng blacklist token — đổi kiến trúc lớn hơn).
- `NAV-T06` — không xử lý trong phiên này theo đúng chỉ định.
