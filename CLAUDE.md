# MiniERP – Project Instructions

## 1. Project identity

MiniERP là một dự án mới, độc lập hoàn toàn với các hệ thống trước đây.
Không được sử dụng kiến trúc, nghiệp vụ, lỗi, tên bảng, module hoặc giả định từ bất kỳ dự án cũ nào.
Mọi kết luận phải dựa trên:

- Database MinERP thực tế.
- Source code hiện tại của repository.
- Dữ liệu mẫu.
- Yêu cầu đã được người phụ trách dự án xác nhận.

## 2. Current project phase

Dự án chia làm hai giai đoạn lớn.

### Giai đoạn 1 – Khảo sát database ✅ HOÀN THÀNH

- Kiểm kê bảng (754 bảng), index, view, stored procedure (1,500 SP), trigger.
- Lập ERD, Data Dictionary, sơ đồ luồng dữ liệu.
- Xác định quan hệ dữ liệu và bảng đọc/bảng ghi.
- Báo cáo khảo sát lưu tại `survey_reports/` (7 tài liệu).
- Đã duyệt và chuyển sang Giai đoạn 2.

### Giai đoạn 2 – Thiết kế & xây dựng hệ thống mới 🔄 ĐANG TRIỂN KHAI

**Đã hoàn thành:**

- Auth + JWT + RBAC (roles, permissions, user_roles).
- **Admin role luôn full quyền** — bypass permission check ở cả middleware, auth controller và frontend menu.
- API `/api/v1/auth/me` — refresh permissions từ DB mỗi lần app khởi động (không cần logout/login lại khi thay đổi quyền).
- SPA Frontend (sidebar động theo quyền, dark theme chuẩn hóa toàn hệ thống).
- Module chứng từ: PK1, PT1/PC1, BC1/BN1 — tạo/sửa/xóa/ghi sổ/hủy ghi sổ.
- Module báo cáo: bảng cân đối phát sinh, sổ chi tiết, nhật ký chung.
- Engine báo cáo tài chính TT200 (B01/B02).
- Engine báo cáo tài chính đa khung TT99/2025 (B01/B02/B03 trực tiếp).
- Quản trị người dùng: tạo, khóa/mở, gán vai trò, đặt lại mật khẩu.
- Dashboard kế toán.
- **Accounting Posting Engine tập trung** (IFRS.docx ch.6) — `src/services/postingEngine.js`, bảng `posting_rules`/`acc_events`; mã chứng từ mới trong `ct00`: KH1/PB1/TL1/LG1/BH1 (migration 004).
- Tài sản cố định (ch.19 IFRS) + Công cụ dụng cụ (ch.18) — migration 004.
- Chấm công – Tiền lương (ch.20) — migration 005.
- BHXH & Công đoàn (ch.21) — migration 006, mức đóng là dữ liệu cấu hình có phiên bản hiệu lực.
- **Loại tiền & Tỷ giá** — currencies, exchange_rates, đánh giá lại ngoại tệ.

**Đang chờ / Tiếp theo:**

- Báo cáo giữa niên độ (B01a/b, B02a/b, B03a/b).
- BCLCTT gián tiếp, 33 mẫu chứng từ TT99, khóa sổ kỳ thật.
- Thuế TNCN (khoản khấu trừ cấu hình + bảng thuế suất riêng).
- Blueprint ERP dệt-may: master data, chuỗi cung ứng NPL, sản xuất, giá thành.

**Môi trường phát triển:** `MinERP_DEV`
**Môi trường sản xuất (DB gốc):** `MinERP` (chỉ đọc, không sửa schema)

> ⚠ Trên SQL Server còn tồn tại cặp database tên gần giống `MiniERP`/`MiniERP_DEV` — đó là bản cũ, KHÔNG sử dụng. Ứng dụng và mọi migration chỉ làm việc với `MinERP_DEV`.

## 3. Database rules

Database gốc:

- Host được cấu hình qua biến môi trường.
- Database name: MinERP.
- Không lưu username hoặc password trong source code và tài liệu.
- Không chạy lệnh ghi khi đang thực hiện audit.
- Không tự ý ALTER, DROP, TRUNCATE hoặc chạy migration.
- Không sửa database gốc khi chưa được phê duyệt.
- Mọi thử nghiệm phải thực hiện trên database sao chép (`MinERP_DEV`).

## 4. Development rules

- Không biến mỗi bảng thành một màn hình CRUD.
- Không suy đoán nghiệp vụ chỉ từ tên bảng.
- Không tạo module trước khi xác định được quan hệ dữ liệu.
- Không tự tạo bảng hoặc cột khi chưa có tài liệu đề xuất.
- Không hard-code thông tin kết nối.
- Không bỏ qua transaction khi ghi nhiều bảng.
- Không để frontend truy cập database trực tiếp.
- Không đặt toàn bộ business logic trong controller.
- Mọi thay đổi database phải có migration và rollback.
- Mọi kết luận audit phải kèm bằng chứng.
- Mọi bút toán của các phân hệ (TSCĐ, CCDC, lương, BHXH...) phải đi qua Posting Engine (`postEvent`), không ghi `ct00` trực tiếp.

## 5. Required workflow

Trước mỗi công việc:

1. Đọc cấu trúc và source liên quan.
2. Xác định bảng đọc và bảng ghi.
3. Trình bày hiện trạng.
4. Nêu phương án.
5. Chờ duyệt nếu thay đổi schema hoặc dữ liệu.
6. Thực hiện trên môi trường development.
7. Chạy kiểm thử.
8. Báo cáo file đã thay đổi và kết quả kiểm thử.

## 6. Prohibited actions

Không được tự động:

- Xóa dữ liệu.
- Sửa dữ liệu production.
- Đổi tên bảng hoặc cột.
- Xóa bảng hoặc cột.
- Chạy migration trên database gốc.
- Dùng cấu trúc dự án cũ làm mẫu mặc định.
- Ghi mật khẩu hoặc secret vào repository.
- Bỏ qua lỗi kiểm thử để hoàn thành task.

## 7. Permission system rules

- **Admin role:** luôn bypass mọi permission check (middleware + menu frontend). Không cần cập nhật `role_permissions` khi thêm permission mới.
- **Các role khác:** phải có entry trong `role_permissions` mới được truy cập.
- Khi thêm permission mới vào `MENU_CONFIG` (app.js), phải đồng thời seed vào bảng `permissions` (DB) để các role không phải admin có thể được gán.
- `GET /api/v1/auth/me` được gọi tự động khi app khởi động — refresh permissions mà không cần logout.
- Lưu ý schema: `users.id` là GUID — các cột tham chiếu người dùng trong bảng mới dùng `VARCHAR(64)` chứa username.

## 8. Documentation

Tài liệu database lưu tại:

- docs/database/

Tài liệu kiến trúc lưu tại:

- docs/architecture/

Các quyết định thiết kế lưu tại:

- docs/decisions/

Trạng thái tổng của dự án: docs/PROJECT_STATUS.md

Mỗi quyết định quan trọng phải ghi:

- Hiện trạng.
- Phương án lựa chọn.
- Lý do.
- Ảnh hưởng.
- Phương án rollback.
