# 1. Sơ đồ Kiến trúc Hệ thống MiniERP mới

Tài liệu này đặc tả thiết kế kiến trúc hệ thống mới cho dự án MiniERP. Thiết kế hướng tới việc chia lớp trách nhiệm (Layered Architecture) rõ ràng, đảm bảo tính bảo mật, toàn vẹn dữ liệu và dễ dàng mở rộng.

---

## 1.1. Sơ đồ Kiến trúc Tổng thể (Mermaid Architecture Diagram)

```mermaid
graph TD
    subgraph Client_Layer["Presentation Layer (Giao diện Người dùng)"]
        UI["Web Single Page Application<br/>(React / Vue / Angular)"]
    end

    subgraph API_Layer["API / Controller Layer"]
        Ctrl["API Controllers<br/>(Request/Response, Auth, Permissions validation)"]
        DTO["DTOs & Request Validators<br/>(Input Validation, Type conversion)"]
    end

    subgraph Application_Layer["Application Service Layer"]
        Service["Business Services<br/>(Transaction Management, Workflows, State Transitions)"]
        Audit["Audit Logging Service<br/>(Log Actions & State Changes)"]
    end

    subgraph Domain_Layer["Domain / Business Rules Layer"]
        Rules["Domain Models & Rules<br/>(Balance check, Account verification, Status rules)"]
    end

    subgraph Data_Layer["Data Access / Repository Layer"]
        Repo["Repositories<br/>(ORMs, SQL builders, Pagination, Lock records)"]
    end

    subgraph DB_Layer["Database Layer (MiniERP_DEV)"]
        Views["SQL Views<br/>(v_cdtk, v_cdkh, v_PHxx, v_CTxx)"]
        Tables["Physical Tables<br/>(phxx, ctxx, ct00, dmkh, dmtk)"]
        Procs["Stored Procedures<br/>(post_store, check_valid_store)"]
    end

    UI <-->|REST API / JSON| Ctrl
    Ctrl <--> DTO
    Ctrl -->|Call Services| Service
    Service -->|Verify Rules| Rules
    Service -->|Use Repositories| Repo
    Service -->|Write Logs| Audit
    Repo <-->|Query/Command| DB_Layer
```

---

## 1.2. Đặc tả Phân lớp Trách nhiệm

### 1. Controller / API Layer (Giao tiếp & Phân quyền)
- **Nhiệm vụ:**
  - Nhận yêu cầu HTTP (HTTP Requests) từ giao diện client.
  - Thực hiện xác thực người dùng (JWT Authentication) và kiểm tra phân quyền chi tiết (RBAC).
  - Gọi các tệp xác thực dữ liệu đầu vào (Request Validators) để lọc sạch và chuyển đổi kiểu dữ liệu (DTO - Data Transfer Object).
  - Triệu gọi Service tương ứng để xử lý nghiệp vụ.
  - Chuẩn hóa cấu trúc trả về (API Response Wrapper) và chuẩn hóa mã lỗi HTTP (400, 401, 403, 404, 500).
- **Ngăn cấm:** Không viết câu lệnh SQL, không thực hiện Transaction, không chứa logic kiểm tra nghiệp vụ hoặc tính toán số dư tại lớp này.

### 2. Service / Application Layer (Điều phối nghiệp vụ & Transaction)
- **Nhiệm vụ:**
  - Định nghĩa luồng công việc (workflow) của từng nghiệp vụ (ví dụ: Tạo phiếu chi, Duyệt phiếu kế toán, Hủy ghi sổ).
  - Khởi tạo và quản lý Transaction kế toán trên nhiều bảng. Đảm bảo quy tắc: **COMMIT** khi tất cả thành công, **ROLLBACK** khi có bất kỳ lỗi nào xảy ra.
  - Triệu gọi các Domain Rules để kiểm tra logic tính toán, trạng thái hợp lệ.
  - Điều phối các Repository để thực hiện lưu trữ/cập nhật dữ liệu vào DB.
  - Gọi dịch vụ lưu nhật ký audit log.
- **Ngăn cấm:** Không giao tiếp trực tiếp với giao diện HTTP Request/Response.

### 3. Domain / Business Rules Layer (Quy tắc Kế toán & Nghiệp vụ cốt lõi)
- **Nhiệm vụ:**
  - Chứa các quy tắc bất biến của hệ thống (Invariants).
  - Định nghĩa sơ đồ chuyển đổi trạng thái của các chứng từ (State Machine).
  - Xác thực tính hợp lệ của định khoản kế toán (ví dụ: tổng phát sinh Nợ phải bằng tổng phát sinh Có).
  - Kiểm tra điều kiện số dư tài khoản, công nợ đối tác trước khi cho phép lập phiếu chi/ủy nhiệm chi.
- **Ngăn cấm:** Không chứa code kết nối database hoặc code đọc/ghi tệp tin.

### 4. Repository / Data Access Layer (Truy xuất Cơ sở dữ liệu)
- **Nhiệm vụ:**
  - Thực hiện các câu lệnh truy vấn dữ liệu (SELECT, JOIN, WHERE).
  - Triệu gọi các SQL Views sẵn có để lấy dữ liệu kết xuất báo cáo nhanh chóng.
  - Thực hiện phân trang (Pagination) và lọc nâng cao (Filters) ở phía Server để tối ưu hiệu năng.
  - Gọi các Stored Procedure của database gốc phục vụ validation hoặc posting.
  - Khóa dòng dữ liệu (Row Locking) khi cần đảm bảo an toàn đồng thời (Concurrency Control).
- **Ngăn cấm:** Không chứa các logic điều phối luồng hoặc quản lý Transaction liên mô-đun.

---

## 1.3. Cơ chế Đảm bảo An toàn & Tính Toàn vẹn Dữ liệu

1. **Transaction Cấp độ Application:**
   Mọi nghiệp vụ ghi dữ liệu vào nhiều bảng (ví dụ: tạo phiếu kế toán sẽ ghi vào `ph11` + `ct11` + ghi sổ cái `ct00`) đều được thực hiện trong một Transaction block được quản lý bởi Service Layer.
2. **Idempotency (Chống gửi trùng dữ liệu):**
   Mỗi yêu cầu tạo mới chứng từ từ UI sẽ đi kèm một `Client-Generated-Request-ID` (UUID). Backend sẽ lưu tạm ID này trong Redis hoặc bảng tạm trong vòng 5 phút để lọc bỏ các request bị gửi trùng do giật lag mạng.
3. **Optimistic Concurrency Control (Tránh ghi đè dữ liệu):**
   Các bảng danh mục và chứng từ sẽ bổ sung trường `version` hoặc `updated_at`. Khi sửa đổi, câu lệnh UPDATE sẽ kiểm tra `WHERE id = @id AND version = @old_version`. Nếu phiên bản đã bị thay đổi bởi người khác, hệ thống sẽ báo lỗi và yêu cầu tải lại trang.
