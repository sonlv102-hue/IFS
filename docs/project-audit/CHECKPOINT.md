# Checkpoint — Rà soát & Xác nhận Quy tắc Dự án

Ngày cập nhật: 2026-07-05
Trạng thái: **Đang triển khai kế hoạch phân hệ Ngân hàng — BK-T01 DONE**

## 1. Xác nhận Quy tắc Token & Quy trình
Chúng tôi đã đọc, hiểu và cam kết tuân thủ nghiêm ngặt 15 quy tắc tiết kiệm token bắt buộc:
- Không đọc toàn bộ repository.
- Chỉ mở và sửa các file liên quan trực tiếp đến nhiệm vụ được giao.
- Không in lại toàn bộ code, chỉ dùng file list và diff.
- Giới hạn phân tích dưới 20 file mỗi lần.
- Cập nhật `docs/project-audit/CHECKPOINT.md` khi hoàn thành.
- Giới hạn phản hồi trên màn hình dưới 30 dòng.
- Không sửa code khi chỉ yêu cầu rà soát.

## 2. Kết quả kiểm kê Menu và Placeholder
- Đã lập báo cáo chi tiết tại [01-menu-placeholder-audit.md](file:///f:/MiniERP/docs/project-audit/01-menu-placeholder-audit.md).
- **Tổng số menu đã kiểm tra:** 241 mục.
- **Số chức năng DONE:** 55 mục.
- **Số chức năng PARTIAL:** 0 mục.
- **Số chức năng BROKEN:** 0 mục.
- **Số chức năng TODO:** 186 mục.

## 3. Kết quả rà soát cấu trúc Database
- Đã lập báo cáo chi tiết tại [02-database-audit.md](file:///f:/MiniERP/docs/project-audit/02-database-audit.md).
- Báo cáo chỉ ra rủi ro hệ thống thiếu Khóa chính ở 612/754 bảng gốc và thiếu Khóa ngoại vật lý trên toàn bộ cơ sở dữ liệu.

## 4. Kết quả rà soát Lõi Hạch toán Kế toán
- Đã lập báo cáo chi tiết tại [03-accounting-core-audit.md](file:///f:/MiniERP/docs/project-audit/03-accounting-core-audit.md).
- **Top 5 Lỗi Nghiêm trọng nhất phát hiện được:**
  1. **Thiếu kiểm tra khóa kỳ khi Sửa/Xóa/Post/Unpost chứng từ:** API cho phép sửa đổi dữ liệu đã khóa.
  2. **Bypass khóa kỳ đối với tài khoản Admin:** Nguy cơ phá vỡ tính toàn vẹn của số liệu.
  3. **Không kiểm soát tài khoản tổng hợp & tài khoản rác trong Voucher Service:** Cho phép hạch toán tự do vào tài khoản tổng hợp hoặc tài khoản không tồn tại.
  4. **Thiếu ràng buộc UNIQUE trên `acc_events (source_module, source_ref)`:** Nguy cơ hạch toán trùng.
  5. **Cơ chế hoàn tác bằng cách xóa trực tiếp sổ cái:** Làm mất lịch sử hạch toán.

## 5. Kết quả rà soát phân hệ Ngân hàng & Ủy nhiệm chi (ngan-hang)
- Đã lập báo cáo chi tiết tại [modules/ngan-hang.md](file:///f:/MiniERP/docs/project-audit/modules/ngan-hang.md).
- **Số chức năng kiểm tra:** 4 chức năng.
- **Số DONE:** 0 mục.
- **Số PARTIAL:** 4 mục (BANK-MASTER, BANK-UNC, Số dư ngân hàng, In mẫu UNC).
- **Số BROKEN / TODO:** 0 mục.
- **Vấn đề nghiêm trọng nhất của phân hệ:**
  1. **Thiếu hoàn toàn kịch bản test tự động:** Phân hệ chưa có file test tích hợp và kiểm thử độ chịu tải.
  2. ~~**Database Schema chưa chạy thực tế:**~~ ✅ Đã giải quyết bởi BK-T01.
  3. **Mã nguồn chưa được commit:** Dễ gây xung đột do nằm ngoài danh mục quản lý của git (untracked).

## 6. Ticket BK-T01: Chạy migration DB phân hệ Ngân hàng — ✅ DONE
- **Ngày hoàn thành:** 2026-07-05
- **Nghiệm thu:** ✅ PASS — 2026-07-05 — [Biên bản](file:///f:/MiniERP/docs/project-audit/acceptance/BK-T01.md)
- **Migration đã chạy:** `010_bank_accounts_up.sql`, `011_unc_up.sql`
- **Bảng đã tạo:** `dm_bank_accounts` (15 cột), `bank_payment_orders` (26 cột), `bank_payment_order_refs` (6 cột)
- **Permission thêm:** `bank.manage`
- **Posting rules thêm:** `UNC_PAID`, `BANK_FEE`
- **File đã tạo:**
  - `scripts/run_migration.js` — migration runner tái sử dụng
  - `src/config/testBankMigration.js` — 16 test schema
  - `src/config/testBankMigrationAcceptance.js` — 27 test nghiệm thu
- **Tổng test:** **43/43 PASS** (16 schema + 27 acceptance)

## 7. Làm sạch menu phân hệ Ngân hàng — ✅ DONE
- **Ngày:** 2026-07-05
- **Thay đổi FEATURE_REGISTRY:**
  - `bank-accounts`: `'done'` → `'partial'` (thiếu test BK-T03)
  - `bank-unc`: `'done'` → `'partial'` (thiếu test BK-T04)
- **Kết quả trạng thái menu:**
  - 2 items DONE (Báo Có BC1, Báo Nợ BN1) — không badge
  - 3 items PARTIAL (Danh mục TK NH, Ủy nhiệm chi, Số dư TK NH) — badge "Đang hoàn thiện"
  - 10 items TODO — badge "Sắp có", trang placeholder
- **File đã sửa:** `public/app.js` (FEATURE_REGISTRY, dòng 570-571)
- **File đã tạo:** `src/config/testBankMenu.js` — 50 test navigation
- **Test:** `node src/config/testBankMenu.js` — **50/50 PASS**

## 8. Rà soát Báo cáo Tài chính & Sổ kế toán TT99 — ✅ DONE
- **Ngày:** 2026-07-05
- **Tài liệu:** [report-tt99.md](file:///f:/MiniERP/docs/project-audit/modules/report-tt99.md)
- **Phạm vi:** 13 mục kiểm tra (CĐPS, Sổ cái, NKC, B01-DN, B02-DN, B03-DN, B05-DN, AR, AP, Tiền mặt/TGNH, TSCĐ, CCDC, Giá thành)
- **Kết quả:**
  - 10 lỗi nghiêm trọng P1 (thiếu chức năng bắt buộc)
  - 17 lỗi trung bình P2 (cần bổ sung/sửa)
  - 13 tickets đã lập (RPT-T01 → RPT-T13)
- **Điểm mạnh:** Engine BCTC V2 (TT99) thiết kế tốt — đọc template từ DB, không hard-code; hỗ trợ per_partner, clamp, provisional, kết chuyển ảo, đa khung pháp lý, interim
- **Điểm yếu chính:** Thiếu Excel export cho sổ kế toán, thiếu view giao diện cho B02/B03/B05, thiếu sổ chi tiết theo đối tác, thiếu các sổ phụ trợ (TSCĐ, CCDC, giá thành)

## 9. Kiểm thử Tích hợp — 4 Chu trình Nghiệp vụ — ✅ DONE
- **Ngày:** 2026-07-05
- **Tài liệu:**
  - [purchase-cycle.md](file:///f:/MiniERP/docs/project-audit/integration/purchase-cycle.md) — Chu trình Mua hàng
  - [sales-cycle.md](file:///f:/MiniERP/docs/project-audit/integration/sales-cycle.md) — Chu trình Bán hàng
  - [payroll-cycle.md](file:///f:/MiniERP/docs/project-audit/integration/payroll-cycle.md) — Chu trình Tiền lương
  - [production-cycle.md](file:///f:/MiniERP/docs/project-audit/integration/production-cycle.md) — Chu trình Sản xuất

### Kết quả tổng hợp:

| Chu trình | Bước EXISTS | Bước PARTIAL | Bước TODO | Đánh giá |
|---|---|---|---|---|
| Mua hàng (10 bước) | 3 | 3 | 4 | ⚠️ Bước 1-4 chưa triển khai |
| Bán hàng (9 bước) | 3 | 3 | 3 | ⚠️ Bước 1-3 chưa triển khai |
| Tiền lương (10 bước) | 6 | 2 | 2 | ✅ Chu trình hoàn chỉnh nhất |
| Sản xuất (10 bước) | 1 | 3 | 6 | 🔴 8/10 bước TODO |

### Phát hiện chính:
- **MiniERP là accounting-first** — GL, voucher, posting, BCTC hoạt động tốt. Các module vận hành (mua/bán/sản xuất/tồn kho) chờ Blueprint ERP dệt-may.
- **Lương là chu trình mạnh nhất** — 6/10 bước EXISTS, posting 4 event codes đầy đủ, chỉ thiếu thanh toán + phiếu lương UI + báo cáo.
- **Mua/Bán chỉ có phần thanh toán** — UNC, BN1, BC1 hoạt động; nhưng không có PO, SO, invoice, inventory.
- **Sản xuất = 39 menu placeholder** — closing engine sẵn sàng nhưng module nguồn chưa tồn tại.

## 10. Chốt tình trạng Go-Live — ⚠️ NOT READY
- **Ngày:** 2026-07-05
- **Tài liệu:** [GO-LIVE-READINESS.md](file:///f:/MiniERP/docs/project-audit/GO-LIVE-READINESS.md)
- **Kết luận:** **NOT READY** — 3 lỗi P0 trong lõi hạch toán (khóa kỳ vô hiệu, admin bypass, TK tổng hợp không validate)
- **Lỗi P0:** 3 | **Lỗi P1:** 17 | **DONE chưa nghiệm thu:** 16/17
- **Ước lượng đến PILOT READY:** ~6.5 ngày (sửa P0 + nghiệm thu voucher + BCTC)
- **Ước lượng đến PRODUCTION READY:** ~22.5 ngày tổng
