# Biên bản Nghiệm thu — PAY-ADJ-T01: Điều chỉnh công — điều tra lỗi validate

Ngày nghiệm thu: 2026-07-07
Kết quả: **✅ DONE** (không phải lỗi code — xác nhận luồng CRUD hoạt động đúng)

---

## 1. Thông tin Ticket

| Thuộc tính | Giá trị |
| --- | --- |
| Mã ticket | PAY-ADJ-T01 |
| Ưu tiên | P1 |
| Phạm vi | Điều tra lỗi validate khi tạo điều chỉnh công thật qua UI (`FEATURE_REGISTRY['payroll-adjustment']` = `partial`) |
| Migration | Không |
| API/UI | Đã có từ trước — không thêm mới |

---

## 2. Hiện trạng trước khi điều tra

`docs/project-audit/CHECKPOINT.md` (mục 13, NAV-T04) ghi nhận: test tạo điều chỉnh công thật qua UI
từng bị backend từ chối với thông báo `"Nhân viên ... không tồn tại hoặc đã nghỉ"`, nên
`payroll-adjustment` bị giữ ở `partial` thay vì `done` dù UI mở đúng, không crash.

## 3. Điều tra

- Đọc `PayrollService.createAdjustment()` (`src/services/payrollService.js:516-536`): validate
  `period` (regex `^\d{6}$`), `emp_code` không rỗng, `adj_type` không rỗng, và tra `hr_employees`
  yêu cầu `status = '1'` (đang làm việc) — nếu không khớp, ném lỗi đúng thông báo trên.
- Đọc `loadPayAdjView()` (`public/app.js`): trường "Mã nhân viên" trong form tạo/sửa là ô nhập
  **văn bản tự do** (`<input type="text" id="adj-f-emp">`), không phải dropdown lấy từ danh sách
  nhân viên thật — người dùng có thể gõ bất kỳ mã nào, kể cả mã không tồn tại/đã nghỉ.
- **Truy vấn trực tiếp `GET /api/v1/hr/employees` trên MinERP_DEV**: xác nhận **toàn bộ 9 nhân viên
  mẫu hiện có đều `status: "0"` (nghỉ việc)** — không phải chỉ 1 nhân viên test case "nghỉ" như tên
  gợi ý (`NV*C "nghi KL 20 ngay"`), mà TẤT CẢ (kể cả `NV*A "ADMIN, doan vien"` nghe như đang làm).
- **Kết luận: không phải lỗi code.** `createAdjustment()` đang thực thi đúng nghiệp vụ (không gắn
  điều chỉnh công cho người đã nghỉ việc) — thông báo lỗi trước đây là do dữ liệu mẫu trong
  MinERP_DEV ở trạng thái nghỉ việc toàn bộ tại thời điểm test, không phải do sai sót kỹ thuật.
- Phát hiện phụ (không phải bug, chỉ là thiếu nhất quán phòng thủ): `createAdjustment()` tra
  `emp_code = @c` không có `RTRIM()`, trong khi `listAdjustments()` có `RTRIM(e.emp_code) = RTRIM(@c)`.
  Cột `emp_code` là `VARCHAR(20)` (không padding) nên không gây lỗi thực tế, nhưng đã thêm `RTRIM()`
  cho nhất quán/phòng thủ (`src/services/payrollService.js:523`).

## 4. Xác nhận bằng test thật (không mock)

Viết `src/config/testPayrollAdjustment.js` (14 test case), chạy với server thật + `MinERP_DEV`:

1. **Case 1 — xác nhận validation đúng chủ đích:** tạo điều chỉnh công cho 1 nhân viên `status='0'`
   có sẵn → nhận đúng lỗi 400 `"không tồn tại hoặc đã nghỉ"` (không phải lỗi kỹ thuật).
2. **Case 2 — luồng CRUD đầy đủ với nhân viên đang làm:** tạo 1 nhân viên test mới (`status` mặc
   định `'1'` qua API import) → tạo điều chỉnh công thành công → liệt kê lọc theo nhân viên → sửa
   → xóa → xác nhận danh sách rỗng sau khi xóa. Tất cả đều PASS.
3. **Dọn dẹp (trong khối `finally`):** đưa nhân viên test về lại `status='0'` (nghỉ) qua
   `PUT /api/v1/hr/employees/:id/status` — dùng đúng API nghiệp vụ có sẵn, không sửa DB trực tiếp —
   để không lẫn vào các phiên tính lương thật sau này, nhất quán với quy ước dữ liệu mẫu hiện có.

```
node src/config/testPayrollAdjustment.js → 14/14 PASS
```

## 5. Kết luận & thay đổi trạng thái

`FEATURE_REGISTRY['payroll-adjustment']`: `partial` → **`done`** — luồng tạo/sửa/xóa điều chỉnh
công đã được xác nhận hoạt động đúng đầu-cuối với dữ liệu thật (không phải chỉ "mở được", đúng yêu
cầu nghiêm ngặt của NAV-T04 về việc không tự ý nâng trạng thái).

`payroll-slip` **không đổi** (`partial`) — nằm ngoài phạm vi ticket này, cần dữ liệu kỳ lương đã
tính thật để xác nhận, xem `PAY-SLIP-T01` trong `ACTIVE-BACKLOG.md`.

## 6. Files đã thay đổi

| File | Nội dung |
| --- | --- |
| `src/services/payrollService.js` | Thêm `RTRIM()` vào tra cứu `emp_code` trong `createAdjustment()` (nhất quán phòng thủ, không phải fix bug thật) |
| `src/config/testPayrollAdjustment.js` | Mới — 14 test case |
| `public/navigationConfig.js` | `FEATURE_REGISTRY['payroll-adjustment']`: `partial` → `done`, cập nhật comment |
| `src/config/testNavT04ViewLoaders.js` | Cập nhật `EXPECTED_STATUS`/assertion cho `payroll-adjustment` = `done` (không còn bị ẩn khi `SHOW_DEVELOPMENT_FEATURES=false`) |
| `package.json` | Thêm `testPayrollAdjustment.js` vào `npm test` |
| `docs/project-audit/ACTIVE-BACKLOG.md` | Đóng ticket PAY-ADJ-T01 |
| `docs/project-audit/CHECKPOINT.md` | Thêm checkpoint mới |
