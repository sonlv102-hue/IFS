# 4. Quy trình Trạng thái & Quy tắc Thao tác Dữ liệu (CRUD)

Tài liệu này đặc tả luồng trạng thái của chứng từ kế toán, các quy tắc hợp lệ khi thực hiện tạo, sửa, xóa dữ liệu và cơ chế ghi log lịch sử thao tác (Audit Log).

---

## 4.1. Quy trình Trạng thái Chứng từ (Voucher State Machine)

Mọi chứng từ phát sinh trong hệ thống (Phiếu kế toán, Phiếu thu, Phiếu chi, UNC) đều tuân theo sơ đồ trạng thái nghiêm ngặt dưới đây:

```mermaid
stateDiagram-v2
    [*] --> Draft : Tạo mới (Trạng thái mặc định)
    
    state Draft {
        [*] --> EditAllowed
        EditAllowed --> DeleteAllowed
    }
    
    Draft --> Posted : Xác nhận / Ghi sổ (Approve)
    note right of Posted : Ghi dữ liệu định khoản kép vào Sổ cái (ct00)
    
    Posted --> Draft : Hủy ghi sổ (Cancel / Unpost)
    note left of Draft : Xóa dữ liệu định khoản kép khỏi Sổ cái (ct00)
    
    Draft --> Cancelled : Hủy bỏ chứng từ
    note right of Cancelled : Lưu trữ số chứng từ ở trạng thái Hủy (cthhd.tt_huy = 2)
    
    Cancelled --> [*]
```

### Chi tiết hành động theo từng trạng thái

- **Trạng thái Bản nháp (Draft - `status = '0'`):**
  - Người lập được quyền sửa đổi nội dung, thêm/bớt dòng chi tiết.
  - Người lập được quyền xóa (soft delete) hoặc hủy bỏ chứng từ.
  - Số chứng từ được cấp giữ chỗ tạm thời. Chưa phát sinh hạch toán vào sổ cái `ct00`.
- **Trạng thái Đã ghi sổ (Posted - `status = '2'`):**
  - Khóa toàn bộ dữ liệu. Không cho phép bất kỳ hành động chỉnh sửa (Update) hoặc xóa (Delete) trực tiếp nào.
  - Nếu muốn sửa hoặc xóa, bắt buộc phải chạy luồng **Hủy ghi sổ (Unpost)** về trạng thái Bản nháp trước.
  - Đã ghi các dòng định khoản kép đối ứng vào sổ cái `ct00`.
- **Trạng thái Đã hủy (Cancelled - `status = '3'`):**
  - Khóa vĩnh viễn dữ liệu. Số chứng từ được ghi nhận là "Đã hủy" trong hệ thống theo dõi hóa đơn (`cthhd`) để phục vụ kiểm toán số hóa đơn liên tục.

---

## 4.2. Quy tắc Thao tác Dữ liệu (CRUD Safety Rules)

### 1. Quy tắc Tạo mới (Create)

- **Validation đầu vào:** Kiểm tra định dạng ngày hạch toán, số tiền không được âm.
- **Tính toàn vẹn khóa:** Kiểm tra tài khoản hạch toán (`tk_i`) phải tồn tại trong `dmtk` và ở trạng thái đang hoạt động. Mã khách hàng (`ma_kh_i`) phải tồn tại trong `dmkh` (nếu tài khoản yêu cầu theo dõi công nợ).
- **Tính cân đối kế toán:** Tổng số tiền phát sinh Nợ phải bằng tổng số tiền phát sinh Có đối với Phiếu kế toán (`PK1`).
- **Trạng thái mặc định:** Luôn khởi tạo chứng từ ở trạng thái Bản nháp (`status = '0'`).

### 2. Quy tắc Chỉnh sửa (Update)

- **Kiểm tra trạng thái:** Chỉ cho phép sửa khi chứng từ ở trạng thái Bản nháp (`status = '0'`).
- **Kiểm tra đồng thời (Concurrency):** So khớp trường `updated_at` trong database với request. Nếu dữ liệu đã bị thay đổi bởi phiên làm việc khác trước đó, từ chối cập nhật.
- **Khóa chỉnh sửa trường khóa:** Không cho phép sửa đổi mã giao dịch gốc `stt_rec` và các trường do hệ thống tự sinh.

### 3. Quy tắc Xóa (Delete)

- **Ưu tiên Hủy & Ngừng sử dụng:** Đối với danh mục (`dmtk`, `dmkh`), cấm xóa cứng (hard delete) nếu đã phát sinh bất kỳ giao dịch nào trong sổ cái `ct00`. Bắt buộc chuyển trạng thái sang ngừng sử dụng.
- **Xóa chứng từ (Soft Delete):** Khi xóa chứng từ ở trạng thái nháp, hệ thống di chuyển dữ liệu sang bảng lưu trữ lịch sử tương ứng (`x_phXX` và `x_ctXX`) để phục vụ đối soát, không xóa mất dấu vết vật lý.
- **Xóa trong Transaction:** Việc xóa chứng từ và thu hồi các bản ghi liên quan (sổ cái, nhật ký chung) phải chạy trong một Transaction duy nhất.

---

## 4.3. Thiết kế Audit Log và Lịch sử Thao tác

Hệ thống mới sẽ bổ sung bảng lưu nhật ký thao tác `audit_logs` ở cơ sở dữ liệu phát triển `MiniERP_DEV` để theo dõi toàn bộ hành vi người dùng.

### Cấu trúc bảng `audit_logs` đề xuất

```sql
CREATE TABLE audit_logs (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    user_id VARCHAR(50) NOT NULL,            -- Người thực hiện
    action VARCHAR(50) NOT NULL,             -- Hành động (CREATE, UPDATE, DELETE, POST, UNPOST)
    table_name VARCHAR(50) NOT NULL,         -- Bảng bị tác động (ph11, ct11, dmkh...)
    record_id VARCHAR(50) NOT NULL,          -- Khóa của bản ghi (stt_rec hoặc ma_kh)
    old_values NVARCHAR(MAX) NULL,           -- Giá trị cũ (dạng JSON)
    new_values NVARCHAR(MAX) NULL,           -- Giá trị mới (dạng JSON)
    ip_address VARCHAR(45) NULL,             -- Địa chỉ IP client
    created_at DATETIME DEFAULT GETDATE()    -- Thời gian thực hiện
);
```

- **Khi Tạo mới (CREATE):** Ghi nhận `new_values` là JSON của bản ghi mới tạo.
- **Khi Sửa đổi (UPDATE):** So sánh và ghi nhận chính xác các trường thay đổi. `old_values` lưu trạng thái trước khi sửa, `new_values` lưu trạng thái sau khi sửa.
- **Khi Ghi sổ/Hủy ghi sổ (POST/UNPOST):** Ghi nhận nhật ký chuyển đổi trạng thái của mã chứng từ tương ứng.
