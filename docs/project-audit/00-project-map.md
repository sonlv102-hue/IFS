# 00 — Bản đồ Kiến trúc Tổng quan MiniERP

Ngày lập: 2026-07-05
Tài liệu cung cấp cái nhìn tổng quan về kiến trúc công nghệ, cấu trúc thư mục, luồng giao tiếp và các cấu hình cốt lõi của hệ thống MiniERP.

---

## 1. Công nghệ Frontend

- **Ngôn ngữ:** HTML5 (SPA shell), Vanilla Javascript (ES6+).
- **Styling:** CSS3 Vanilla (Thiết kế Dark Theme chuẩn hóa toàn hệ thống qua css variables).
- **Icons:** Font Awesome v6.
- **Thư viện bên thứ ba:** Không sử dụng framework frontend (React/Angular/Vue). Sử dụng vanilla JS để trực tiếp thay đổi DOM nhằm tối ưu hiệu năng.

## 2. Công nghệ Backend

- **Nền tảng:** Node.js (sử dụng ECMAScript Modules - ESM).
- **Framework:** Express framework.
- **Database:** Microsoft SQL Server.
- **Database Driver:** `mssql` package (sử dụng connection pool).
- **Xác thực:** JWT (JSON Web Tokens via `jsonwebtoken` & `bcryptjs`).
- **Xuất bản:** `exceljs` phục vụ xuất Excel báo cáo tài chính trực tiếp trên server.

## 3. Cấu trúc Thư mục Chính

```
MiniERP/
├── server.js                          # Điểm khởi chạy backend & định nghĩa các Route chính
├── public/                            # Thư mục chứa tài nguyên Frontend
│   ├── index.html                     # Giao diện đơn trang (SPA)
│   ├── app.js                         # Logic client, menu, render DOM, xử lý sự kiện
│   └── style.css                      # Hệ thống style dark theme & CSS layout
├── src/                               # Source code Backend
│   ├── config/                        # Cấu hình database kết nối & script seed
│   ├── middlewares/                   # Bộ lọc JWT & phân quyền RBAC
│   ├── controllers/                   # Xử lý Request/Response API
│   ├── services/                      # Nghiệp vụ logic & Posting Engine
│   └── utils/                         # Tiện ích bổ trợ (Logger, Audit logs)
├── scripts/migrations/                # Lịch sử cập nhật Database (.sql & .js)
├── docs/                              # Tài liệu phân tích, thiết kế & kiểm thử dự án
├── survey_reports/                    # Báo cáo khảo sát cấu trúc database gốc
├── Database/                          # File dữ liệu SQL Server vật lý (.mdf/.ldf)
└── TT99/                              # Bộ file mẫu văn bản Word/Docx của TT99
```

## 4. Cách Frontend gọi Backend

- Giao tiếp thông qua hàm wrapper `apiCall(url, options)` được khai báo tại [public/app.js](file:///f:/MiniERP/public/app.js#L1334-L1355).
- Tự động ghim token JWT vào tiêu đề HTTP: `Authorization: Bearer <token>`.
- Nếu có lỗi xác thực (`401 Unauthorized` hoặc mã lỗi `INVALID_TOKEN`), hàm này sẽ tự động gọi `forceRelogin()` để chuyển người dùng về màn hình đăng nhập.

## 5. Vị trí khai báo Menu

- Menu sidebar 16 phân hệ được định cấu hình bằng biến mảng hằng số `MENU_CONFIG` trong file [public/app.js](file:///f:/MiniERP/public/app.js#L168).
- Cấu trúc menu định nghĩa rõ: `id`, `label`, `icon`, `permission` bắt buộc và `tabTarget` hoặc `voucherType` đối ứng để điều hướng động.

## 6. Vị trí khai báo Route

- Khai báo tập trung hoàn toàn tại file root [server.js](file:///f:/MiniERP/server.js) bằng cách kết nối route endpoint với middleware `authenticateToken`, guard `requirePermission` và handler tương ứng từ controller.

## 7. Vị trí Migration và Model

- **Migration:** Đặt trong thư mục [scripts/migrations/](file:///f:/MiniERP/scripts/migrations) (dưới dạng các script SQL `.sql` đi kèm file rollback, hoặc script JS `.js` thực thi trực tiếp qua Driver).
- **Model:** Hệ thống **không sử dụng ORM** (như Sequelize hay Prisma). Toàn bộ thao tác đọc/ghi trực tiếp gọi SQL thông qua `ConnectionPool` từ file [src/config/db.js](file:///f:/MiniERP/src/config/db.js). Logic query nằm trực tiếp ở các file Service (`src/services/*`) và Controller (`src/controllers/*`).

## 8. Vị trí Test

- Toàn bộ các kịch bản kiểm thử nằm trong thư mục [src/config/](file:///f:/MiniERP/src/config).
- Gồm có 4 file test tích hợp và ổn định chạy tuần tự:
  1. [testLogin.js](file:///f:/MiniERP/src/config/testLogin.js) — Kiểm tra đăng nhập và lấy metrics.
  2. [testVouchers.js](file:///f:/MiniERP/src/config/testVouchers.js) — Kiểm tra vòng đời chứng từ PK1.
  3. [testReports.js](file:///f:/MiniERP/src/config/testReports.js) — Kiểm tra hoạt động các API báo cáo tài chính.
  4. [testStability.js](file:///f:/MiniERP/src/config/testStability.js) — Kiểm tra transaction rollback, kiểm tra mất cân đối kế toán, thuật toán map đối ứng Two-pointer và kiểm tra tải 30 truy vấn song song.

## 9. Các Phân hệ Hiện có

Dựa trên Menu cấu hình và hiện trạng code:

1. **Tổng quan kế toán:** Dashboard, Luồng kế toán, Đối chiếu & Khóa sổ.
2. **Quỹ tiền mặt:** Phiếu thu (PT1), Phiếu chi (PC1), Sổ quỹ tiền mặt.
3. **Ngân hàng:** Báo Có (BC1), Báo Nợ (BN1), Danh mục tài khoản ngân hàng riêng, Ủy nhiệm chi (UN1).
4. **Công nợ phải thu (AR) & Phải trả (AP):** Danh mục Khách hàng/Nhà cung cấp.
5. **Tài sản cố định (TSCĐ) & Công cụ dụng cụ (CCDC):** Danh mục, khấu hao đường thẳng/ngày, đối chiếu TK 214/242.
6. **Tiền lương & BHXH:** Danh mục nhân viên, chấm công, tính lương, cấu hình BHXH.
7. **Kế toán tổng hợp:** Kỳ kế toán, Bút toán kết chuyển cuối kỳ.
8. **Báo cáo tài chính:** Cân đối phát sinh, Nhật ký chung, Sổ chi tiết, B01/B02/B03 theo TT200/TT99 & Giữa niên độ, engine kết xuất Excel.
9. **Thiết lập:** Loại tiền & Tỷ giá, Thiết lập thông tin doanh nghiệp.
10. **Quản trị:** Phân quyền người dùng, Vai trò & Permission.

## 10. Các Lệnh Điều khiển Dự án

- **Khởi chạy dự án:** `npm start` (thực thi `node server.js`). Ngoài ra có thể chạy file script [run.bat](file:///f:/MiniERP/run.bat) trên Windows.
- **Chạy kiểm thử:** `npm test` (thực thi chuỗi 4 file test tích hợp trong `src/config/`).
- **Build dự án:** Dự án chạy trực tiếp dưới dạng Node.js + Frontend tĩnh không qua biên dịch, không có lệnh build.
