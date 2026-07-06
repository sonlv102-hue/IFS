# 12.4. Sơ đồ Luồng Dữ liệu (Data Flow Diagram)

Dưới đây là sơ đồ luồng dữ liệu của một chứng từ giao dịch điển hình (ví dụ: Báo nợ `BN1` hoặc Phiếu chi `PC1`) trong hệ thống MiniERP từ khi nhập liệu đến khi lên báo cáo sổ sách kế toán.

## 1. Sơ đồ Luồng dữ liệu Giao dịch (Mermaid Flowchart)

```mermaid
flowchart TD
    subgraph UI_Screen["Giao diện Người dùng (UI / API)"]
        Screen["Màn hình nhập liệu chứng từ<br/>(e.g., Phiếu chi, UNC Ngân hàng)"]
    end

    subgraph Validation["Bước 1: Kiểm tra Hợp lệ"]
        CheckVal{"Gọi SP check_valid_store<br/>(e.g., CACTPC1-CheckData)"}
        CheckVal -- Không hợp lệ --> Err["Báo lỗi lên UI<br/>(Hủy giao dịch)"]
    end

    subgraph DB_Write["Bước 2: Ghi dữ liệu thô (Draft)"]
        WritePH["Ghi vào bảng Đầu chứng từ<br/>(e.g., PH46 - PC Header)"]
        WriteCT["Ghi vào bảng Chi tiết chứng từ<br/>(e.g., CT46 - PC Detail)"]
        WriteGT["Ghi vào bảng Thuế GTGT<br/>(e.g., CT46GT - VAT Detail)"]
    end

    subgraph DB_Posting["Bước 3: Ghi sổ Kế toán (Post)"]
        CallPost{"Gọi SP post_store<br/>(e.g., CACTPC1-Post)"}
        PostGL["Ghi bút toán kép vào Sổ cái<br/>(Bảng ct00)"]
        PostHHD["Ghi lịch sử số hóa đơn<br/>(Bảng cthhd)"]
        PostNKC["Ghi chỉ mục nhật ký chung<br/>(Bảng ctnkc)"]
    end

    subgraph DB_Audit["Bước 4: Audit & Lưu vết (Triggers)"]
        DelCT00["Sự kiện Hủy ghi sổ / Xóa dòng ct00"]
        TriggerDel["Trigger trg_delete_ct00<br/>tự động kích hoạt"]
        HistGL["Lưu vết vào bảng Lịch sử<br/>(Bảng ct00history)"]
    end

    subgraph Reports["Bước 5: Kết xuất Báo cáo"]
        LedgerView["SQL Views tổng hợp<br/>(e.g., v_cdtk, v_cdkh)"]
        RepSystem["Báo cáo Tài chính / Quản trị<br/>(Bảng Cân đối, Sổ nhật ký, P&L)"]
    end

    Screen --> CheckVal
    CheckVal -- Hợp lệ --> WritePH
    CheckVal -- Hợp lệ --> WriteCT
    CheckVal -- Hợp lệ --> WriteGT
    
    WritePH --> CallPost
    WriteCT --> CallPost
    WriteGT --> CallPost
    
    CallPost --> PostGL
    CallPost --> PostHHD
    CallPost --> PostNKC

    DelCT00 --> TriggerDel
    TriggerDel --> HistGL

    PostGL --> LedgerView
    LedgerView --> RepSystem
```

## 2. Mô tả các bước luồng dữ liệu

1. **Bước 1 (Kiểm tra hợp lệ):**
   Khi người dùng nhấn lưu chứng từ trên màn hình nhập liệu, hệ thống tự động gọi Stored Procedure kiểm tra điều kiện nghiệp vụ được cấu hình trong bảng `dmct` (cột `check_valid_store`, ví dụ: `CACTPC1-CheckData`). Thủ tục này kiểm tra xem:
   - Các tài khoản kế toán có hợp lệ không (`dmtk`).
   - Khách hàng có tồn tại không (`dmkh`).
   - Số chứng từ có trùng lặp trong quyển số không (`dmqssoct`).
2. **Bước 2 (Ghi dữ liệu thô):**
   Sau khi vượt qua bước kiểm tra hợp lệ, dữ liệu chứng từ được ghi đồng thời vào bảng đầu chứng từ (`m_phdbf`) và bảng chi tiết chứng từ (`m_ctdbf`). Ở bước này, chứng từ ở trạng thái bản nháp (`status = '0'`).
3. **Bước 3 (Ghi sổ kế toán - Posting):**
   Khi chứng từ được xác nhận hoặc duyệt (Posted), hệ thống chạy thủ tục ghi sổ (`post_store`, ví dụ: `CACTPC1-Post`). Thủ tục này:
   - Thay đổi trạng thái chứng từ (`status = '2'`).
   - Tách chi tiết chứng từ thành các cặp định khoản Nợ/Có tương ứng rồi ghi trực tiếp vào Sổ cái chi tiết (`ct00`).
   - Ghi nhận việc sử dụng số hóa đơn vào bảng theo dõi hóa đơn (`cthhd`).
   - Tạo số thứ tự dòng cho Sổ Nhật ký chung trong `ctnkc`.
4. **Bước 4 (Audit & Lưu vết - Reversal):**
   Khi người dùng sửa hoặc hủy ghi sổ chứng từ, hệ thống sẽ thực hiện xóa (hard delete) các dòng đã ghi trong `ct00`. Khi sự kiện xóa xảy ra, Trigger `trg_delete_ct00` trên bảng `ct00` sẽ tự động sao chép toàn bộ dòng dữ liệu bị xóa vào bảng lịch sử `ct00history`, kèm theo thời gian xóa, tên máy tính thực hiện (`HOST_NAME()`). Điều này đảm bảo tính minh bạch và khả năng đối soát khi có chênh lệch kế toán.
5. **Bước 5 (Báo cáo):**
   Các báo cáo tài chính (Bảng cân đối phát sinh tài khoản, Sổ quỹ tiền mặt, Sổ chi tiết công nợ khách hàng) được kết xuất động bằng cách đọc từ các SQL Views (ví dụ: `v_cdtk`, `v_cdkh`). Các Views này thực hiện phép Join giữa bảng sổ cái `ct00` và các bảng danh mục (`dmtk`, `dmkh`) để hiển thị thông tin trực quan.
