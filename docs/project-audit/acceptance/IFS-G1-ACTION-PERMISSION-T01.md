# Biên bản nghiệm thu — IFS-G1-ACTION-PERMISSION-T01

**Ngày:** 2026-07-09
**Trạng thái:** ✅ DONE
**Bối cảnh:** Giai đoạn 1 (lõi kế toán dùng chung) — phân quyền chi tiết theo hành động cho
PT1/PC1 (cash) và BC1/BN1 (bank), mirror mô hình đã có sẵn của PK1 (jv).

## 1. Hiện trạng khảo sát (trước khi sửa)

Đọc trực tiếp `src/middlewares/authMiddleware.js` + truy vấn bảng `permissions`/`role_permissions`
trên `MinERP_DEV`:

- Nhóm `jv` (PK1) có sẵn 6 permission chi tiết (`view/create/update/delete/approve/cancel`) —
  nhưng code chỉ dùng 5/6. Route `PUT /vouchers/:type/:id` (sửa) dùng action `'write'`, bị gán
  chung vào `jv.create`. **`jv.update` tồn tại trong DB, được gán sẵn cho role, nhưng chưa từng
  được kiểm tra ở đâu — quyền "chết"**.
- Nhóm `cash` (PT1/PC1) và `bank` (BC1/BN1) chỉ có 2 quyền mỗi nhóm (`view`/`create`). Mọi hành
  động khác (`update`/`delete`/`approve`/`cancel`) đều dùng chung `cash.create`/`bank.create`.
  Sau `IFS-G1-VOUCHER-LIFECYCLE-T01`, hệ quả: ai có `cash.create` cũng tự gửi duyệt → tự duyệt →
  tự hủy được phiếu của chính họ — không có phân tách nhiệm vụ, trái với PK1 (chỉ Kế toán
  trưởng/Quản trị hệ thống có `jv.approve`/`jv.cancel`).
- Gán quyền hiện tại theo vai trò (4 role, không tính `admin` — bypass toàn bộ):

  | Vai trò | jv | cash | bank |
  | --- | --- | --- | --- |
  | Kế toán trưởng | đủ 6 | view+create | view+create |
  | Quản trị hệ thống | đủ 6 | view+create | view+create |
  | Kế toán viên | view/create/update/delete (không approve/cancel) | view+create | view+create |
  | Thủ quỹ | không có | chỉ view | chỉ view |

## 2. Phương án đã duyệt

Xác nhận qua `AskUserQuestion` trước khi chạy migration:

1. Gán `approve`/`cancel` (cash+bank) mặc định **chỉ** cho Kế toán trưởng + Quản trị hệ thống —
   mirror đúng `jv.approve`/`jv.cancel` hiện tại. Kế toán viên có `update`/`delete` nhưng KHÔNG tự
   duyệt/hủy được. Thủ quỹ giữ nguyên chỉ view.
2. Đặt tên 8 permission mới: `cash.update/delete/approve/cancel`, `bank.update/delete/approve/
   cancel`. Tách `jv.update` khỏi `jv.create` — route PUT PK1 chuyển dùng `jv.update` riêng.

## 3. Migration 028 (đã chạy trên `MinERP_DEV`)

`scripts/migrations/028_action_permission_{up,down}.sql`:

- Seed 8 permission mới (idempotent — `IF NOT EXISTS`).
- Gán **ngay trong migration** (không để trống chờ gán thủ công) vì đây là siết lại hành vi đang
  chạy — nếu không gán ngay, Kế toán trưởng/Kế toán viên sẽ bị khóa quyền update/delete/approve/
  cancel cash/bank ngay khi code mới deploy:
  - Kế toán trưởng, Quản trị hệ thống: đủ 8 quyền mới.
  - Kế toán viên: chỉ `cash.update/cash.delete/bank.update/bank.delete` — không `approve`/`cancel`.
  - Thủ quỹ: không đổi.
- Down script: xóa đúng `role_permissions` rồi `permissions` của 8 mã mới, không đụng
  `jv.*`/`cash.view`/`cash.create`/`bank.view`/`bank.create`/`bank.edit`/`bank.manage` đã có từ
  trước.
- Xác nhận sau khi chạy: 14 permission `cash.*`/`bank.*` (6 cũ + 8 mới); `role_permissions` đúng
  như bảng gán ở mục 2.

## 4. Code đã sửa

### `src/middlewares/authMiddleware.js`

`requireVoucherPermission()`:

- PK1: thêm action `update` → `jv.update` (tách khỏi `write`/`jv.create`).
- PC1/PT1: mirror đầy đủ jv — `view`→`cash.view`, `write`→`cash.create`, `update`→`cash.update`,
  `delete`→`cash.delete`, `approve`→`cash.approve`, `cancel`→`cash.cancel`.
- BC1/BN1: tương tự với `bank.*`.

### `server.js`

Route `PUT /api/v1/vouchers/:type/:id` đổi action từ `'write'` → `'update'` (áp dụng cho cả 3
nhóm — PK1 nay thật sự dùng `jv.update` có sẵn nhưng trước đây không được kiểm tra).

### Frontend (`public/app.js`) — không đổi

Xác nhận `renderVouchersTable()` chỉ ẩn/hiện nút theo **trạng thái** chứng từ, không theo quyền
(đúng comment sẵn có trong code: "backend vẫn chặn nếu cố tình gọi API thẳng, đây chỉ là UX,
không phải bảo mật"). Đây là mẫu nhất quán đã áp dụng cho PK1 từ trước — không cần thay đổi UI
cho ticket này; lỗi 403 hiển thị qua `alert()` sẵn có trong `runVoucherAction()`.

## 5. Test — `src/config/testActionPermission.js` (mới, 24/24 PASS)

Gọi thẳng API bằng 4 user thật có sẵn (`admin`/`kttruong`=Kế toán trưởng/`ktvien`=Kế toán viên/
`thuquy`=Thủ quỹ — không mock permission):

- **Nhóm cash (PT1):** treasurer bị chặn tạo/sửa (403); accountant tạo/sửa (`cash.create`/
  `cash.update`) thành công; accountant gửi duyệt rồi **tự duyệt bị chặn** (403, đúng thông báo
  yêu cầu `cash.approve` — hành vi MỚI, trước đây lọt qua); chief_accountant duyệt được; accountant
  **tự trả về nháp bị chặn** (403, yêu cầu `cash.cancel` — MỚI); chief_accountant trả về nháp được;
  accountant xóa được (`cash.delete`).
- **Nhóm bank (BC1):** lặp lại đầy đủ kịch bản trên với `bank.*`.
- **PK1 — xác nhận `jv.update` thật sự có tác dụng:** accountant (đã có sẵn `jv.update`) sửa PK1
  bình thường (không hồi quy) → thu hồi tạm `jv.update` khỏi role Kế toán viên qua SQL trực tiếp →
  đăng nhập lại (JWT stateless, cần token mới để phản ánh quyền đã đổi) → sửa PK1 bị chặn đúng
  403 yêu cầu `jv.update` → khôi phục lại đúng 1 dòng `role_permissions` → đăng nhập lại → sửa PK1
  thành công trở lại. Xác nhận không để lại lệch dữ liệu (đếm trước/sau khớp).

**24/24 PASS**, dọn dẹp toàn bộ chứng từ test (`AP-%`) qua SQL trực tiếp sau mỗi test.

## 6. `npm test` toàn bộ

**41 bộ** (đếm trực tiếp qua `package.json`, thêm `testActionPermission.js`) — chạy 1 lần liền
mạch. **PASS 100%, EXIT_CODE=0.** DB sạch: 0 chứng từ test còn sót (`ph11`/`ph41`/`ph51` LIKE
`'AP-%'`), `jv.update` được gán lại đúng 3 role như trước khi chạy test (Kế toán trưởng/Kế toán
viên/Quản trị hệ thống).

## 7. File đã thay đổi

**Migration:** `scripts/migrations/028_action_permission_{up,down}.sql`

**Code:** `src/middlewares/authMiddleware.js`, `server.js`

**Test:** `src/config/testActionPermission.js` (mới), `package.json` (41 bộ)

**Tài liệu:** tài liệu này (mới), `docs/database/MIGRATION-REGISTRY.md`

## 8. Kết luận

Cash/bank nay có đủ phân quyền chi tiết theo hành động, mirror đúng mô hình jv — Kế toán viên
không còn tự duyệt/tự hủy được phiếu của chính mình, đúng nguyên tắc phân tách nhiệm vụ. Phát
hiện thêm và sửa 1 quyền "chết" (`jv.update`) tồn tại từ trước nhưng chưa từng có tác dụng. Không
đổi UI (đúng mẫu nhất quán sẵn có — permission enforce ở backend, UI chỉ lọc theo trạng thái).
Test bao phủ đủ ma trận role × action × loại chứng từ, kể cả kịch bản thu hồi/khôi phục quyền
thật qua SQL. `npm test` 41 bộ PASS 100%, không hồi quy.

**Tiếp theo theo đúng thứ tự đã chốt:** `IFS-G1-AUDIT-LOG-T01` (audit log tập trung).
