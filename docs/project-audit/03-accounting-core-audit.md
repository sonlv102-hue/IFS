# 03 — Báo cáo Rà soát Lõi Hạch toán (Accounting Core)

Ngày lập: 2026-07-05
Tài liệu này đánh giá tính toàn vẹn, độ tin cậy và tuân thủ các nguyên tắc kế toán của lõi hạch toán kép (Posting Engine & Voucher Service) trên MiniERP.

---

## 1. Kết quả Xác minh 10 Tiêu chí Lõi

### 1.1. Tổng Nợ luôn bằng tổng Có (Debit/Credit balance)

- **Voucher Service:** Thực hiện kiểm tra tính cân đối thông qua biểu thức `Math.abs(totalDebits - totalCredits) > 0.01` tại [voucherService.js](file:///f:/MiniERP/src/services/voucherService.js#L116). Nếu không cân, hệ thống chặn lại và báo lỗi.
- **Posting Engine:** Sử dụng cơ chế ghi nhận theo cặp dòng hạch toán Nợ/Có đối ứng đối với mỗi dòng phát sinh chi tiết, đảm bảo tổng số tiền Nợ luôn khớp tuyệt đối với Có.

### 1.2. Một chứng từ không ghi sổ hai lần (No double posting)

- Cờ trạng thái chứng từ `status` được cập nhật thành `'2'` (Posted) sau khi ghi sổ. API post voucher chặn lại nếu chứng từ đã ở trạng thái `'2'`.
- Khi thực thi hạch toán, hệ thống chạy lệnh `DELETE FROM ct00 WHERE stt_rec = @stt_rec` trước để dọn sạch dữ liệu cũ phòng ngừa ghi đè trùng lặp.

### 1.3. Hủy ghi sổ không làm mất dấu vết

- Khi hủy ghi sổ (Unpost), dữ liệu bị xóa khỏi `ct00` sẽ tự động kích hoạt trigger hạch toán `trg_delete_ct00` sao lưu toàn bộ thông tin bị xóa sang bảng `ct00history`.
- Các hành động hủy ghi sổ đều ghi nhận log kiểm toán trong bảng `audit_logs` với đầy đủ thông tin địa chỉ IP, người thực hiện và dữ liệu cũ.

### 1.4. Đảo bút toán sử dụng đúng ngày nghiệp vụ (Reversal dates)

- Hiện tại, hệ thống thực hiện hoàn tác sự kiện (`reverseEvent` trong `PostingEngine` hoặc `unpostVoucher` trong `VoucherService`) bằng cách **xóa vật lý dòng dữ liệu tương ứng trong `ct00`**.
- Hệ thống **chưa hỗ trợ** cơ chế viết bút toán đảo (Reversal Entry) ghi âm số tiền hoặc đảo Nợ/Có vào đúng ngày nghiệp vụ để bảo toàn lịch sử số liệu hạch toán trên sổ cái chính.

### 1.5. Chứng từ đã khóa kỳ không được sửa

- **Tồn tại lỗ hổng lớn:** Hàm kiểm tra ngày khóa kỳ `checkDateLocked` chỉ được sử dụng duy nhất khi lập chứng từ mới (`createVoucher`).
- Các hàm sửa chứng từ (`updateVoucher`), xóa chứng từ (`deleteVoucher`), ghi sổ (`postVoucher`), hủy ghi sổ (`unpostVoucher`) hoàn toàn **không gọi hàm kiểm tra khóa kỳ**. Do đó, người dùng vẫn có thể sửa/xóa/post/unpost các chứng từ thuộc kỳ đã bị khóa sổ.

### 1.6. Tài khoản tổng hợp và tài khoản chi tiết được kiểm soát

- **Posting Engine:** Kiểm soát chặt chẽ thông qua hàm `validateDetailAccount(tk)` để chặn hạch toán vào tài khoản tổng hợp hoặc tài khoản không tồn tại.
- **Voucher Service:** **Hoàn toàn không có cơ chế kiểm tra**. Người dùng lập và ghi sổ chứng từ PK1/PT1/PC1/BC1/BN1 có thể tự do điền tài khoản cấp cha hoặc tài khoản rác (bên ngoài danh mục `dmtk`) mà không bị hệ thống cảnh báo hay ngăn chặn.

### 1.7. Journal Entry liên kết với chứng từ nguồn

- Các sự kiện tự động từ phân hệ được ghi nhận trong bảng `acc_events` với các trường `source_module` và `source_ref` để liên kết ngược lại hồ sơ gốc (bảng lương, khấu hao, CCDC).
- Chứng từ kế toán trực tiếp liên kết thông qua trường định danh khóa logic `stt_rec` và loại chứng từ `ma_ct`.

### 1.8. Sử dụng Transaction và Rollback khi ghi sổ

- Cả `voucherController.js` và `postingEngine.js` đều bắt buộc lập đối tượng `sql.Transaction` và bao bọc toàn bộ các lệnh ghi sổ chi tiết trong cấu trúc `try-catch`.
- Khi xảy ra lỗi (như lỗi kết nối DB, sai tài khoản), giao dịch sẽ tự động gọi `transaction.rollback()` giúp tránh lỗi ghi nhận dở dang (bản ghi mồ côi hoặc mất cân đối).

### 1.9. Audit Log

- Lớp middleware và controller tự động gọi hàm `logAudit(user, action, table_name, record_id, old_values, new_values, ip)` để ghi nhận toàn bộ hoạt động của kế toán viên vào bảng `audit_logs`.

---

## 2. Danh sách 10 Lỗi Cốt lõi Nghiêm trọng nhất (Theo thứ tự ưu tiên giảm dần)

### 🚨 Lỗi 1: Khóa sổ (Period Lock) vô hiệu đối với Sửa, Xóa và Ghi sổ chứng từ

- **Mức độ:** **P0** (Nghiêm trọng nhất)
- **Ảnh hưởng:** Người dùng có thể sửa đổi số liệu hạch toán, xóa chứng từ hoặc hủy ghi sổ trực tiếp trong kỳ kế toán đã được khóa. Điều này vi phạm nghiêm trọng tính bất biến của dữ liệu báo cáo tài chính đã khóa sổ.
- **Đề xuất:** Thêm hàm gọi `checkDateLocked` vào đầu tất cả các hàm `updateVoucher`, `deleteVoucher`, `postVoucher` và `unpostVoucher` trong [voucherController.js](file:///f:/MiniERP/src/controllers/voucherController.js).

### 🚨 Lỗi 2: Admin bypass kiểm tra khóa kỳ kế toán

- **Mức độ:** **P0** (Nghiêm trọng)
- **Ảnh hưởng:** Tài khoản admin có thể sửa dữ liệu trực tiếp trong kỳ đã khóa mà không cần thực hiện thủ tục mở kỳ (mất audit trail trên bảng `period_unlock_log`).
- **Đề xuất:** Bỏ kiểm tra `req.user.role !== 'admin'` khi kiểm tra khóa kỳ. Yêu cầu admin phải mở kỳ trước khi chỉnh sửa.

### 🚨 Lỗi 3: Voucher Service không kiểm soát tài khoản tổng hợp & tài khoản rác

- **Mức độ:** **P0** (Nghiêm trọng)
- **Ảnh hưởng:** Người dùng có thể tự do ghi sổ hạch toán vào tài khoản tổng hợp (ví dụ: `112` thay vì `1121`) hoặc tài khoản không tồn tại trong hệ thống. Dẫn đến sai lệch số phát sinh và không thể lên bảng cân đối phát sinh chính xác.
- **Đề xuất:** Nhập hàm `validateDetailAccount` từ [postingEngine.js](file:///f:/MiniERP/src/services/postingEngine.js) và tích hợp vào [voucherService.js](file:///f:/MiniERP/src/services/voucherService.js) để validate tài khoản trước khi ghi sổ.

### 🚨 Lỗi 4: Thiếu ràng buộc độc nhất (UNIQUE constraint) nguồn sự kiện hạch toán

- **Mức độ:** **P1** (Cao)
- **Bảng liên quan:** `acc_events` (cột `source_module`, `source_ref`).
- **Ảnh hưởng:** Nguy cơ ghi nhận trùng một sự kiện kế toán (ví dụ: chạy tính và ghi sổ lương hoặc khấu hao 2 lần cho cùng một kỳ).
- **Đề xuất:** Thiết lập khóa độc nhất composite `UNIQUE (source_module, source_ref)` trên bảng `acc_events`.

### 🚨 Lỗi 5: Hoàn tác hạch toán (Reversal) bằng cách xóa trực tiếp dòng sổ cái

- **Mức độ:** **P1** (Cao)
- **Bảng liên quan:** `ct00` (xóa dòng hạch toán).
- **Ảnh hưởng:** Không lưu lại lịch sử thay đổi trực tiếp trên Sổ cái hạch toán (chỉ lưu tại bảng lịch sử `ct00history`), không phù hợp với các chuẩn mực kiểm toán khắt khe.
- **Đề xuất:** Thiết kế thêm cơ chế hạch toán đảo với số tiền âm (bút toán đỏ) hoặc bút toán đối ứng ngược Nợ/Có để đảo số liệu mà vẫn giữ nguyên vết chứng từ cũ.

### ⚠️ Lỗi 6: Thiếu ràng buộc khóa ngoại (Foreign Key) giữa sổ cái `ct00` và Danh mục tài khoản / Đối tác

- **Mức độ:** **P1** (Cao)
- **Ảnh hưởng:** Có thể xảy ra lỗi mồ côi hoặc không thể hạch toán khi danh mục gốc bị xóa hoặc sửa trực tiếp trong DB.
- **Đề xuất:** Thêm ràng buộc khóa ngoại vật lý ở mức DB để kiểm soát tính toàn vẹn tham chiếu.

### ⚠️ Lỗi 7: Đồng bộ hóa trạng thái hạch toán chưa nhất quán giữa chứng từ cũ và mới

- **Mức độ:** **P2** (Trung bình)
- **Ảnh hưởng:** Chứng từ gốc dùng số (`0`/`2`), hệ thống mới dùng chuỗi (`draft`/`posted`/`cancelled`). Gây khó khăn khi bảo trì và viết các báo cáo quản trị tổng hợp.
- **Đề xuất:** Tạo bảng chuẩn hóa trạng thái chứng từ chung cho toàn hệ thống.

### ⚠️ Lỗi 8: Đánh giá tỷ giá ngoại tệ (FX Revalue) chưa hỗ trợ ghi sổ tự động

- **Mức độ:** **P2** (Trung bình)
- **Ảnh hưởng:** Hiện tại chỉ cho phép xem trước đề xuất chênh lệch tỷ giá, kế toán vẫn phải lập phiếu PK1 thủ công ngoài giao diện, dễ sai sót số liệu.
- **Đề xuất:** Cho phép sinh tự động chứng từ và hạch toán kép thông qua Posting Engine.

### ℹ️ Lỗi 9: Thiếu tính năng ghi sổ hàng loạt (Batch Post) ngoài giao diện

- **Mức độ:** **P2** (Trung bình)
- **Ảnh hưởng:** Khi số lượng chứng từ phát sinh lớn, kế toán viên phải click ghi sổ thủ công từng tờ một, tốn nhiều thao tác.
- **Đề xuất:** Triển khai API và giao diện cho phép chọn nhiều chứng từ nháp để ghi sổ đồng thời.

### ℹ️ Lỗi 10: Thiếu cơ chế đối chiếu tự động giữa Sổ cái (`ct00`) và sổ chi tiết phân hệ

- **Mức độ:** **P3** (Thấp)
- **Ảnh hưởng:** Không cảnh báo sớm khi có sự lệch số liệu giữa sổ TSCĐ, CCDC, Lương với tài khoản sổ cái tương ứng (211, 242, 334).
- **Đề xuất:** Thêm API đối chiếu nhanh định kỳ trong phân hệ Khóa sổ/Đối chiếu.
