-- ============================================================
-- Migration 022 UP — Sửa PUR-ALLOC-T01 theo yêu cầu chỉnh sửa 2026-07-08 (2 nguyên tắc khóa):
--   1. purchase_cost_allocations.source_mode — khóa 'DIRECT' (bản đầu CHỈ hỗ trợ chi phí
--      CHƯA từng ghi sổ ở đâu khác; REALLOCATION — chi phí đã ghi ở TK chờ phân bổ/trung
--      gian — là ticket sau, chặn hoàn toàn ở version này để không ghi trùng công nợ/tiền).
--   2. goods_receipt_lines.so_luong_da_xuat chuyển vai trò từ "nguồn dữ liệu" sang CACHE —
--      nguồn dữ liệu chuẩn là bảng inventory_issue_allocations (ledger chi tiết từng chuyển
--      động tiêu thụ/đảo/trả lại theo goods_receipt_line_id). Cache phải luôn đối chiếu được
--      với SUM(ledger) — PUR-ALLOC-T01 chặn ghi sổ nếu lệch.
--
-- QUAN TRỌNG: bảng inventory_issue_allocations KHÔNG PHẢI xây dựng trước tính năng Xuất kho
-- (Blueprint Kho vẫn BLOCKED_BY_BUSINESS_DECISION, chờ khảo sát NPL) — đây là CƠ CHẾ TỐI
-- THIỂU PUR-ALLOC-T01 cần để R/Q/S có bằng chứng truy vết thật (không ước lượng từ tổng tồn
-- kho gộp), đúng yêu cầu mục 2 của quyết định chỉnh sửa. Ticket Xuất kho tương lai sẽ xây
-- chứng từ/UI đầy đủ TRÊN NỀN bảng ledger này (không phải thay thế nó).
--
-- Idempotent. Kiểm tra sau:
--   SELECT source_mode FROM purchase_cost_allocations;
--   SELECT * FROM inventory_issue_allocations;
-- ============================================================

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='purchase_cost_allocations' AND COLUMN_NAME='source_mode')
BEGIN
  ALTER TABLE dbo.purchase_cost_allocations
    ADD source_mode VARCHAR(20) NOT NULL CONSTRAINT DF_pca_sourcemode DEFAULT ('DIRECT'),
        CONSTRAINT CK_pca_sourcemode CHECK (source_mode = 'DIRECT');
        -- CHỈ 'DIRECT' được phép ở bản này. REALLOCATION (chi phí đã ghi sổ ở TK chờ phân bổ/
        -- trung gian như 242/154) là ticket sau — CHECK constraint chặn cứng ở tầng DB, không
        -- chỉ ở tầng service, để không ai vô tình bỏ qua kiểm tra ứng dụng mà ghi được giá trị khác.
  PRINT 'Đã thêm purchase_cost_allocations.source_mode (khóa DIRECT).';
END
ELSE PRINT 'purchase_cost_allocations.source_mode đã tồn tại — bỏ qua.';

IF OBJECT_ID('dbo.inventory_issue_allocations', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.inventory_issue_allocations (
    id                      INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    goods_receipt_line_id   INT            NOT NULL,          -- dòng nhập nguồn bị tiêu thụ/hoàn trả
    inventory_issue_line_id VARCHAR(30)    NULL,               -- tham chiếu tự do tới dòng xuất kho
                                                                -- tương lai (CHƯA có bảng xuất kho thật
                                                                -- — Blueprint Kho vẫn BLOCKED). Cho phép
                                                                -- NHIỀU dòng ledger cùng inventory_issue_line_id
                                                                -- để mô phỏng "1 lần xuất lấy từ nhiều lô".
    so_luong                NUMERIC(19,4)  NOT NULL,           -- số lượng CỦA CHUYỂN ĐỘNG NÀY (luôn dương)
    movement_type           VARCHAR(20)    NOT NULL,           -- xem CK_iia_movement
    reversal_of_id          INT            NULL,               -- nếu là REVERSAL/RETURN: trỏ về dòng bị hoàn
    ngay_chuyen_dong        DATE           NOT NULL,
    status                  VARCHAR(12)    NOT NULL CONSTRAINT DF_iia_status DEFAULT ('posted'),
    created_by              VARCHAR(64)    NULL,
    created_at              DATETIME       NOT NULL CONSTRAINT DF_iia_created DEFAULT (GETDATE()),
    CONSTRAINT FK_iia_grl FOREIGN KEY (goods_receipt_line_id) REFERENCES dbo.goods_receipt_lines(id),
    CONSTRAINT FK_iia_reversal FOREIGN KEY (reversal_of_id) REFERENCES dbo.inventory_issue_allocations(id),
    CONSTRAINT CK_iia_movement CHECK (movement_type IN ('ISSUE_SALE','ISSUE_INTERNAL','TRANSFER','RETURN','REVERSAL')),
    CONSTRAINT CK_iia_status CHECK (status IN ('draft','posted','reversed')),
    CONSTRAINT CK_iia_qty CHECK (so_luong > 0),
    CONSTRAINT CK_iia_reversal_type CHECK (movement_type NOT IN ('RETURN','REVERSAL') OR reversal_of_id IS NOT NULL)
  );
  CREATE INDEX IX_iia_grl ON dbo.inventory_issue_allocations (goods_receipt_line_id);
  CREATE INDEX IX_iia_reversal ON dbo.inventory_issue_allocations (reversal_of_id);
  PRINT 'Đã tạo bảng inventory_issue_allocations (ledger tiêu thụ theo lô).';
END
ELSE PRINT 'inventory_issue_allocations đã tồn tại — bỏ qua.';

PRINT 'Migration 022 UP hoàn tất.';
