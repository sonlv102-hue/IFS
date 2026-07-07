# Quyết định: Scope theo đơn vị/chi nhánh (`ma_dvcs`) trong mô hình phân quyền — AUTH-T02

> **Ngày đề xuất:** 2026-07-07
> **Người đề xuất:** Rà soát AUTH-T02 (`docs/project-audit/ACTIVE-BACKLOG.md`)
> **Trạng thái:** 🟡 **CHỜ DUYỆT — CHƯA CODE.** Ticket tự ghi rõ: "Migration có khả năng cần (tuỳ
> phương án) — phải trình phương án + migration + rollback trước khi làm". Tài liệu này chỉ trình
> bày hiện trạng + phương án để người phụ trách dự án chọn hướng, không triển khai.

---

## Hiện trạng (đã xác minh trực tiếp trong source, không suy đoán)

Mô hình phân quyền hiện tại **hoàn toàn toàn cục**, không có khái niệm "chi nhánh của user":

- **JWT payload** (`src/controllers/authController.js:99-105`, refresh tại `:200-206`):
  `{ userId, username, role, roleName, permissions[] }` — không có trường chi nhánh/đơn vị nào.
- **`authenticateToken`/`requirePermission`/`requireVoucherPermission`**
  (`src/middlewares/authMiddleware.js`): chỉ kiểm tra `req.user.permissions.includes(code)` (hoặc
  admin bypass). Không có bất kỳ so khớp `ma_dvcs` nào ở tầng middleware.
- **`ma_dvcs` xuất hiện trong 22+ file** (`voucherService.js`, `fixedAssetService.js`,
  `toolService.js`, `payrollService.js`...) nhưng **luôn lấy từ body request** (ví dụ
  `voucherService.js:32`: `header.ma_dvcs`, mặc định `'CTY'` nếu không truyền) — **không bao giờ được
  đối chiếu với `req.user`**. Nói cách khác: `ma_dvcs` hiện là dữ liệu nghiệp vụ (đơn vị phát sinh
  chứng từ), không phải biên giới phân quyền.
- **Không có bảng ánh xạ user↔chi nhánh nào** — bảng `users` (`src/config/setupDb.js:7-15`) chỉ có
  `id, username, email, password_hash, status, created_at, updated_at`. Không có migration nào tạo
  bảng như `user_branches`.
- **`GET /api/v1/branches`** (`branchController.js`) chỉ là danh mục tham chiếu (đọc `dmdvcs`), không
  liên quan đến quyền hạn của người dùng đang đăng nhập.
- **Hệ quả cụ thể:** một user có quyền `cash.view` xem được **toàn bộ** phiếu thu/chi của **mọi**
  `ma_dvcs`, kể cả khi doanh nghiệp có nhiều chi nhánh và user đó chỉ nên thấy chi nhánh mình phụ
  trách. Tương tự cho TSCĐ/CCDC/lương/báo cáo — không có bất kỳ API nào tự lọc theo chi nhánh của
  người gọi.
- **Định hướng đã ghi trong `docs/architecture/lo_trinh_erp_detmay.md`**: kế hoạch đa chi nhánh
  (`ma_dvcs`: `CTY`, `CN01`-`CN03`) là hướng đi đã xác định cho tương lai, nhưng **hiện tại
  `MinERP_DEV` mới thực sự có 1 chi nhánh đang hoạt động (`CTY`)** — chưa có áp lực vận hành thật để
  ép buộc chọn phương án ngay.

## Vì sao chưa tự code

Đây là thay đổi **cross-cutting** ảnh hưởng: cấu trúc JWT (mọi client phải re-login sau khi đổi),
toàn bộ API đọc dữ liệu theo chứng từ/tài sản/lương (hàng chục endpoint cần thêm điều kiện lọc), và
có thể cả schema (bảng ánh xạ user↔chi nhánh hoặc cột mới trên bảng phân quyền). Độ phức tạp lớn (L),
rủi ro cao nếu làm sai (khóa nhầm quyền truy cập của người dùng thật), và **thời điểm triển khai phụ
thuộc vào khi nào doanh nghiệp thực sự mở chi nhánh thứ 2** — một quyết định kinh doanh nằm ngoài
phạm vi kỹ thuật.

## Phương án đề xuất

### Phương án A — Bảng ánh xạ user↔chi nhánh (n-n), enforce đầy đủ ngay

- Migration mới: bảng `user_branches (username VARCHAR(64), ma_dvcs VARCHAR(16), PRIMARY KEY(username, ma_dvcs))` — theo đúng quy ước cột tham chiếu người dùng dùng `VARCHAR(64)` (CLAUDE.md §7, vì `users.id` là GUID).
- JWT payload thêm `branches: string[]` (danh sách `ma_dvcs` được phép), nạp tại login/refresh.
- Sửa **mọi** middleware/query đọc theo chứng từ/tài sản/lương để thêm điều kiện `ma_dvcs IN (@branches)` — admin vẫn bypass toàn bộ theo quy tắc hiện có (CLAUDE.md §7).
- **Ưu điểm:** đóng triệt để lỗ hổng, đúng tinh thần "fail-closed" đã áp dụng ở AUTH-T01.
- **Nhược điểm:** khối lượng sửa lớn (ước lượng: toàn bộ report/list API — hàng chục file), rủi ro cao, cần bộ test hồi quy đầy đủ theo từng phân hệ, và **hiện chưa có nhu cầu vận hành thật** (chỉ 1 chi nhánh) để xác nhận đúng thiết kế trước khi nhân rộng.

### Phương án B — Chỉ thêm chi nhánh mặc định cho user, chưa enforce đọc (tạm thời, rủi ro thấp)

- Thêm cột `default_branch` vào `users` (migration nhỏ, có rollback), JWT mang theo để **tự động điền** `ma_dvcs` khi tạo chứng từ mới (giảm sai sót nhập liệu), nhưng **không lọc dữ liệu khi đọc/báo cáo**.
- **Ưu điểm:** rủi ro thấp, migration nhỏ, không phá vỡ API đọc hiện có.
- **Nhược điểm:** **không đóng được lỗ hổng AUTH-T02 nêu ra** (user vẫn xem được dữ liệu chi nhánh khác) — chỉ là bước đệm UX, không phải fix bảo mật/phân quyền thật.

### Phương án C — Hoãn có chủ đích, chỉ chuẩn bị migration script khi có chi nhánh thứ 2

- Giữ nguyên hiện trạng, ghi rõ giới hạn này trong tài liệu bảo mật (`SECURITY-PERMISSION-MATRIX.md` đã ghi từ AUTH-T01).
- Khi doanh nghiệp thực sự mở chi nhánh thứ 2 (theo `lo_trinh_erp_detmay.md`), quay lại chọn giữa Phương án A/B với dữ liệu thật để kiểm chứng, tránh thiết kế sai phải làm lại (đúng nguyên tắc CLAUDE.md §1: "Không suy đoán nghiệp vụ").

## Khuyến nghị

**Phương án C** cho thời điểm hiện tại, kèm mốc rõ ràng để quay lại: khi `dmdvcs`/`ma_dvcs` thực tế
có ≥ 2 chi nhánh đang hoạt động song song trong `MinERP_DEV` (hoặc production), thực hiện lại đánh
giá và chọn giữa A/B — ưu tiên **Phương án A** vì đây là lỗ hổng phân quyền thật (dữ liệu tài chính
xuyên chi nhánh), không nên chỉ dừng ở Phương án B.

## Ảnh hưởng nếu chọn Phương án A (khi triển khai)

- **Dữ liệu:** cần migration bảng `user_branches` + seed ánh xạ ban đầu cho user hiện có (mặc định gán `CTY` cho toàn bộ, đúng thực trạng hiện tại — không gây gián đoạn).
- **Source code:** JWT payload, `authController.js` (login + refreshMe), toàn bộ middleware liên quan, và các service/controller đọc theo chứng từ/tài sản/lương (danh sách chính xác sẽ liệt kê khi có phê duyệt triển khai).
- **Frontend:** không đổi giao diện, chỉ ảnh hưởng dữ liệu trả về (lọc ngầm).

## Phương án rollback (nếu triển khai A rồi cần hủy)

- Xóa bảng `user_branches` (migration down), bỏ trường `branches` khỏi JWT payload, gỡ điều kiện lọc `ma_dvcs IN (...)` khỏi các query đã sửa — khôi phục đúng hành vi hiện tại (toàn cục).

## Script kiểm tra trước/sau (nếu triển khai A)

```sql
-- Trước: xác nhận số user hiện có và số ma_dvcs đang hoạt động
SELECT COUNT(*) FROM users;
SELECT DISTINCT RTRIM(ma_dvcs) FROM ct00;  -- hoặc bảng dmdvcs nếu là danh mục chuẩn

-- Sau: xác nhận mọi user có ít nhất 1 dòng trong user_branches
SELECT u.username FROM users u
LEFT JOIN user_branches ub ON ub.username = u.username
WHERE ub.username IS NULL;  -- kỳ vọng: 0 dòng
```

## Việc cần làm khi được duyệt

Không thực hiện cho tới khi người phụ trách dự án chọn phương án và xác nhận thời điểm (gắn với việc
mở chi nhánh thứ 2 thật). Khi có phê duyệt: lập lại kế hoạch chi tiết theo đúng quy trình 8 bước
CLAUDE.md §5 (đọc source liên quan tại thời điểm đó → xác định bảng đọc/ghi → trình hiện trạng →
phương án → chờ duyệt → code trên DEV → test → báo cáo).
