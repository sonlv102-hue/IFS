-- ============================================================
-- Migration 023 UP — Sửa dr_prefixes của PURCHASE_ALLOC_POST
-- Phát hiện khi chạy test thật: dr_prefixes ban đầu '156,632' (migration 021) chỉ literal
-- theo ví dụ minh họa trong văn bản quyết định ("Nợ 156: phần hàng còn tồn"), KHÔNG khớp hệ
-- thống tài khoản THẬT của công ty — dòng STOCK trong PUR-INV-MIN-T01 dùng TK 152 (nguyên vật
-- liệu, vd 15211 "NVL chính cho sp vải") cho công ty dệt may này, không phải 156 (hàng hóa).
-- PURCHASE_INV_POST (migration 004b/019) đã coi 152,153,156 là các TK "tồn kho" hợp lệ cho
-- dòng STOCK — PURCHASE_ALLOC_POST (ghi tăng giá trị CÙNG các TK đó) phải nhất quán, cộng
-- thêm 632 (giá vốn). Sửa: dr_prefixes '156,632' -> '152,153,156,632'.
-- Idempotent. Kiểm tra sau: SELECT dr_prefixes FROM posting_rules WHERE event_code='PURCHASE_ALLOC_POST';
-- ============================================================

IF EXISTS (SELECT 1 FROM posting_rules WHERE event_code = 'PURCHASE_ALLOC_POST' AND dr_prefixes = '156,632')
BEGIN
  UPDATE posting_rules SET dr_prefixes = '152,153,156,632' WHERE event_code = 'PURCHASE_ALLOC_POST';
  PRINT 'Đã sửa PURCHASE_ALLOC_POST.dr_prefixes -> 152,153,156,632.';
END
ELSE PRINT 'PURCHASE_ALLOC_POST.dr_prefixes đã đúng hoặc không tồn tại — bỏ qua.';

PRINT 'Migration 023 UP hoàn tất.';
