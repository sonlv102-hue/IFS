-- ============================================================
-- Migration 021 UP — PUR-ALLOC-T01: Phân bổ chi phí mua hàng
-- Quyết định: docs/decisions/2026-07-08_sales-purchase-scope-decision.md mục 5
--             + docs/decisions/2026-07-08_pur-alloc-scope-confirmation.md (xác nhận đầy đủ
--             cả 3 trường hợp: còn nguyên / đã bán một phần / đã bán hết)
--
-- Bảng mới: purchase_cost_allocations (header) + purchase_cost_allocation_lines (mỗi dòng
--           = 1 goods_receipt_line được phân bổ 1 phần chi phí, snapshot Q/R/S + tỷ lệ +
--           số tiền tại thời điểm tính, tách sẵn phần 156 (tồn kho) / 632 (giá vốn)).
--
-- CƠ CHẾ TRUY VẾT TỐI THIỂU (bắt buộc theo mục 4 của quyết định xác nhận — "không được ước
-- lượng theo tồn kho tổng"): thêm goods_receipt_lines.so_luong_da_xuat — lũy kế số lượng đã
-- tiêu thụ/xuất bán TỪ CHÍNH LÔ HÀNG NÀY (không phải từ inventory_balances gộp theo mã hàng).
-- R (còn tồn) = so_luong - so_luong_da_xuat; Q (đã nhập) = so_luong; S (đã xuất) = so_luong_da_xuat.
-- HIỆN CHƯA CÓ TÍNH NĂNG XUẤT KHO (Blueprint Kho vẫn BLOCKED_BY_BUSINESS_DECISION) — nghĩa là
-- so_luong_da_xuat = 0 cho MỌI dòng trong thực tế hôm nay (R luôn = Q, mọi hóa đơn thật sẽ rơi
-- vào Trường hợp 1). Cột này KHÔNG PHẢI xây trước Xuất kho — chỉ là điểm neo dữ liệu tối thiểu
-- quyết định yêu cầu, để công thức phân bổ ĐÚNG NGAY BÂY GIỜ và tự động đúng khi có nghiệp vụ
-- xuất kho thật trong tương lai (ghi tăng so_luong_da_xuat), không cần sửa lại PUR-ALLOC-T01.
--
-- Posting rule: PURCHASE_ALLOC_POST — Nợ 156,632 / Có 331,111,112 (suy luận kỹ thuật: TK Có do
-- kế toán chọn tùy chứng từ chi phí gốc trả ngay hay ghi nợ NCC — không có trong văn bản quyết
-- định, cần xác nhận khi trình bày). Mã ct PBCTMH1 — migration 020 đã mở rộng ma_ct/stt_rec nên
-- không cần thêm thay đổi độ dài ở đây.
--
-- Trạng thái: DRAFT -> CALCULATED (có thể tính lại nhiều lần, không tạo trùng — mỗi lần tính
-- xóa hết dòng cũ và tính lại từ đầu) -> POSTED -> REVERSED (terminal, cùng nguyên tắc HDM1 —
-- không quay lại CALCULATED, sửa sau ghi sổ phải lập chứng từ mới). + CANCELLED (chỉ từ
-- draft/calculated — suy luận thêm ngoài văn bản quyết định, theo đúng mẫu chung mọi chứng từ
-- nháp phải hủy được).
--
-- Idempotent. Kiểm tra sau:
--   SELECT COUNT(*) FROM purchase_cost_allocations;
--   SELECT * FROM posting_rules WHERE event_code = 'PURCHASE_ALLOC_POST';
--   SELECT so_luong, so_luong_da_xuat FROM goods_receipt_lines;
--
-- Ghi chú chạy thật: cùng bài học migration 020 — tạo constraint/index cần QUOTED_IDENTIFIER
-- ON + ANSI_NULLS ON, nếu không SQL Server báo lỗi 1934 (che dưới thông báo chung "Could not
-- create constraint or index").
-- ============================================================

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='goods_receipt_lines' AND COLUMN_NAME='so_luong_da_xuat')
BEGIN
  -- ADD COLUMN + CHECK constraint tham chiếu cột mới PHẢI cùng 1 statement (SQL Server báo
  -- "Invalid column name" nếu tách thành 2 ALTER TABLE riêng trong cùng batch — cột mới chưa
  -- được deferred-name-resolution công nhận cho ALTER tiếp theo, khác với CREATE TABLE mới).
  -- CHECK so sánh 2 cột (so_luong_da_xuat <= so_luong) KHÔNG được viết inline theo cột (lỗi
  -- 8141 "Column CHECK constraint... references another column") — phải khai báo dạng
  -- table-constraint (có dấu phẩy phân tách) trong CÙNG mệnh đề ADD.
  ALTER TABLE dbo.goods_receipt_lines
    ADD so_luong_da_xuat NUMERIC(19,4) NOT NULL CONSTRAINT DF_grl_daxuat DEFAULT (0),
        CONSTRAINT CK_grl_daxuat CHECK (so_luong_da_xuat >= 0 AND so_luong_da_xuat <= so_luong);
  PRINT 'Đã thêm goods_receipt_lines.so_luong_da_xuat (truy vết tiêu thụ theo lô).';
END
ELSE PRINT 'goods_receipt_lines.so_luong_da_xuat đã tồn tại — bỏ qua.';

IF OBJECT_ID('dbo.purchase_cost_allocations', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.purchase_cost_allocations (
    id                INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    so_ct             VARCHAR(30)    NULL,                 -- số chứng từ chi phí gốc (HĐ vận chuyển NCC...), tự do
    ngay_ct           DATE           NOT NULL,
    ma_dvcs           VARCHAR(8)     NOT NULL CONSTRAINT DF_pca_dvcs DEFAULT ('CTY'),
    dien_giai         NVARCHAR(500)  NULL,
    phuong_phap       VARCHAR(20)    NOT NULL CONSTRAINT DF_pca_pp DEFAULT ('GIA_TRI'),
      -- GIA_TRI (mặc định, = so_luong*don_gia_goc từng dòng) | SO_LUONG (= so_luong từng dòng)
      -- | KHOI_LUONG | THE_TICH | THU_CONG (3 loại sau: hệ thống KHÔNG có dữ liệu khối lượng/thể
      -- tích/tùy ý — kế toán tự nhập co_so_phan_bo từng dòng, đúng nguyên tắc không tự tạo cột
      -- danh mục hàng hóa khi chưa có tài liệu)
    tong_chi_phi      NUMERIC(19,4)  NOT NULL,
    tk_co             VARCHAR(16)    NOT NULL,             -- TK đối ứng chứng từ chi phí (331/111/112, kế toán chọn)
    ma_kh             VARCHAR(16)    NULL,                 -- NCC chi phí (nếu tk_co=331)
    status            VARCHAR(12)    NOT NULL CONSTRAINT DF_pca_status DEFAULT ('draft'),
    last_post_error   NVARCHAR(1000) NULL,
    acc_event_id      INT            NULL,
    created_by        VARCHAR(64)    NULL,
    calculated_by     VARCHAR(64)    NULL,
    calculated_at     DATETIME       NULL,
    cancelled_by      VARCHAR(64)    NULL,
    cancelled_at      DATETIME       NULL,
    reversed_by       VARCHAR(64)    NULL,
    reversed_at       DATETIME       NULL,
    created_at        DATETIME       NOT NULL CONSTRAINT DF_pca_created DEFAULT (GETDATE()),
    updated_at        DATETIME       NULL,
    updated_by        VARCHAR(64)    NULL,
    CONSTRAINT CK_pca_status CHECK (status IN ('draft','calculated','posted','cancelled','reversed')),
    CONSTRAINT CK_pca_phuongphap CHECK (phuong_phap IN ('GIA_TRI','SO_LUONG','KHOI_LUONG','THE_TICH','THU_CONG')),
    CONSTRAINT CK_pca_amount CHECK (tong_chi_phi > 0)
  );
  CREATE INDEX IX_pca_status ON dbo.purchase_cost_allocations (status);
  CREATE INDEX IX_pca_ngay_ct ON dbo.purchase_cost_allocations (ngay_ct);
  PRINT 'Đã tạo bảng purchase_cost_allocations.';
END
ELSE PRINT 'purchase_cost_allocations đã tồn tại — bỏ qua.';

IF OBJECT_ID('dbo.purchase_cost_allocation_lines', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.purchase_cost_allocation_lines (
    id                    INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    allocation_id         INT            NOT NULL,
    goods_receipt_line_id INT            NOT NULL,
    co_so_phan_bo         NUMERIC(19,4)  NOT NULL,          -- giá trị/SL/khối lượng/thể tích dùng tính tỷ lệ (snapshot)
    ty_le                 NUMERIC(9,6)   NOT NULL,          -- tỷ lệ phân bổ (0..1)
    so_tien_phan_bo       NUMERIC(19,4)  NOT NULL,          -- C: tổng tiền phân bổ cho dòng này (trước khi chia 156/632)
    so_luong_q            NUMERIC(19,4)  NOT NULL,          -- Q tại thời điểm tính (snapshot)
    so_luong_r            NUMERIC(19,4)  NOT NULL,          -- R tại thời điểm tính (snapshot)
    so_luong_s            NUMERIC(19,4)  NOT NULL,          -- S tại thời điểm tính (snapshot) = Q - R
    tien_ton_kho          NUMERIC(19,4)  NOT NULL,          -- phần vào 156 = C * R / Q
    tien_gia_von          NUMERIC(19,4)  NOT NULL,          -- phần vào 632 = C - tien_ton_kho
    tk_no_ton_kho         VARCHAR(16)    NULL,              -- TK 156 cụ thể — bắt buộc nếu tien_ton_kho > 0
    tk_no_gia_von         VARCHAR(16)    NULL,              -- TK 632 cụ thể — bắt buộc nếu tien_gia_von > 0
    CONSTRAINT FK_pcal_alloc FOREIGN KEY (allocation_id) REFERENCES dbo.purchase_cost_allocations(id),
    CONSTRAINT FK_pcal_grl FOREIGN KEY (goods_receipt_line_id) REFERENCES dbo.goods_receipt_lines(id),
    CONSTRAINT UQ_pcal_alloc_grl UNIQUE (allocation_id, goods_receipt_line_id),
    CONSTRAINT CK_pcal_amount CHECK (so_tien_phan_bo >= 0 AND tien_ton_kho >= 0 AND tien_gia_von >= 0
      AND so_luong_q > 0 AND so_luong_r >= 0 AND so_luong_s >= 0),
    CONSTRAINT CK_pcal_split CHECK (ABS(tien_ton_kho + tien_gia_von - so_tien_phan_bo) < 0.01),
    CONSTRAINT CK_pcal_tk_ton CHECK (tien_ton_kho = 0 OR tk_no_ton_kho IS NOT NULL),
    CONSTRAINT CK_pcal_tk_gv CHECK (tien_gia_von = 0 OR tk_no_gia_von IS NOT NULL)
  );
  CREATE INDEX IX_pcal_alloc ON dbo.purchase_cost_allocation_lines (allocation_id);
  CREATE INDEX IX_pcal_grl ON dbo.purchase_cost_allocation_lines (goods_receipt_line_id);
  PRINT 'Đã tạo bảng purchase_cost_allocation_lines.';
END
ELSE PRINT 'purchase_cost_allocation_lines đã tồn tại — bỏ qua.';

IF NOT EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'PURCHASE_ALLOC_POST')
BEGIN
  INSERT INTO posting_rules (event_code, description, dr_prefixes, cr_prefixes, effective_from, status)
  VALUES ('PURCHASE_ALLOC_POST', N'Phân bổ chi phí mua hàng — tăng giá trị tồn kho (156) và/hoặc giá vốn (632) theo tỷ lệ còn tồn/đã bán của từng lô hàng',
          '156,632', '331,111,112', '2020-01-01', '1');
  PRINT 'Đã thêm posting rule PURCHASE_ALLOC_POST.';
END;

IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'purchase_allocation.view')
BEGIN
  INSERT INTO permissions (name, code, module)
  VALUES (N'Xem phân bổ chi phí mua hàng', 'purchase_allocation.view', 'purchase_allocation');
  PRINT 'Đã thêm permission purchase_allocation.view.';
END;

IF NOT EXISTS (SELECT 1 FROM permissions WHERE code = 'purchase_allocation.manage')
BEGIN
  INSERT INTO permissions (name, code, module)
  VALUES (N'Tạo/tính toán/ghi sổ/hủy phân bổ chi phí mua hàng', 'purchase_allocation.manage', 'purchase_allocation');
  PRINT 'Đã thêm permission purchase_allocation.manage.';
END;

PRINT 'Migration 021 UP hoàn tất.';
