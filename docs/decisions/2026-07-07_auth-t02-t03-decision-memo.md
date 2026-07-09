# Decision Memo — AUTH-T02 (scope theo chi nhánh) và AUTH-T03 (JWT revocation)

**Ngày:** 2026-07-07
**Trạng thái:** Chờ quyết định của người phụ trách dự án — **không tự chọn phương án**.

---

## AUTH-T02 — Thiếu scope theo `ma_dvcs`/chi nhánh trong mô hình phân quyền

*(Nhắc lại từ `docs/decisions/2026-07-07_auth-t02-branch-scope-decision.md` — bổ sung đầy đủ theo
khung so sánh yêu cầu, không đổi kết luận)*

### Phương án A — Bảng `user_branches` + enforce lọc đầy đủ mọi API đọc

| Tiêu chí | Đánh giá |
| --- | --- |
| Nội dung | Tạo bảng ánh xạ user↔chi nhánh; mọi API đọc dữ liệu theo chứng từ (voucher/tài sản/lương/báo cáo) thêm điều kiện `ma_dvcs IN (chi nhánh được giao)` |
| Tác động người dùng | User chỉ thấy dữ liệu chi nhánh mình — đúng kỳ vọng bảo mật, nhưng cần gán chi nhánh cho từng user trước khi bật (rủi ro khóa nhầm nếu gán thiếu) |
| Tác động bảo mật | Đóng triệt để lỗ hổng hiện tại (user có `cash.view` xem được toàn bộ mọi chi nhánh) |
| Tác động code hiện tại | Lớn — phải sửa **mọi** API đọc theo chứng từ (voucher, tài sản, lương, BHXH, ngân hàng, báo cáo) để thêm điều kiện lọc; rủi ro bỏ sót 1 API là vẫn còn lỗ hổng |
| Migration | Có — bảng `user_branches`, có thể cần cột mặc định trên `users` |
| Rollback | Được — xóa bảng + gỡ điều kiện lọc (nhưng phải gỡ đúng ở mọi nơi đã thêm, rủi ro sót) |
| Độ phức tạp | L (lớn) |

### Phương án B — Chỉ thêm `default_branch` cho UX, không enforce đọc

| Tiêu chí | Đánh giá |
| --- | --- |
| Nội dung | Thêm cột chi nhánh mặc định cho user (tiện nhập liệu — tự điền `ma_dvcs` khi tạo chứng từ mới), **không lọc** dữ liệu khi đọc |
| Tác động người dùng | Tiện nhập liệu hơn, nhưng vẫn xem được toàn bộ chi nhánh khác khi đọc |
| Tác động bảo mật | **Không đóng được lỗ hổng thật** — chỉ cải thiện UX, không phải fix bảo mật |
| Tác động code | Nhỏ — chỉ sửa form tạo mới để tự điền mặc định |
| Migration | Có nhưng nhỏ (1 cột) |
| Rollback | Rất dễ |
| Độ phức tạp | S |

### Phương án C — Hoãn có chủ đích tới khi có chi nhánh thứ 2 hoạt động thật

| Tiêu chí | Đánh giá |
| --- | --- |
| Nội dung | Không code gì — `MinERP_DEV` hiện chỉ có 1 chi nhánh hoạt động thật (`CTY`), lỗ hổng chưa có dữ liệu thật để khai thác hoặc kiểm chứng thiết kế |
| Tác động người dùng | Không đổi |
| Tác động bảo mật | Rủi ro lý thuyết còn treo, nhưng **không có dữ liệu thật để khai thác** (chỉ 1 chi nhánh) |
| Tác động code | Không |
| Migration | Không |
| Rollback | N/A |
| Độ phức tạp | Không |

### Khuyến nghị

**Phương án C**, giữ nguyên khuyến nghị cũ. Lý do: (1) không có chi nhánh thứ 2 thật để kiểm chứng thiết
kế Phương án A đúng hay sai (CLAUDE.md §1 — mọi kết luận phải dựa trên dữ liệu thật); (2) làm Phương án A
bây giờ có rủi ro thiết kế sai (không biết chi nhánh thứ 2 sẽ hoạt động thế nào) và phải làm lại; (3)
Phương án B không đáng làm vì không giải quyết vấn đề gốc. **Khi có chi nhánh thứ 2 hoạt động thật, quay
lại chọn Phương án A ngay** (không trì hoãn thêm).

---

## AUTH-T03 — JWT không có revocation tức thời khi khóa tài khoản

### Phương án 1 — Tra `users.status` mỗi request (trong `authenticateToken`)

| Tiêu chí | Đánh giá |
| --- | --- |
| Mức độ an toàn | Cao nhất — khóa tài khoản có hiệu lực ngay lập tức cho MỌI request tiếp theo, không có cửa sổ trễ |
| Hiệu năng | Thêm 1 query DB (`SELECT status FROM users WHERE id=@id`) cho **mọi** request có xác thực — với tải hiện tại (single-tenant dev, chưa production) không đáng kể; cần đánh giá lại khi có tải thật |
| Khả năng revoke ngay lập tức | Có — ngay request kế tiếp sau khi khóa |
| Độ phức tạp | S — thêm 1 query vào middleware đã có sẵn kết nối pool |
| Tải database | Tăng tuyến tính theo số request — nhưng đây là query đơn giản theo PK (`users.id`), có index sẵn (khóa chính) → chi phí thấp |
| Caching | Có thể thêm cache ngắn hạn (5-10 giây) theo `user.id` để giảm tải nếu cần, đánh đổi lấy độ trễ revoke nhỏ (tối đa bằng TTL cache) |

### Phương án 2 — Bảng blacklist/revocation token

| Tiêu chí | Đánh giá |
| --- | --- |
| Mức độ an toàn | Cao, nhưng cần đúng logic cleanup — nếu quên cleanup, bảng phình to; nếu cleanup sai, có thể vô tình cho phép token đã bị revoke hoạt động lại |
| Hiệu năng | Vẫn cần tra bảng blacklist mỗi request (không tránh được việc tra DB/cache) — **không hơn Phương án 1 về hiệu năng**, lại thêm độ phức tạp vận hành (bảng riêng, job dọn dẹp) |
| Thời gian lưu blacklist | Phải lưu tối thiểu bằng thời hạn token (8h theo cấu hình hiện tại) — sau đó có thể xóa an toàn (token hết hạn tự động vô hiệu) |
| Cách cleanup | Cần 1 scheduled job (cron) xóa bản ghi có `expires_at < GETDATE()` — dự án hiện **chưa có cơ chế cron/scheduled job nào** (xác nhận qua khảo sát `server.js`) → phải xây thêm hạ tầng mới |
| Token rotation | Không bắt buộc nhưng nên có (refresh token ngắn hạn + access token) — dự án hiện dùng 1 token 8h duy nhất, đổi sang rotation là thay đổi kiến trúc lớn hơn phạm vi AUTH-T03 |
| Logout 1 thiết bị / tất cả thiết bị | Cần lưu theo `jti` (JWT ID) riêng từng token để logout 1 thiết bị; muốn logout tất cả cần lưu `user_id` + thời điểm "revoke_all_before" — thêm độ phức tạp thiết kế |
| Rủi ro khi DB/cache lỗi | Nếu bảng blacklist không tra được (DB lỗi), phải quyết định **fail-open** (cho qua, mất an toàn) hay **fail-closed** (chặn hết, mất khả dụng) — thêm 1 quyết định kiến trúc nữa |

### Khuyến nghị (theo kiến trúc thực tế của dự án, không chỉ lý thuyết)

**Phương án 1**, vì:

1. Dự án **chưa có hạ tầng cron/scheduled job** — Phương án 2 đòi hỏi xây thêm hạ tầng đó chỉ để phục vụ
   1 tính năng, trong khi Phương án 1 tái dùng đúng connection pool đã có (`src/config/db.js`), không
   thêm phụ thuộc mới.
2. Quy mô hiện tại (dev/pilot, số user ít) khiến chi phí "1 query thêm mỗi request" không đáng kể — đây
   chính xác là trường hợp "YAGNI" nếu chọn Phương án 2 (xây cơ chế phức tạp cho vấn đề chưa tới quy mô
   cần nó).
3. `AUTH-T01` đã làm sẵn phần lõi (`refreshMe()` đã tra `users.status`) — Phương án 1 chỉ là mở rộng
   đúng logic đó sang `authenticateToken` (middleware xác thực chính, dùng cho mọi route), nhất quán về
   kiến trúc thay vì thêm một cơ chế song song (blacklist) cho cùng một mục đích.
4. Nếu sau này tải tăng và cần tối ưu, có thể thêm cache ngắn hạn (in-memory, TTL 5-10s) theo `user.id`
   mà không đổi kiến trúc — đường nâng cấp êm, không phải làm lại từ đầu.

**Không khuyến nghị Phương án 2** trừ khi dự án đã có sẵn Redis/cache layer và cơ chế cron vận hành ổn
định — hiện tại chưa có cả hai.
