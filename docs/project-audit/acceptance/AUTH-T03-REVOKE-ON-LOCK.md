# Biên bản nghiệm thu — AUTH-T03: Revocation tức thời khi khóa tài khoản

**Ngày:** 2026-07-10
**Bối cảnh:** Đã có decision memo từ 2026-07-07
(`docs/decisions/2026-07-07_auth-t02-t03-decision-memo.md`), khuyến nghị Phương án 1. Người phụ
trách xác nhận chọn Phương án 1.

## 1. Hiện trạng trước khi sửa

`authenticateToken` (`src/middlewares/authMiddleware.js`) chỉ `jwt.verify()` chữ ký/hạn token,
không tra `users.status` — token phát hành trước khi tài khoản bị khóa vẫn hợp lệ tới khi hết hạn
(8h). `AUTH-T01` đã thêm kiểm tra status vào `refreshMe()` (gọi ở mọi lần khởi động app) nhưng chỉ
thu hẹp cửa sổ rủi ro, không chặn được request khác trong cùng phiên trước lần refresh tiếp theo.

## 2. Phương án đã chọn

**Phương án 1** — tra `users.status` ở `authenticateToken` cho MỌI request có xác thực, tái dùng
đúng logic đã có ở `refreshMe()` (`authController.js`). Không chọn Phương án 2 (bảng blacklist)
vì dự án chưa có hạ tầng cron/scheduled job cho việc cleanup token hết hạn.

## 3. Đã sửa

- `src/middlewares/authMiddleware.js` — `authenticateToken()` sau khi `jwt.verify()` thành công,
  query thêm `SELECT status FROM users WHERE id = @userId`; nếu không tồn tại hoặc
  `status !== '1'` → `403 USER_INACTIVE`. Áp dụng cho MỌI route dùng middleware này (toàn bộ API
  có xác thực).
- `src/controllers/authController.js` — sửa comment ở `refreshMe()` (trước đây trỏ nhầm sang
  "ticket AUTH-T02", đúng ra phải là AUTH-T03), cập nhật để phản ánh đúng: `authenticateToken`
  giờ đã tự tra status, `refreshMe()` giữ lại kiểm tra để tường minh/nhất quán, không phụ thuộc
  ngầm vào middleware upstream.

## 4. Đánh đổi hiệu năng (đã chấp nhận theo decision memo)

Thêm 1 query DB (`SELECT status FROM users WHERE id=@id`, theo khóa chính, có index sẵn) cho MỌI
request có xác thực. Ở quy mô hiện tại (dev/pilot) chi phí không đáng kể — nếu cần tối ưu sau này
có thể thêm cache ngắn hạn theo `user.id` mà không đổi kiến trúc.

## 5. Test

`testAuthT03RevokeOnLock.js` (mới, 9/9 PASS) — gọi thẳng API, không mock:
1. Đăng nhập, xác nhận token hoạt động bình thường.
2. Khóa tài khoản trực tiếp qua DB (mô phỏng admin khóa user) — **không đăng nhập lại**.
3. Cùng token cũ: request kế tiếp bị chặn ngay (403, `USER_INACTIVE`) — xác nhận ở 2 route khác
   nhau (`/vouchers/PT1`, `/auth/me`) để chứng minh áp dụng cho MỌI route qua middleware.
4. Mở lại tài khoản — cùng token cũ hoạt động lại NGAY, không cần đăng nhập lại (đúng bản chất
   JWT stateless — chỉ chặn theo status hiện tại, không phải blacklist theo token).
5. Hành vi không đổi: token sai vẫn 403 `INVALID_TOKEN`, không token vẫn 401.
6. Admin không bị ảnh hưởng, vẫn hoạt động bình thường.

`npm test` 46 bộ — PASS 100%, `EXIT_CODE=0`. Xác nhận không hồi quy ở BẤT KỲ route nào (middleware
này áp dụng cho toàn bộ API có xác thực).

## 6. File đã thay đổi

- `src/middlewares/authMiddleware.js`
- `src/controllers/authController.js` (chỉ sửa comment)
- `src/config/testAuthT03RevokeOnLock.js` (mới)
- `package.json`

## 7. Kết luận

AUTH-T03 DONE. Không đổi schema/dữ liệu. AUTH-T02 vẫn chờ quyết định riêng (không thuộc phạm vi
ticket này).
