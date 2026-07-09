-- ============================================================
-- Migration 023 DOWN — Khôi phục dr_prefixes gốc của PURCHASE_ALLOC_POST
-- CẢNH BÁO: chỉ nên chạy nếu chưa có chứng từ PBCTMH1 nào dùng TK 152/153 đã ghi sổ (nếu có,
-- rollback sẽ khiến rule không còn cho phép TK đã dùng trong dữ liệu thật).
-- ============================================================

IF EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'PURCHASE_ALLOC_POST' AND dr_prefixes = '152,153,156,632')
BEGIN
  UPDATE posting_rules SET dr_prefixes = '156,632' WHERE event_code = 'PURCHASE_ALLOC_POST';
  PRINT 'Đã khôi phục PURCHASE_ALLOC_POST.dr_prefixes -> 156,632.';
END
ELSE PRINT 'PURCHASE_ALLOC_POST.dr_prefixes không ở trạng thái mong đợi — bỏ qua.';

PRINT 'Migration 023 DOWN hoàn tất.';
