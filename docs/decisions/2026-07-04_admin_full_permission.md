# Quyết định: Admin luôn full quyền (bypass permission check)

> **Ngày:** 2026-07-04  
> **Người quyết định:** Người phụ trách dự án  
> **Trạng thái:** Đã thực thi

---

## Hiện trạng

Hệ thống RBAC ban đầu kiểm tra quyền của admin thông qua bảng `role_permissions`, giống như các role khác.  
Khi thêm permission mới vào `MENU_CONFIG` mà chưa seed vào `role_permissions`, admin cũng bị ẩn menu — gây nhầm lẫn vì admin luôn nên thấy đầy đủ.

**Vấn đề cụ thể phát hiện:**  
5 permission codes tồn tại trong menu nhưng chưa được link vào admin trong `role_permissions`:

- `payroll.view`, `insurance.view`, `assets.view`, `assets.manage`, `admin.manage`
→ Admin bị ẩn toàn bộ menu Tiền lương, BHXH, Tài sản cố định, CCDC, Phân quyền.

## Phương án lựa chọn

**Admin bypass tất cả permission check** ở 3 lớp:

1. **Backend middleware** (`authMiddleware.js`): Nếu `req.user.role === 'admin'` → gọi `next()` ngay, không kiểm tra permission code.
2. **Auth controller** (`authController.js`): Khi login/refresh, admin lấy `SELECT ALL FROM permissions` thay vì chỉ các permission đã được map vào role.
3. **Frontend** (`app.js`): `hasPermission()` trả về `true` ngay nếu `user.role === 'admin'`.

## Lý do

- Admin là superuser — không có lý do nào để hạn chế quyền của admin.
- Khi thêm module/permission mới trong tương lai, admin tự động có quyền mà không cần cập nhật DB.
- Đơn giản hóa vận hành: không cần nhớ sync `role_permissions` cho admin mỗi khi thêm tính năng.

## Ảnh hưởng

- ✅ Admin thấy **toàn bộ 16 nhóm menu** bất kể `role_permissions`.
- ✅ Admin gọi **mọi API endpoint** mà không bị 403.
- ✅ Thêm permission mới → admin tự động có, các role khác vẫn cần gán thủ công.
- ⚠ Không thể hạn chế quyền của admin bằng cách xóa khỏi `role_permissions` (đây là thiết kế cố ý).

## Phương án rollback

Nếu cần phân cấp admin (superadmin vs admin):

1. Thêm cột `is_superadmin` vào bảng `users`.
2. Sửa `isAdmin()` trong middleware để kiểm tra flag này thay vì `role === 'admin'`.
3. Tạo role `admin_restricted` nếu cần admin có quyền hạn chế.

## Files đã thay đổi

| File | Thay đổi |
| ------ | --------- |
| `src/middlewares/authMiddleware.js` | Thêm `isAdmin()` helper, bypass `requirePermission` và `requireVoucherPermission` |
| `src/controllers/authController.js` | Admin lấy tất cả permissions từ DB (login + refreshMe) |
| `public/app.js` | `hasPermission()` trả về `true` nếu `user.role === 'admin'` |
