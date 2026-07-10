# Checkpoint — Rà soát & Xác nhận Quy tắc Dự án

Ngày cập nhật: 2026-07-10 (Checkpoint 50 — AUTH-T03 DONE: authenticateToken() tra users.status mọi request, khóa tài khoản có hiệu lực ngay, không cần chờ token hết hạn hay login lại)
Trạng thái: **⚠️ PILOT READY — P0 đã sửa (0 còn lại) · P1: 0 việc code còn lại (AUTH-T02 chờ quyết định), PAY-SLIP-T01 DONE, AUTH-T03 DONE · P2: 0 còn lại · quyết định 2026-07-08 đã mở khóa 4 ticket — PUR-INV-MIN-T01 + PUR-ALLOC-T01 + SALE-DISC-T01 + SALE-QUOTE-T01 ĐỀU DONE, ar-invoice/SALES-INV-T01 DONE (Playwright), DB-FIELD-WIDTH-T01 DONE (migration 026), DOC-TEST-COUNT-AUDIT-T01 DONE (dọn tài liệu) · Giai đoạn 1 lõi kế toán: 5/5 ticket DONE; nền tảng tài khoản TT99: IFS-TT99-ACCOUNT-FOUNDATION-T01 DONE (migration 030); Công nợ AR/AP Phase 1 (Tuổi nợ + Dự phòng): DONE (migration 031) · Còn lại: AUTH-T02 (chờ quyết định), DB-DATE-NULL-T01 (chờ kế toán trưởng), Blueprint-gated (chờ khảo sát NPL), exception-center/rpt-notes/payroll-report/tool-disposal (chưa kiểm chứng Playwright) · Migration cao nhất: 031 (không đổi — ticket này không đụng schema)**

**Tài liệu chính:**

- [ACTIVE-BACKLOG.md](file:///f:/MiniERP/docs/project-audit/ACTIVE-BACKLOG.md) — backlog đang hoạt động
- [NAVIGATION-MATRIX.md](file:///f:/MiniERP/docs/project-audit/NAVIGATION-MATRIX.md) — ma trận điều hướng 247 menu item
- [MIGRATION-REGISTRY.md](file:///f:/MiniERP/docs/database/MIGRATION-REGISTRY.md) — registry migration đầy đủ
- [07-implementation-plan.md](file:///f:/MiniERP/docs/project-audit/07-implementation-plan.md) — kế hoạch đồng bộ với source
- [GO-LIVE-READINESS.md](file:///f:/MiniERP/docs/project-audit/GO-LIVE-READINESS.md) — đánh giá sẵn sàng vận hành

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

### Kết quả tổng hợp

| Chu trình | Bước EXISTS | Bước PARTIAL | Bước TODO | Đánh giá |
| --- | --- | --- | --- | --- |
| Mua hàng (10 bước) | 3 | 3 | 4 | ⚠️ Bước 1-4 chưa triển khai |
| Bán hàng (9 bước) | 3 | 3 | 3 | ⚠️ Bước 1-3 chưa triển khai |
| Tiền lương (10 bước) | 6 | 2 | 2 | ✅ Chu trình hoàn chỉnh nhất |
| Sản xuất (10 bước) | 1 | 3 | 6 | 🔴 8/10 bước TODO |

### Phát hiện chính

- **MiniERP là accounting-first** — GL, voucher, posting, BCTC hoạt động tốt. Các module vận hành (mua/bán/sản xuất/tồn kho) chờ Blueprint ERP dệt-may.
- **Lương là chu trình mạnh nhất** — 6/10 bước EXISTS, posting 4 event codes đầy đủ, chỉ thiếu thanh toán + phiếu lương UI + báo cáo.
- **Mua/Bán chỉ có phần thanh toán** — UNC, BN1, BC1 hoạt động; nhưng không có PO, SO, invoice, inventory.
- **Sản xuất = 39 menu placeholder** — closing engine sẵn sàng nhưng module nguồn chưa tồn tại.

## 10. Chốt tình trạng Go-Live — ⚠️ PILOT READY

- **Ngày cập nhật:** 2026-07-05 (lần 2)
- **Tài liệu:** [GO-LIVE-READINESS.md](file:///f:/MiniERP/docs/project-audit/GO-LIVE-READINESS.md) · [CORE-P0-FIX.md](file:///f:/MiniERP/docs/project-audit/acceptance/CORE-P0-FIX.md)
- **Kết luận:** **PILOT READY** — 3 lỗi P0 đã sửa và nghiệm thu (26/26 test PASS)
- **Lỗi P0:** ~~3~~ **0** (DONE) | **Lỗi P1:** 17 còn lại | **DONE chưa nghiệm thu:** 16/17
- **Ước lượng đến PRODUCTION READY:** ~20 ngày (P1 + nghiệm thu voucher + BCTC)

### P0 fixes — DONE 2026-07-05

| Lỗi | Trạng thái | File sửa |
| --- | --- | --- |
| P0-01: Period Lock vô hiệu (update/delete/unpost) | ✅ VERIFIED | `voucherController.js` (code đã đúng, đã có test chứng minh) |
| P0-02: Admin bypass khóa kỳ | ✅ VERIFIED | `voucherController.js` (không có bypass, test xác nhận) |
| P0-03: Thiếu validate TK inactive | ✅ FIXED | `src/services/postingEngine.js` — thêm check `dmtk.status='0'` |
| acc_events UNIQUE | ✅ DONE | Migration 012 đã chạy — `UX_acc_events_active_source` |

## 11. Nghiệm thu độc lập commit `38e2098` — ✅ CORE-P0 PASS (sau khi sửa bổ sung)

- **Ngày:** 2026-07-05
- **Tài liệu:** [COMMIT-38e2098-INDEPENDENT-REVIEW.md](file:///f:/MiniERP/docs/project-audit/acceptance/COMMIT-38e2098-INDEPENDENT-REVIEW.md)
- **Phương pháp:** Đọc trực tiếp diff commit, chạy `npm test` thật (10 bộ, exit code 0, tổng 105
  assertion có đếm số + 115 dòng ✅ trong log), truy vấn trực tiếp `MinERP_DEV` (kể cả 1 transaction
  thử nghiệm tự rollback để tái hiện lỗi) — không suy diễn từ báo cáo của phiên trước.
- **Kết luận:** 7/10 lỗi PASS có bằng chứng thực nghiệm (Period Lock, FX Revalue, Batch Post,
  Reconcile). 3/10 cần đính chính:
  - **Lỗi 4 (acc_events UNIQUE): CONDITIONAL, không PASS vô điều kiện** — đã **tái hiện thực nghiệm**
    một regression thật: business key thiếu `ma_dvcs` trong khi `FixedAssetService.postPeriod` /
    `ToolService.postPeriod` chủ đích ghi nhiều event cùng `source_ref` cho các chi nhánh khác nhau
    trong cùng 1 transaction — sẽ rollback toàn bộ khi có ≥ 2 chi nhánh phát sinh cùng kỳ.
  - **Lỗi 5: MITIGATED**, không phải đã xử lý xong — `ct00history` thiếu `user_id` thật (chỉ có
    `HOST_NAME()`) và không có cột lý do hủy ghi sổ cho nhóm PK1/PT1/PC1/BC1/BN1.
  - **Phát hiện phụ:** một bút toán thật vào TK tổng hợp `152` (`stt_rec=APK10079281`) là dữ liệu
    rác sót lại từ lúc gỡ bug (test cleanup không kiểm tra kết quả), vẫn đang **active** trong
    `ct00`/`ph11` — cần dọn qua đúng quy trình unpost → delete.
- **Lưu ý quan trọng:** tại thời điểm nghiệm thu, working tree có thay đổi **chưa commit** của một
  phiên thứ ba (`src/services/postingEngine.js`, `src/config/testP0Fixes.js`,
  `docs/project-audit/acceptance/CORE-P0-FIX.md`, và phần mục 10 ở trên của chính file này) — phiên
  đó đã tự phát hiện đúng rủi ro `ma_dvcs` nhưng xếp "Thấp"; báo cáo nghiệm thu độc lập này tái hiện
  được và đánh giá mức độ cao hơn. Không sửa đè lên các thay đổi chưa commit đó.
- **Cập nhật 2026-07-05 (sau khi người phụ trách duyệt sửa cả 3 việc):** đã sửa `source_ref`
  FA/Tool (nhúng `ma_dvcs`), dọn dữ liệu hỏng `stt_rec=APK10079281`, và thêm migration 013
  (`ct00history.unposted_by`/`unpost_reason`). `npm test` lại 10 bộ — PASS, exit code 0. Chi tiết
  đầy đủ ở phần "Phụ lục" cuối `acceptance/COMMIT-38e2098-INDEPENDENT-REVIEW.md`.

## 12. Sửa kiến trúc Navigation (Menu/Route/View/Tab) — ✅ DONE (kiến trúc + TSCĐ/CCDC)

- **Ngày:** 2026-07-06
- **Tài liệu:** [NAVIGATION-MATRIX.md](file:///f:/MiniERP/docs/project-audit/NAVIGATION-MATRIX.md),
  [acceptance/NAVIGATION-ARCHITECTURE-FIX.md](file:///f:/MiniERP/docs/project-audit/acceptance/NAVIGATION-ARCHITECTURE-FIX.md),
  [acceptance/FIXED-ASSETS-NAVIGATION.md](file:///f:/MiniERP/docs/project-audit/acceptance/FIXED-ASSETS-NAVIGATION.md),
  [decisions/2026-07-06_fa-ccdc-movement-history-api.md](file:///f:/MiniERP/docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md) (CHỜ DUYỆT)
- **Nguyên nhân gốc:** `MENU_CONFIG.tabTarget` dùng chung làm cả khoá active lẫn khoá dispatch nội dung
  → 7 menu con TSCĐ (và tương tự 8 menu con CCDC) cùng `tabTarget` thì cùng mở 1 view và cùng active.
  Không có URL routing thật (F5 luôn về dashboard).
- **Đã sửa (áp dụng toàn hệ thống, 247/247 menu item):** tách `public/navigationConfig.js` làm nguồn
  cấu hình duy nhất (`NAVIGATION_REGISTRY` — 1 route/view/mode riêng mỗi menu id), routing thật bằng
  History API (pushState/popstate), active-state theo `item.id` (luôn đúng 1 mục sáng), sửa 3 cặp `id`
  trùng nhau (trial-balance/general-journal/cash-ledger ở nhóm Báo cáo).
- **Đã sửa triệt để (nội dung riêng biệt):** 7 màn hình Tài sản cố định + 8 màn hình CCDC (mở rộng
  phạm vi sang CCDC theo quyết định người phụ trách — cùng lỗi gốc, dùng chung hàm
  `renderSubledgerView`, chi phí sửa thêm thấp).
- **Lỗi phát sinh trong lúc sửa và đã tự phát hiện + sửa ngay:** đường dẫn tương đối `app.js`/`style.css`
  trong `index.html` gãy khi F5 ở URL sâu (browser phân giải sai gốc) — đã đổi sang đường dẫn tuyệt đối.
  Phát hiện qua kiểm thử Playwright thật (headless Chromium, cài tạm không đưa vào dependencies).
- **Test:** `npm test` (12 bộ cũ + 3 bộ mới `testNavigationRegistry`/`testFixedAssetsNavigation`/
  `testCcdcNavigation`) PASS, exit code 0. Playwright: 26/26 checks PASS, 0 console error.
- **Chưa xử lý (đúng phạm vi đã thống nhất, đã ghi backlog):** 16 menu item ở 4 nhóm (Tiền lương 6,
  BHXH 4, Quỹ tiền mặt 2, Ngân hàng 2) vẫn dùng chung 1 view cho nhiều chức năng khác nhau — route/
  active-state đã đúng, nội dung chưa tách. Xem `NAVIGATION-MATRIX.md` mục 4 và `ACTIVE-BACKLOG.md`.

## 13. NAV-T04 — Sửa 4 view loader khai báo sai scope (crash khi mở) — ✅ DONE

- **Ngày:** 2026-07-06
- **Tài liệu:** [acceptance/NAV-T04-VIEW-SCOPE-FIX.md](file:///f:/MiniERP/docs/project-audit/acceptance/NAV-T04-VIEW-SCOPE-FIX.md)
- **Nguyên nhân gốc:** `loadApprovalPendingView`, `loadUnpostedVouchersView`, `loadPayAdjView`,
  `loadPaySlipView` được khai báo SAU dấu đóng closure `document.addEventListener('DOMContentLoaded', ...)`
  trong `public/app.js` — khi chạy, các hàm này tham chiếu `tabContent`/`apiCall`/`showToast`/`menuNav`
  vốn chỉ tồn tại trong scope closure (lexical scoping theo nơi khai báo, không phải nơi gọi) →
  `ReferenceError`. `showToast` còn chưa từng được định nghĩa ở bất kỳ đâu trong file (39 lệnh gọi
  trên toàn app.js, không riêng 4 hàm này).
- **Đã sửa:** di chuyển cả 4 hàm vào trong closure; thêm hàm `showToast()` (tiện ích UI nhỏ, không
  phải API mới); sửa `menuNav.setActive(...)` (biến không tồn tại) → `MenuManager.setActive(...)`;
  sửa 3 chỗ truyền menu id không hợp lệ (`'bank-unc'`, `tab:'cash'`, `tab:'bank'` — không phải id
  leaf thật) → `'bank-transfer-order'`, `'cash-payment'`, `'bank-credit'`.
- **Chuẩn hoá:** thêm `VIEW_LOADERS` (registry nhỏ, chỉ 4 entry — không refactor 35 nhánh còn lại của
  `renderViewContent`) + `SHOW_DEVELOPMENT_FEATURES` (cờ cấu hình, mặc định `true` để giữ nguyên hành
  vi hiện tại của toàn bộ 247 menu) + `isMenuVisible()` dùng chung trong `navigationConfig.js`.
- **Feature status sau khi kiểm chứng thật (Playwright):** `pending-vouchers`/`unposted-vouchers` giữ
  `done` (nay thật sự đúng — có dữ liệu thật, 13 chứng từ chưa ghi sổ hiển thị đúng).
  `payroll-adjustment`/`payroll-slip` hạ xuống `partial` (đã cập nhật `NAVIGATION-MATRIX.md`) — mở
  đúng, không crash, nhưng chưa xác nhận được luồng tạo mới đầu-cuối (test tạo điều chỉnh công thật
  qua UI trả lỗi validate nghiệp vụ có sẵn, không phải lỗi kỹ thuật của NAV-T04) — không tự đánh DONE
  chỉ vì mở được, đúng yêu cầu của ticket.
- **Phát hiện phụ (ghi backlog NAV-T05, không sửa — ngoài phạm vi):** race condition — fetch dashboard
  chậm có thể ghi đè nội dung view mới nếu người dùng chuyển tab trước khi dashboard tải xong.
- **Test:** `testNavT04ViewLoaders.js` (31/31 PASS, phủ đủ 12 yêu cầu kiểm thử của ticket) + `npm test`
  toàn bộ (16 bộ) PASS, exit code 0. Playwright thật: 10/10 checks (bao gồm F5, Back, Forward) PASS,
  0 console error — kể cả khi cố tình test race condition NAV-T05 để xác nhận nó không liên quan.

## 14. Triển khai API lịch sử điều chuyển/nhập đầu kỳ TSCĐ & CCDC — ✅ DONE

- **Ngày:** 2026-07-06
- **Tài liệu:** [decisions/2026-07-06_fa-ccdc-movement-history-api.md](file:///f:/MiniERP/docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md)
  (nay đã duyệt + triển khai),
  [acceptance/FA-CCDC-MOVEMENT-HISTORY-API.md](file:///f:/MiniERP/docs/project-audit/acceptance/FA-CCDC-MOVEMENT-HISTORY-API.md)
- **Bối cảnh:** người phụ trách dự án cấp quyền sửa/bổ sung database có điều kiện (migration bắt buộc,
  bảo vệ dữ liệu hiện hữu, không phá hủy ngoài phê duyệt riêng) cho đúng 1 ticket: đề xuất API lịch sử
  đã lập trước đó. Đã khảo sát lại schema thật trên `MinERP_DEV` trước khi code — xác nhận **không cần
  migration** (bảng `fa_movements`/`tool_movements`/`audit_logs` đã đủ cột từ trước).
- **Đã thêm 4 API đọc** (permission `assets.view`, không ghi dữ liệu):
  `GET /api/v1/fa/assets/:id/movements`, `GET /api/v1/fa/assets/import-history`,
  `GET /api/v1/tools/:id/movements`, `GET /api/v1/tools/import-history`.
- **Frontend:** màn "Nhập số dư đầu kỳ" hiện bảng lịch sử import; modal nghiệp vụ (Điều chuyển/Tạm
  dừng, Thanh lý, Báo hỏng-mất) hiện lịch sử lọc đúng theo loại nghiệp vụ của màn hình đang mở.
- **Feature status nâng lên `done`:** `fa-opening`, `fa-transfer`, `tool-opening`, `tool-transfer`,
  `tool-broken` (5/8 màn hình từng `partial`).
- **Phát hiện phụ, ghi ticket `NAV-T06` (không sửa — ngoài phạm vi):** modal Thanh lý (`fa-disposal`/
  `tool-disposal`) thiếu ô nhập giá bán/chi phí thanh lý dù cột `disposal_proceeds`/`disposal_cost`
  đã có sẵn và được backend đọc — 2 màn này giữ `partial`.
- **Test:** `testMovementHistoryApi.js` (32/32 PASS, đối chiếu đúng số dòng thật: 6 `fa_movements`,
  2 `tool_movements`) + `npm test` toàn bộ 17 bộ PASS, exit code 0. Playwright thật: 9/9 checks PASS,
  0 console error (lịch sử hiển thị đúng trong cả màn nhập đầu kỳ lẫn modal nghiệp vụ); hồi quy
  FA/CCDC (26/26) và NAV-T04 (10/10) vẫn PASS.

## 15. NAV-T03 — Mapping menu/route/voucherType Tiền mặt & Ngân hàng — ✅ DONE

- **Ngày:** 2026-07-06
- **Tài liệu:** [acceptance/NAV-T03-VOUCHER-TYPE-MAPPING.md](file:///f:/MiniERP/docs/project-audit/acceptance/NAV-T03-VOUCHER-TYPE-MAPPING.md)
- **Nguyên nhân gốc phát hiện (3 lỗi, không phải 1 như mô tả ban đầu trong ACTIVE-BACKLOG.md):**
  1. **Crash gốc (frontend):** `renderViewContent()` gọi `getTypeName(voucherType)` — hàm này **chưa
     từng tồn tại** trong `public/app.js` (chỉ có `getVoucherName()` khai báo ở dòng ~4706 làm đúng việc
     này). Mọi lượt click vào Phiếu thu/Phiếu chi/Báo Có/Báo Nợ/Phiếu kế toán đều ném `ReferenceError`
     ngay tại dòng này — dừng lại trước khi gọi `loadVouchersView()` — URL đổi đúng nhưng nội dung/
     heading vẫn giữ nguyên màn hình cũ (thường là dashboard), lỗi chỉ thấy qua console.
  2. **F5/Back/Forward hiển thị nhầm loại chứng từ (frontend):** `voucherType` chỉ tồn tại trong
     `MENU_CONFIG` item, không có trong `NAVIGATION_REGISTRY` — nguồn mà `activateFromLocation()`
     (F5) và `popstate` handler (Back/Forward) tra cứu. Cả hai đường này không truyền được
     `voucherType`, rơi vào "defaults" cứng trong `renderViewContent()` (`cash→PC1`, `bank→BN1`) —
     F5 tại `/cash/cash-receipt` (Phiếu thu) từng hiển thị nhầm Phiếu chi.
  3. **Lỗ hổng phân quyền (backend):** `requireVoucherPermission()` (`src/middlewares/authMiddleware.js`)
     so khớp `type === 'PK1'` phân biệt hoa/thường (không giống `getHeaderTableName()` vốn có
     `.toUpperCase()`); type không khớp (vd chữ thường `pk1`, chuỗi lạ) khiến `requiredPerm` rỗng và
     **request lọt qua kiểm tra quyền hoàn toàn**. Xác nhận bằng vai trò `treasurer` (`thuquy`, không có
     bất kỳ quyền `jv.*` nào) — trước khi sửa, `GET /vouchers/pk1` trả về 200; sau khi sửa, trả 403.
- **Đã sửa (thuần code, không migration):**
  - `public/app.js`: `getTypeName` → `getVoucherName` (đúng hàm đã có sẵn).
  - `public/navigationConfig.js`: `NAVIGATION_REGISTRY` mang chính `voucherType` (sinh từ
    `MENU_CONFIG.item.voucherType`) — route quyết định loại chứng từ, không phải lượt click.
  - `public/app.js`: `navigateTo()`/`popstate` đọc `entry.voucherType`; bỏ "defaults" âm thầm trong
    `renderViewContent()`, thay bằng lỗi tường minh (console.error + alert) nếu thiếu/sai.
  - `src/middlewares/authMiddleware.js`: `requireVoucherPermission()` chuẩn hoá `.toUpperCase()` và từ
    chối 400 rõ ràng khi `type` ngoài whitelist PK1/PT1/PC1/BC1/BN1 (trước đây lọt qua im lặng).
- **Test:** `testNavT03VoucherTypeMapping.js` mới (41/41 PASS — registry mapping, lọc đúng loại chứng
  từ, whitelist/permission kể cả ca tái hiện lỗ hổng, luồng tạo mới PT1 lưu đúng `ma_ct`, dọn dẹp dữ
  liệu test) + `npm test` toàn bộ 18 bộ PASS, exit code 0. Playwright thật: 18/18 checks PASS, 0 console
  error (click, F5, Back/Forward cho cash-receipt/cash-payment/bank-credit/bank-debit + hồi quy jv/
  accounts/dashboard/bank-transfer-order).

## 16. AUTH-T01 — Rà soát fail-open trong phân quyền backend — ✅ DONE

- **Ngày:** 2026-07-06
- **Tài liệu:** [SECURITY-PERMISSION-MATRIX.md](file:///f:/MiniERP/docs/project-audit/SECURITY-PERMISSION-MATRIX.md),
  [acceptance/AUTH-T01-PERMISSION-FAIL-CLOSED.md](file:///f:/MiniERP/docs/project-audit/acceptance/AUTH-T01-PERMISSION-FAIL-CLOSED.md)
- **Bối cảnh:** sau khi NAV-T03 phát hiện `requireVoucherPermission()` fail-open (so khớp voucherType
  phân biệt hoa/thường), rà soát toàn bộ middleware xác thực/phân quyền để tìm mẫu lỗi tương tự. Xác
  nhận `src/middlewares/authMiddleware.js` là **middleware phân quyền duy nhất** trong repo (grep toàn
  bộ `src/`); `authenticateToken` và `requirePermission` fail-closed đúng chuẩn; `requireVoucherPermission`
  đã sửa từ trước, xác nhận lại không còn lỗ hổng.
- **2 phát hiện mới, cả hai đã sửa (không migration):**
  1. **MISSING_GUARD (P0):** `GET /api/v1/print/:type/:id` chỉ có `authenticateToken`, thiếu
     `requireVoucherPermission` — bất kỳ user đã đăng nhập nào (bất kể role) xem được toàn bộ nội dung
     tài chính của MỌI loại chứng từ qua HTML in. Xác nhận thật: `treasurer` (không có `jv.view`) bị
     chặn 403 ở API JSON nhưng lấy được 200 + nội dung đầy đủ ở route in trước khi sửa. Đã thêm
     `requireVoucherPermission('view')` vào route.
  2. **Thiếu kiểm tra khóa tài khoản khi refresh token (P1):** `refreshMe()` (`GET /auth/me`, gọi ở mọi
     lần khởi động app) không tra `users.status` — JWT cũ của user vừa bị khóa vẫn refresh được bình
     thường (do JWT stateless, `authenticateToken` không tra DB). Xác nhận thật: khóa tài khoản
     `thuquy` giữa phiên, token cũ vẫn refresh 200 trước khi sửa. Đã thêm kiểm tra `status !== '1'` →
     403 `USER_INACTIVE` vào đầu `refreshMe()`.
- **Ma trận route–permission đầy đủ:** ~110 route, 1 MISSING_GUARD (đã sửa), 0 FAIL_OPEN/CASE_BYPASS
  còn tồn đọng, 4 route "reference data" (serials/branches/exchange-rates-current/periods-check) cố ý
  không gắn permission — đã ghi chú rõ lý do, không phải sơ suất.
- **Phát hiện phụ, ghi ticket riêng (không sửa — đổi kiến trúc lớn, cần quyết định thiết kế):**
  `AUTH-T02` (P1) — không có scope theo `ma_dvcs`/chi nhánh trong toàn bộ mô hình phân quyền;
  `AUTH-T03` (P2, PARTIAL) — JWT không có revocation tức thời cho mọi request (đã giảm thiểu một phần
  qua fix #2 ở trên, chưa triệt để).
- **Test:** `testAuthT01PermissionFailClosed.js` mới (33/33 PASS — dùng API thật + role thật `admin`/
  `treasurer`, không mock middleware; bao phủ 401/403/200 theo 8 module ưu tiên, 2 ca tái hiện lỗ hổng
  đã sửa, dọn dẹp trạng thái khóa trong khối `finally`) + `npm test` toàn bộ 19 bộ PASS, exit code 0.
  [Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "20 bộ", số thật git-verified qua
  commit `dd124aa` = 19.]

## 17. Đồng bộ tài liệu kế hoạch với source thực tế (09-fix-completion-plan.md T6-T11) — ✅ DONE

- **Ngày:** 2026-07-06
- **Bối cảnh:** rà soát `07-implementation-plan.md` theo yêu cầu "đọc lại xem còn gì chưa làm" phát
  hiện 3 tài liệu kế hoạch (`07-implementation-plan.md`, `ACTIVE-BACKLOG.md`,
  `docs/database/MIGRATION-REGISTRY.md`) không phản ánh 6 commit gần nhất (`c00777b`…`2abb12d`) —
  nhiều ticket đã DONE trong code nhưng doc vẫn ghi TODO/PARTIAL/BLOCKED.
- **Đối chiếu code thực tế (grep + đọc trực tiếp), không suy diễn từ commit message:**
  - `RPT-SoCN-T01`/`T02` (sổ chi tiết công nợ 131/331): **DONE** — `GET /api/v1/reports/ar-ap-ledger`
    (`reportController.getArApLedger`) + UI `loadArApLedgerView()` wire cho cả AR/AP.
  - `PAY-ADJ-T01`/`PAY-SLIP-T01`: UI **đã có** (`loadPayAdjView`/`loadPaySlipView`), không còn
    "API-only" như doc cũ ghi — nhưng `FEATURE_REGISTRY` tự đánh `partial` vì test phát hiện lỗi
    validate khi tạo điều chỉnh công thật qua UI, và phiếu lương chỉ xác nhận được trạng thái rỗng.
  - `BK-STMT-T01`/`BK-RECON-T01`: backend **DONE** — migration 014/015 đã chạy trên `MinERP_DEV`
    (bảng `bank_statements`/`bank_statement_lines`/`bank_import_profiles`/`bank_recon_links`), đủ
    route + controller (`bankStmtController.js`/`bankReconController.js`). **Nhưng UI hoàn toàn
    chưa wire** — menu `bank-statement-import`/`bank-reconcile` chỉ là nhãn trong `MENU_CONFIG`,
    không có entry trong `NAVIGATION_REGISTRY`/`FEATURE_REGISTRY`, không có loader trong `app.js`.
    Hạ từ TODO/BLOCKED xuống đúng thực chất: **PARTIAL**.
  - `RPT-B02-T01`/`RPT-B03-T01` (view riêng B02/B03): phát hiện thêm — doc backlog vẫn ghi TODO
    nhưng `08-acceptance-results.md` (đợt trước) đã ghi DONE và code xác nhận đúng
    (`loadBctcB02View`/`loadBctcB03View`, `FEATURE_REGISTRY` = done) — doc kế hoạch chưa từng đồng bộ
    theo. Đã sửa.
  - `ACC-DATA-T01`, `ACC-015-T01`, `INFRA-T01`, `ACC-P1-T03`: xác nhận đã DONE từ trước, chỉ chưa
    được xóa khỏi `ACTIVE-BACKLOG.md`.
- **Đã cập nhật:**
  - `docs/project-audit/07-implementation-plan.md` — sửa trạng thái 2C/2D (BANK-STMT/RECON), 2F
    (AR/AP), Giai đoạn 5 (PAY-ADJ/SLIP), Giai đoạn 6 (RPT-B02/B03/SoCN-KH/NCC), ghi chú NAV-FA-CCDC
    (decision đã duyệt, không còn "chờ duyệt"), G1-05 (testP0Fixes đã trong npm test), BK-T04
    (test đã đủ, chỉ thiếu biên bản).
  - `docs/project-audit/ACTIVE-BACKLOG.md` — xóa ticket đã DONE (ACC-DATA-T01, ACC-015-T01,
    INFRA-T01, ACC-P1-T03, RPT-SoCN-T01/T02, RPT-B02-T01/RPT-B03-T01); sửa BK-STMT-T01/BK-RECON-T01
    → PARTIAL (không còn BLOCKED); sửa PAY-ADJ-T01 → PARTIAL; cập nhật top-5 ưu tiên.
  - `docs/database/MIGRATION-REGISTRY.md` — thêm 3 dòng registry cho migration 013/014/015 (thực tế
    013 = audit trail unpost, không phải kế hoạch cũ dự kiến 013=BANK-STMT); xóa mục "còn trống"
    013-015 đã dùng.
- **Không đổi:** không sửa code/schema/dữ liệu trong đợt này — thuần cập nhật tài liệu theo bằng
  chứng đã xác minh trực tiếp trong source.
- **Việc thật sự còn lại (không đổi so với trước):** BK-STMT/BK-RECON UI, PAY-ADJ validate bug,
  BK-T04 biên bản, NAV-T01/T02/T05/T06, AUTH-T02/T03, RPT-B05/BCGT, PAY-PAYMENT/REPORT/import, TNCN,
  G1-04/G1-06, DB-AUDIT-T01, Giai đoạn 4 (Mua/Bán/Kho/Sản xuất — BLOCKED chờ blueprint), UAT, HDSD.

## 18. BK-T04 — Nghiệm thu tích hợp UNC đầy đủ 6 trạng thái — ✅ DONE

- **Ngày:** 2026-07-06
- **Tài liệu:** [acceptance/BK-T04.md](file:///f:/MiniERP/docs/project-audit/acceptance/BK-T04.md)
- **Bối cảnh:** test đã đủ từ trước (`testBankUncWorkflow.js` 16 bước + `testBankUncWorkflowExtended.js`
  24 case), chỉ thiếu biên bản nghiệm thu chính thức. Không viết thêm code/test.
- **Đã làm:** chạy lại cả 2 file test (server thật, DB MinERP_DEV) để xác nhận không có regression
  trước khi lập biên bản — cả hai PASS 100%. Viết `acceptance/BK-T04.md` theo đúng mẫu `BK-T01.md`,
  ánh xạ 13 tiêu chí nghiệm thu vào các bước/case cụ thể của 2 file test.
- **Test:** `testBankUncWorkflow.js` PASS (16/16 bước) + `testBankUncWorkflowExtended.js` 24/24 PASS.
- **Cập nhật:** đóng ticket BK-T04 trong `ACTIVE-BACKLOG.md`, cập nhật top-5 ưu tiên.

## 19. NAV-T01 + NAV-T02 — Tách màn hình Tiền lương (6) + BHXH & Công đoàn (4) — ✅ DONE

- **Ngày:** 2026-07-06
- **Tài liệu:** [acceptance/PAYROLL-INSURANCE-NAVIGATION.md](file:///f:/MiniERP/docs/project-audit/acceptance/PAYROLL-INSURANCE-NAVIGATION.md)
- **Nguyên nhân gốc:** cùng lỗi kiến trúc đã sửa cho TSCĐ/CCDC — 6 menu Tiền lương và 4 menu BHXH
  dùng chung `tabTarget`, `NAVIGATION_REGISTRY` sinh `mode: null` cho tất cả, `loadPayrollView()`/
  `loadInsuranceView()` gọi không tham số nên luôn mở đúng 1 subtab mặc định bất kể menu nào được bấm.
- **Cách tiếp cận khác TSCĐ/CCDC:** không viết lại logic hiển thị — Tiền lương/BHXH đã có 3 section
  nội bộ hoạt động tốt (subtab tự viết tay). Chỉ thêm tham số `mode` để mỗi menu id mở đúng route,
  tiêu đề/mô tả riêng, và mặc định vào đúng section liên quan nhất (`PAYROLL_MODE_META`/
  `INSURANCE_MODE_META` trong `app.js`, tương tự `FA_MODE_META`). Riêng `payroll-import` ("Nhập dữ
  liệu chấm công") tự động mở modal nhập bảng công khi vào màn hình — tách hàm `openAttImportModal()`
  ra khỏi closure inline để dùng lại được cho cả nút bấm lẫn auto-mở.
- **Đã sửa:** `public/navigationConfig.js` (`PAYROLL_MODE_OVERRIDES`/`INSURANCE_MODE_OVERRIDES`),
  `public/app.js` (`loadPayrollView(mode)`/`loadInsuranceView(mode)`, `renderViewContent()` không còn
  hardcode tiêu đề cho 'payroll'/'insurance').
- **Test:** `testPayrollNavigation.js` (41/41 PASS, mới) + `testInsuranceNavigation.js` (27/27 PASS,
  mới) + `npm test` toàn bộ 21 bộ PASS, exit code 0. `node --check` xác nhận cú pháp hợp lệ cho cả 2
  file sửa. [Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "22 bộ", số thật
  git-verified qua commit `caf2a00` = 21.]
- **Giới hạn:** Playwright không có sẵn trong môi trường thực hiện đợt này (khác các đợt TSCĐ/CCDC/
  NAV-T03/NAV-T04 trước) — **chưa** kiểm chứng bằng click thật qua trình duyệt (URL/heading/F5/Back-
  Forward/console error). Chỉ xác nhận bằng test cấu trúc Node + syntax check + server phục vụ file
  tĩnh bình thường (HTTP 200). Khuyến nghị cài Playwright tạm thời để xác nhận đầy đủ trước khi coi
  là nghiệm thu người dùng cuối.
- **Cập nhật:** đóng ticket NAV-T01, NAV-T02 trong `ACTIVE-BACKLOG.md`; 10 dòng trong
  `NAVIGATION-MATRIX.md` chuyển từ `SHARED_VIEW_DEFERRED` → `VALID` (12 → 2 còn lại: chỉ ar-customers/
  ap-vendors); cập nhật top-5 ưu tiên.

## 20. PAY-ADJ-T01 — Điều tra lỗi validate tạo điều chỉnh công — ✅ DONE (không phải bug)

- **Ngày:** 2026-07-07
- **Tài liệu:** [acceptance/PAY-ADJ-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/PAY-ADJ-T01.md)
- **Bối cảnh:** NAV-T04 từng ghi nhận test tạo điều chỉnh công thật qua UI bị từ chối với lỗi
  "nhân viên không tồn tại hoặc đã nghỉ", giữ `payroll-adjustment` ở `partial`.
- **Điều tra:** truy vấn trực tiếp `GET /api/v1/hr/employees` trên MinERP_DEV xác nhận **toàn bộ 9
  nhân viên mẫu đều `status='0'` (nghỉ việc)** — không phải lỗi code, `createAdjustment()` đang từ
  chối đúng theo nghiệp vụ (không gắn điều chỉnh công cho người đã nghỉ). Phát hiện phụ: form "Mã
  nhân viên" là ô nhập tự do (không phải dropdown từ danh sách thật) — mời gọi đúng loại lỗi này
  nhưng không phải bug kỹ thuật; và `createAdjustment()` thiếu `RTRIM()` khi tra `emp_code` (không
  gây lỗi thực tế vì cột là `VARCHAR` không padding, nhưng đã thêm cho nhất quán phòng thủ).
- **Xác nhận bằng test thật:** `testPayrollAdjustment.js` (14 test case, mới) — Case 1: xác nhận
  validation từ chối đúng nhân viên `status='0'` có sẵn; Case 2: tạo 1 nhân viên test `status='1'`
  qua API import, thực hiện đủ luồng tạo/liệt kê/sửa/xóa điều chỉnh công — tất cả PASS; dọn dẹp đưa
  nhân viên test về lại `status='0'` qua API chính thức (`PUT /hr/employees/:id/status`), không sửa
  DB trực tiếp.
- **Đã sửa:** `FEATURE_REGISTRY['payroll-adjustment']`: `partial` → `done` (xác nhận mới, độc lập,
  bằng dữ liệu thật — không vi phạm rule "không đánh DONE chỉ vì mở được" của NAV-T04). Cập nhật
  `testNavT04ViewLoaders.js` theo trạng thái mới.
- **Test:** `testPayrollAdjustment.js` 14/14 PASS + `npm test` toàn bộ 22 bộ PASS, exit code 0.
  [Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "23 bộ", số thật git-verified qua
  commit `c471a0e` = 22.]
- **Cập nhật:** đóng ticket PAY-ADJ-T01 trong `ACTIVE-BACKLOG.md`, cập nhật top-5 ưu tiên.

## 21. BK-STMT-T01 + BK-RECON-T01 — UI nhập sao kê & đối chiếu ngân hàng — ✅ DONE

- **Ngày:** 2026-07-07
- **Tài liệu:** [acceptance/BK-STMT-RECON-UI.md](file:///f:/MiniERP/docs/project-audit/acceptance/BK-STMT-RECON-UI.md)
- **Bối cảnh:** backend (migration 014/015, `bankStmtController.js`/`bankReconController.js`) đã DONE
  từ đợt trước, nhưng 2 menu `bank-statement-import`/`bank-reconcile` chưa có UI (chỉ là nhãn, không
  có `FEATURE_REGISTRY` entry, không có view loader).
- **Đã xây:** `loadBankStmtView()` (danh sách sao kê + lọc theo TK) + `openBankStmtImportModal()`
  (nhập theo quy ước dán-từ-Excel nhất quán toàn hệ thống, không có upload file thật) +
  `openBankStmtLinesModal()` (xem chi tiết dòng); `loadBankReconView()` (chọn sao kê, xem báo cáo
  tổng hợp + bảng dòng) + `openReconSuggestModal()` (gợi ý khớp chứng từ/UNC). Thêm `canManageBank()`
  để ẩn các nút thay đổi dữ liệu khỏi người chỉ có `bank.view`.
- **Phát hiện + sửa 1 lỗi thật (không phải chỉ thiếu UI):** `GET /bank/recon/suggest` trả **500**
  ("Operand data type date is invalid for subtract operator") ngay từ lần gọi đầu tiên — do
  `ORDER BY` tính `@fromDt + (@toDt - @fromDt) / 2` (cộng/trừ trực tiếp 2 tham số kiểu `date`, SQL
  Server không cho phép). Lỗi tồn tại từ khi viết endpoint (đợt `ee4a6cc`, trước phiên này), **chưa
  từng được gọi thử bằng API thật** — giải thích vì sao tài liệu trước đó đánh giá "backend DONE" lạc
  quan quá mức. Đã sửa: tính điểm giữa khoảng ngày ở JS (`midDate`), truyền vào SQL như tham số riêng.
- **Bổ sung read-only:** `getBankStatementLines()` nay trả kèm `links` (JOIN `bank_recon_links`) để
  UI hiện được nút "Bỏ khớp" — không đổi schema (cột `recon_link_id` từ migration 015 vẫn chưa dùng,
  thiết kế thật là bảng n-n `bank_recon_links`).
- **Test:** `testBankStmtRecon.js` (24 test case, mới) — bao phủ import + chống trùng (2 dòng giống
  hệt trong 1 lần → chỉ nhận 1, đúng tiêu chí nghiệm thu gốc), xác nhận sao kê, gợi ý khớp (xác nhận
  bug đã sửa), khớp/bỏ khớp thủ công, báo cáo tổng hợp — PASS toàn bộ 24/24. `npm test` toàn bộ 23 bộ
  PASS, exit code 0 (đã cập nhật `testNavigationRegistry.js` để công nhận 2 view mới). [Đính chính
  DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "24 bộ", số thật git-verified qua commit
  `6ecf31f` = 23.]
- **Cập nhật:** đóng ticket BK-STMT-T01, BK-RECON-T01 trong `ACTIVE-BACKLOG.md`; cập nhật
  `07-implementation-plan.md` 2C/2D và `MIGRATION-REGISTRY.md` 014/015. **Không còn ticket P1 nào
  ngoài AUTH-T02** (cần quyết định thiết kế, không phải thiếu code).

## 22. AUTH-T02 — Scope theo ma_dvcs trong phân quyền — 🟡 ĐÃ TRÌNH PHƯƠNG ÁN, CHỜ DUYỆT

- **Ngày:** 2026-07-07
- **Tài liệu:** [decisions/2026-07-07_auth-t02-branch-scope-decision.md](file:///f:/MiniERP/docs/decisions/2026-07-07_auth-t02-branch-scope-decision.md)
- **Không code trong đợt này** — đúng theo ghi chú của chính ticket ("phải trình phương án + migration
  + rollback trước khi làm") và CLAUDE.md §5 (chờ duyệt nếu thay đổi schema/dữ liệu).
- **Xác minh hiện trạng trực tiếp trong source** (không suy đoán): JWT payload
  (`authController.js:99-105,200-206`) không có trường chi nhánh; `requirePermission`/
  `requireVoucherPermission` không so khớp `ma_dvcs`; `ma_dvcs` trong 22+ file luôn lấy từ body
  request (dữ liệu nghiệp vụ), không bao giờ đối chiếu với người dùng đăng nhập; không có bảng
  ánh xạ user↔chi nhánh; `users` không có cột chi nhánh; `GET /branches` chỉ là danh mục tham chiếu.
- **3 phương án trình bày:** (A) bảng `user_branches` + enforce lọc đầy đủ mọi API đọc — đóng triệt
  để lỗ hổng nhưng khối lượng sửa lớn (L), rủi ro cao; (B) chỉ thêm `default_branch` cho UX nhập
  liệu, không enforce đọc — rủi ro thấp nhưng **không đóng được lỗ hổng thật**; (C) hoãn có chủ đích
  tới khi có chi nhánh thứ 2 hoạt động thật (hiện `MinERP_DEV` chỉ có `CTY`).
- **Khuyến nghị:** Phương án C cho hiện tại, quay lại chọn Phương án A khi có ≥2 chi nhánh thật để
  kiểm chứng thiết kế bằng dữ liệu thật (đúng nguyên tắc CLAUDE.md §1).
- **Cập nhật:** `ACTIVE-BACKLOG.md` AUTH-T02 chuyển từ TODO sang "🟡 CHỜ DUYỆT"; xóa khỏi danh sách
  "top 5 ưu tiên thực hiện" vì không còn là việc kỹ thuật tồn đọng chờ code — chờ quyết định của
  người phụ trách dự án.
- **Kết quả tổng đợt 5 ticket (BK-T04, NAV-T01/T02, PAY-ADJ-T01, BK-STMT/RECON-T01, AUTH-T02):**
  4/5 ticket DONE với code+test thật; AUTH-T02 dừng đúng ở bước "trình phương án" theo yêu cầu của
  chính ticket. `npm test` 23 bộ PASS, exit code 0 (AUTH-T02 chỉ là quyết định phạm vi, không thêm
  test — số không đổi so với checkpoint 21). Không còn nợ P1 nào cần code ngay. [Đính chính
  DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "24 bộ", số thật = 23.]

## 23. SALES-INV-T01 — Hóa đơn bán hàng cần hạch toán — ✅ DONE (phạm vi tối thiểu đã duyệt)

- **Ngày:** 2026-07-07
- **Tài liệu:** [decisions/2026-07-07_sales-invoice-minimal-scope.md](file:///f:/MiniERP/docs/decisions/2026-07-07_sales-invoice-minimal-scope.md),
  [acceptance/SALES-INV-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/SALES-INV-T01.md)
- **Bối cảnh:** yêu cầu rà soát toàn dự án ưu tiên hoàn thiện đúng menu `ar-invoice` ("Hóa đơn bán hàng
  cần hạch toán") — nhưng menu này thuộc phạm vi Giai đoạn 4 (Bán hàng) đã **BLOCKED tường minh** trong
  `07-implementation-plan.md`/`CLAUDE.md` chờ Blueprint dệt-may. Đã dừng lại trình bày xung đột này cho
  người phụ trách dự án (không tự ý phá lệ) — được duyệt trực tiếp một phạm vi tối thiểu, có kiểm soát,
  header-only (không SO/giao hàng/tồn kho/giá vốn — phần đó vẫn BLOCKED).
- **Khảo sát trước khi code:** `ph81`/`ct81` (bảng quy ước tên "hóa đơn bán") có 0 dòng trong
  `MinERP_DEV`; `cthhd` có 60,611 dòng nhưng cấu trúc không phải hóa đơn bán (không có khách hàng/tiền/
  thuế) — khớp kết luận cũ `integration/sales-cycle.md`. Mã chứng từ `HD1` đã có sẵn trong danh mục
  `dmct` legacy (chưa từng phát sinh trong `ct00`) — tái dùng, không suy đoán mới.
- **Đã xây (migration 016, không đổi bảng cũ):** bảng `sales_invoices`; posting rule `SALES_INV_POST`
  (Nợ 131 / Có 511+3331, TK cụ thể do kế toán chọn theo từng hóa đơn — không hard-code TK con); 2
  permission mới (`sales_invoice.view`/`sales_invoice.manage`). Service/controller/route đầy đủ CRUD
  nháp + xác nhận + hủy + validate-trước-khi-hạch-toán + post/unpost qua `PostingEngine` (tái dùng
  100%, không viết logic kế toán song song). UI: danh sách có filter/phân trang/badge trạng thái hạch
  toán + lỗi lần cuối, modal tạo/sửa, modal chi tiết, các nút thao tác theo trạng thái + gate quyền
  `sales_invoice.manage` ở cả frontend lẫn backend.
- **Test:** `testSalesInvoice.js` mới (21/21 PASS — bao phủ đủ 8 tiêu chí nghiệm thu gốc: 1 hóa đơn = 1
  bút toán, chống hạch toán trùng, từ chối thiếu dữ liệu/KH không tồn tại/hóa đơn đã hủy, 403 không
  quyền, rollback transaction, danh sách chỉ hiện hóa đơn cần hạch toán, biến mất khỏi danh sách sau
  khi hạch toán) + `npm test` toàn bộ 24 bộ PASS, exit code 0 (sửa 1 điểm phụ:
  `testNavigationRegistry.js` thiếu `ar-invoice` trong `KNOWN_VIEWS`). [Đính chính
  DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "25 bộ", số thật = 24 (23 + testSalesInvoice.js).]
- **Sự cố phát hiện trong lúc test (đã tự sửa):** server dev đang chạy từ trước (PID cũ) trả 404 âm
  thầm rơi về SPA fallback (200 HTML) thay vì lỗi rõ ràng cho route mới — khiến lần chạy test đầu tiên
  báo sai "404 not found". Khởi động lại server sạch xác nhận route đúng. Không phải lỗi code.
- **Chưa xác nhận (đúng quy ước NAV-T04, không tự đánh `done`):** chưa kiểm chứng qua trình duyệt thật
  (không có Playwright trong môi trường đợt này) — `FEATURE_REGISTRY['ar-invoice']` giữ `partial`.
- **Cập nhật:** `ACTIVE-BACKLOG.md` (thêm mục DONE), `07-implementation-plan.md` Giai đoạn 4 (ghi chú
  ngoại lệ đã duyệt), `PROJECT_STATUS.md` (mục mới), `MIGRATION-REGISTRY.md` (016), `package.json`
  (`npm test`).

## 24. Automation Batch A + B — Tự động hóa nghiệp vụ kế toán — ✅ DONE (phần không cần Kho/COGS)

- **Ngày:** 2026-07-07
- **Tài liệu:** [decisions/2026-07-07_automation-strategy.md](file:///f:/MiniERP/docs/decisions/2026-07-07_automation-strategy.md),
  [10-automation-maturity-matrix.md](file:///f:/MiniERP/docs/project-audit/10-automation-maturity-matrix.md),
  [acceptance/AUTOMATION-BATCH-AB.md](file:///f:/MiniERP/docs/project-audit/acceptance/AUTOMATION-BATCH-AB.md)
- **Bối cảnh:** yêu cầu đánh giá lại toàn hệ thống theo mục tiêu "tự động hóa nghiệp vụ kế toán" — hệ
  thống tự xử lý nghiệp vụ đủ điều kiện, con người chỉ xử lý ngoại lệ/phê duyệt rủi ro cao.
- **Batch A (khảo sát bằng Explore agent, không suy đoán):** xác nhận `PostingEngine` đã tập trung hóa
  từ trước (grep `ct00` chỉ khớp `postingEngine.js`/`voucherService.js`, không có logic hạch toán song
  song); idempotency đã có (`UX_acc_events_active_source`); audit log thiếu 2 chỗ
  (`closingEntryController`, `periodController`) — **đã vá**.
- **Batch B (chỉ phần không đụng Kho/COGS — vẫn BLOCKED):**
  1. `salesInvoiceService.confirmInvoice()` nay **tự động hạch toán ngay** nếu hóa đơn đủ điều kiện
     (không cần bấm "Hạch toán" riêng nữa). Nếu có vấn đề (TK/KH/kỳ khóa/trùng), hóa đơn dừng đúng ở
     `confirmed` kèm `last_post_error` rõ ràng — không tự đoán số liệu để "sửa".
  2. **Accounting Exception Center v1** (menu `exception-center`) — màn hình mới tổng hợp 4 nguồn ngoại
     lệ THẬT (hóa đơn chưa hạch toán, UNC tồn đọng >3 ngày, sao kê NH chưa khớp, chứng từ nháp >5 ngày).
     Không hư cấu nguồn "thiếu phiếu xuất kho"/"giá vốn" vì chưa tồn tại.
- **Test:** `testSalesInvoice.js` viết lại theo hành vi auto-post (22/22 PASS, gồm ca ngoại lệ TK không
  hợp lệ) + `testExceptionCenter.js` mới (13/13 PASS) + `npm test` toàn bộ **25/25 bộ PASS**, exit
  code 0. [Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "27/27 bộ", số thật = 25
  (24 + testExceptionCenter.js).]
- **Sự cố phát hiện + tự sửa trong lúc code:** `exceptionCenterService.bankReconExceptions()` join
  nhầm cột `bank_name`/`account_no` trực tiếp từ `bank_statements` (thực tế các cột này ở
  `dm_bank_accounts`, phải join qua `bank_account_id`) — lỗi SQL "Invalid column name", phát hiện ngay
  khi chạy test đầu tiên, đã sửa.
- **Không thực hiện (đúng ranh giới đã xác nhận lại):** Batch C (Mua hàng/Kho — 3-way match, COGS tự
  động) vẫn BLOCKED chờ Blueprint. Batch D (auto-match ngân hàng theo ngưỡng tin cậy), Batch E (lịch
  chạy tự động khấu hao/phân bổ/lương), Batch F (Closing Center checklist) — để lại kế hoạch, cần thêm
  quyết định nghiệp vụ (SLA, lịch chạy, ngưỡng tin cậy) trước khi code.
- **Giới hạn:** ngưỡng "tồn đọng" (3 ngày UNC, 5 ngày chứng từ nháp) là mặc định minh họa, chưa có SLA
  chính thức từ kế toán trưởng. Chưa kiểm chứng UI qua trình duyệt thật — `FEATURE_REGISTRY['exception-center']`
  giữ `partial`.

## 25. NAV-T06 — Ô giá bán/chi phí thanh lý TSCĐ — ✅ DONE (chỉ phần TSCĐ)

- **Ngày:** 2026-07-07
- **Tài liệu:** [acceptance/NAV-T06-FA-DISPOSAL-FIELDS.md](file:///f:/MiniERP/docs/project-audit/acceptance/NAV-T06-FA-DISPOSAL-FIELDS.md)
- **Đã sửa:** `openMovementModal()` (`public/app.js`) thêm 2 ô nhập giá bán/chi phí thanh lý, chỉ hiện
  khi `mv-type=DISPOSAL` **và** đang ở màn hình TSCĐ. `FEATURE_REGISTRY['fa-disposal']`: `partial` →
  `done`.
- **Đính chính phát hiện quan trọng:** ghi chú gốc của ticket (từ
  `docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md`) khẳng định CCDC cũng có cột tương đương
  — **xác minh trực tiếp schema DB cho thấy sai**: `tool_movements` không có
  `disposal_proceeds`/`disposal_cost`, `ToolService.writeOff()` không đọc/dùng 2 field này. Vì vậy
  **không thêm UI cho CCDC** (tránh nhập liệu vô nghĩa) — `tool-disposal` giữ `partial`, lý do đúng đã
  ghi lại trong `NAVIGATION-MATRIX.md`/`navigationConfig.js`, cần ticket + migration riêng nếu muốn bổ
  sung cho CCDC sau này.
- **Test:** `testNavT06FaDisposal.js` mới (5/5 PASS — tạo tài sản test, thanh lý kèm giá bán/chi phí,
  xác nhận API lưu đúng giá trị trước đây luôn `NULL`) + sửa `testFixedAssetsNavigation.js` (7/7 màn
  hình TSCĐ nay `done`, trước là 6/7) + `npm test` toàn bộ **26/26 bộ PASS**, exit code 0. [Đính chính
  DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "28/28 bộ", số thật = 26 (25 +
  testNavT06FaDisposal.js).]
- **Cập nhật:** đóng ticket NAV-T06 trong `ACTIVE-BACKLOG.md`; `07-implementation-plan.md` và
  `NAVIGATION-MATRIX.md` cập nhật theo trạng thái mới.

## 26. RPT-B05-T01 — Thuyết minh BCTC (B09-DN, TT99/2025) — ✅ DONE

- **Ngày:** 2026-07-07
- **Tài liệu:** [acceptance/RPT-B05-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/RPT-B05-T01.md)
- **Bối cảnh:** ticket P1 cuối cùng còn TODO trong Giai đoạn 6 (bắt buộc TT99). Khác B01/B02/B03: nội
  dung chủ yếu là văn bản tự soạn (chính sách kế toán, giải trình) — không tái dùng được
  `report_templates`/`report_lines` (chỉ hỗ trợ công thức số học).
- **Nguồn cấu trúc:** trích **nguyên văn** `TT99/tmbctc-theo-tt99.docx` (Mẫu B09-DN, TT99/2025) bằng
  cách giải nén .docx (là file ZIP) và đọc `word/document.xml` — xác nhận cấu trúc thật có 9 phần
  (I, II, III, IV, V, VII, VIII, IX, X — **bản gốc bỏ số VI**, đã xác minh trực tiếp không phải lỗi
  trích xuất). Đính chính mô tả sai trong `ACTIVE-BACKLOG.md` cũ (ghi "12 phần theo TT200/2014" — sai
  cả số phần lẫn khung pháp lý, dự án đã chuyển sang TT99/2025 từ trước).
- **Đã xây:** migration 017 (`report_disclosure_sections` — cấu trúc chuẩn + hướng dẫn tham khảo, seed
  1 lần; `report_disclosure_entries` — nội dung theo từng kỳ, không đụng sổ cái/bút toán vì đây là văn
  bản không phát sinh nghiệp vụ); permission `reports.manage`. Bảng phụ tự động "Tăng giảm TSCĐ" (mục
  V.9) tính trực tiếp từ `fa_assets`/`fa_movements` có sẵn — không yêu cầu nhập tay. UI dùng lại menu
  có sẵn `rpt-notes` (tồn tại từ trước nhưng chưa từng có nội dung).
- **Test:** `testReportDisclosures.js` mới (15/15 PASS — đủ 9 phần, upsert đúng không tạo dòng trùng,
  403 cho người thiếu quyền, bảng phụ TSCĐ đủ trường) + `npm test` toàn bộ **27/27 bộ PASS**, exit
  code 0. [Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "30/30 bộ", số thật = 27
  (26 + testReportDisclosures.js).]
- **Sự cố tự phát hiện + sửa:** lần chạy test đầu tiên dùng chung `periodType='annual'` giữa lần thử
  thủ công và test tự động → dữ liệu còn sót làm sai lệch giả định "chưa nhập gì" của test lần sau. Sửa
  bằng cách dùng `periodType` riêng biệt mỗi lần chạy test (không đụng dữ liệu kỳ thật) + dọn dữ liệu
  test cũ đã lỡ ghi vào `annual`.
- **Giới hạn:** `guidance_text` là văn bản tham khảo, định dạng xuống dòng chưa hoàn hảo ở vài đoạn dài
  (nội dung chữ giữ nguyên 100%). Chưa kiểm chứng UI qua trình duyệt thật —
  `FEATURE_REGISTRY['rpt-notes']` giữ `partial`. Chưa hỗ trợ kỳ giữa niên độ qua UI (schema đã hỗ trợ).
- **Cập nhật:** đóng ticket RPT-B05-T01 trong `ACTIVE-BACKLOG.md`; `MIGRATION-REGISTRY.md` (017);
  `PROJECT_STATUS.md` (mục mới).

## 27. DB-AUDIT-T01 + G1-04-T01 + PAY-REPORT-T01 + PAY-PAYMENT-T01 — ✅ DONE (4 ticket)

- **Ngày:** 2026-07-07
- **Tài liệu:** [acceptance/DB-AUDIT-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/DB-AUDIT-T01.md),
  [acceptance/PAY-REPORT-PAYMENT-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/PAY-REPORT-PAYMENT-T01.md)
- **DB-AUDIT-T01** (audit thuần đọc, không sửa dữ liệu): 89 dòng `ct00.tk` rỗng/NULL (11 chứng từ kế
  thừa 2024, kỳ đã khóa); phát hiện phụ quan trọng hơn: 28 chứng từ `ngay_ct IS NULL` (rủi ro rộng hơn
  — vẫn tính vào tổng TK nhưng "biến mất" khỏi mọi báo cáo lọc theo kỳ); `ma_kh` sạch 100%. Không tự
  sửa — cần xác nhận kế toán trưởng trước khi remediate (điều kiện tiên quyết cho `ACC-P1-01`).
- **G1-04-T01** (xác nhận lại, không code): trạng thái `PARTIAL` cũ trong backlog đã lỗi thời — grep
  toàn bộ `token=` trên frontend+backend cho 0 kết quả, `authenticateToken` chỉ đọc header (có comment
  giải thích lý do bảo mật từ trước). Đóng ticket, không có việc kỹ thuật nào còn lại.
- **PAY-REPORT-T01**: báo cáo lương/BHXH theo tháng, GROUP BY theo bộ phận, tính hoàn toàn từ dữ liệu
  có sẵn, không bảng mới. Phát hiện + sửa 1 lỗi thật: `ISNULL(NULLIF(...), N'...')` bị SQL Server cắt
  ngắn kết quả theo độ dài kiểu của tham số đầu (một quirk ít người biết của `ISNULL`) — nhãn
  "(Chưa phân bộ phận)" bị cắt còn "(Chua phân b? ph" mất dấu. Sửa bằng `CAST(... AS NVARCHAR(50))`
  trước khi đưa vào `ISNULL`.
- **PAY-PAYMENT-T01**: thanh toán lương Nợ 334/Có 111-112 qua PostingEngine. **Xác minh trước khi
  code** phát hiện tài liệu cũ (`MIGRATION-REGISTRY.md` dòng mô tả migration 005) ghi sai tên bảng —
  `pr_run_headers`/`pr_salary_payments`/`pr_payment_lines` **không tồn tại**, tên bảng thật là `pr_runs`
  — đã đính chính. Thiết kế: thêm cột thanh toán vào `pr_runs` (migration 018) thay vì tạo bảng riêng
  (tái dùng đúng chứng từ nguồn). Gộp bút toán theo TK 334 thật của từng nhân viên
  (`hr_employees.tk_334`), không giả định 1 TK 334 chung. Phát hiện + sửa 1 lỗi thật khi viết code (lỗi
  SQL "Invalid column name 'tk_334'" — nhầm cột này là của `pr_run_lines` thay vì `hr_employees`, sửa
  bằng JOIN đúng bảng).
- **Test:** `testPayrollMonthlyReport.js` (14/14 PASS), `testPayrollPayment.js` (19/19 PASS, vòng đời
  đầy đủ tạo NV test → chấm công → tính lương → duyệt → ghi sổ → thanh toán → chặn trùng → hủy thanh
  toán → hủy ghi sổ → 403). `npm test` toàn bộ **29/29 bộ PASS**, exit code 0. [Đính chính
  DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "33/33 bộ", số thật = 29 (27 + 2 file mới:
  testPayrollMonthlyReport.js, testPayrollPayment.js — DB-AUDIT-T01/G1-04-T01 chỉ audit, không thêm
  test).]
- **Sự cố vận hành trong lúc test (đã tự phát hiện + sửa):** dùng chung `period`/`ma_dvcs` cố định giữa
  các lần chạy thử khiến lần sau bị chặn bởi trạng thái còn sót của lần trước (chứng từ đã duyệt/ghi sổ
  không cho sửa bảng công) — đổi sang sinh `period` động mỗi lần chạy (2070-2078, tránh tràn kiểu
  `smalldatetime` giới hạn tới 2079 — phát hiện qua lỗi SQL thật khi thử year 2100+). Dọn dữ liệu test
  debris (nhân viên/kỳ lương test còn sót) sau khi sửa xong.
- **Cập nhật:** đóng 4 ticket trong `ACTIVE-BACKLOG.md`; `MIGRATION-REGISTRY.md` (018 + đính chính 005);
  `PROJECT_STATUS.md` (mục Thanh toán lương + Báo cáo lương).

## 28. G1-06-T01 + DB-DATE-NULL-T01 + Blueprint granular status + AUTH-T02/T03 decision memo

- **Ngày:** 2026-07-07
- **Bối cảnh:** người phụ trách yêu cầu tiếp tục (không chấp nhận kết luận "hết việc"), cụ thể: (1) làm
  ngay G1-06-T01, (2) mở ticket riêng cho 28 chứng từ `ngay_ct NULL` thay vì để làm ghi chú phụ, (3) đào
  sâu DB-AUDIT-T01 thành bảng phân loại + chặn phát sinh mới, (4) xác minh "Blueprint dệt-may" có phải
  giả định sai không, (5) tách trạng thái BLOCKED theo từng chức năng con, (6) chuẩn bị decision memo
  đầy đủ cho AUTH-T02/T03 (không tự chọn).

### (4) Xác minh Blueprint "dệt-may" — ✅ HỢP LỆ, không phải giả định sai

Đọc trực tiếp `docs/decisions/2026-07-03_chon_huong_phat_trien_erp_detmay.md`: quyết định chính thức
của "Người phụ trách dự án (Business Owner)", ngày 2026-07-03, trạng thái "Đã chốt", căn cứ khảo sát
trực tiếp database `MinERP` gốc (750 bảng, toàn bộ phân hệ vận hành trống — xác nhận doanh nghiệp dệt-
may thật chỉ dùng hệ thống cũ cho kế toán). Commit đưa vào repo (`f47c5b9`, tác giả VN-IT) không đáng
ngờ. **Không đánh dấu deprecated** — giữ nguyên nội dung, chỉ sửa cách áp dụng (mục 5).

### (5) Tách Blueprint BLOCKED chung thành từng chức năng con

Tài liệu mới: `docs/project-audit/11-blueprint-granular-status.md` — dùng 4 trạng thái
(`READY_TO_IMPLEMENT`/`NEEDS_CLARIFICATION`/`BLOCKED_BY_BUSINESS_DECISION`/`NOT_IN_SCOPE`) cho từng
chức năng con của Mua hàng/Bán hàng/Kho/Sản xuất thay vì 1 dòng BLOCKED chung. Kết quả: đã DONE từ
trước (hóa đơn bán, công nợ AR/AP, thu tiền, thanh toán NCC qua UNC); 5 chức năng `NEEDS_CLARIFICATION`
có thể làm ngay nếu có xác nhận phạm vi hẹp (đề nghị mua, hóa đơn mua tối thiểu, báo giá, giảm giá sau
bán, phân bổ chi phí mua); phần lớn Kho/Sản xuất/PO/SO/GRN vẫn `BLOCKED_BY_BUSINESS_DECISION` đúng như
quyết định gốc đã yêu cầu (chưa khảo sát nghiệp vụ NPL). Cập nhật `07-implementation-plan.md` Giai
đoạn 4 tham chiếu tài liệu mới.

### (2) DB-DATE-NULL-T01 — Ticket mới (P1, không phải ghi chú phụ)

`docs/project-audit/DB-DATE-NULL-T01.md` — đào sâu đầy đủ: 28 chứng từ (21 PK1 + 7 BN1), 161,524,824,797.72đ,
phân loại theo nhóm nội dung (rút tiền VCB trùng số tiền đáng ngờ, thanh toán Hohenstein OEKO-TEX, điều
chỉnh doanh thu có ngày trong text, nhập hàng có mã tờ khai...). **Xác minh mức ảnh hưởng bằng cách đọc
code thật**: `financialReportService.js` có `AND tk IS NOT NULL` nên BCTC TT99 hiện hành KHÔNG bị sai;
rủi ro thật là **báo cáo lịch sử 2022-2024 không đối chiếu được** — hạ từ nghi ngờ ban đầu "có thể P0"
xuống **P1** có căn cứ. Trình 3 phương án (A: backfill có chọn lọc theo tham chiếu; B: đã xác nhận
KHÔNG khả thi vì header `ph11`/`ph56` cũng trống hoàn toàn; C: cảnh báo không sửa). **Đã triển khai
Phương án C ngay**: thêm nguồn ngoại lệ thứ 5 vào Exception Center (`nullDateVoucherExceptions`,
`src/services/exceptionCenterService.js`) — kế toán luôn thấy 28 chứng từ này khi vào "Hàng chờ ngoại
lệ", không còn im lặng biến mất. Test: `testExceptionCenter.js` bổ sung 4 case mới (17/17 PASS).

### (3) DB-AUDIT-T01 đào sâu

Cập nhật `docs/project-audit/acceptance/DB-AUDIT-T01.md`: bảng phân loại đầy đủ 2 nhóm mẫu hình rõ rệt
(A — Trích lương hàng quý 4 CT, 75 dòng, TK thiếu có thể là 334x nhưng có mâu thuẫn cần kế toán trưởng
xác nhận; B — Giao dịch VCB 7 CT, 14 dòng, TK thiếu là TK ngân hàng cụ thể). Phân biệt rõ theo yêu cầu:
không có nhóm "rỗng nhưng không ảnh hưởng"; có 1 lớp fallback bảo vệ BCTC hiện hành
(`tk IS NOT NULL` trong `financialReportService.js`); Nhóm A **thực sự làm lệch** Sổ NKC vs Sổ chi tiết
TK cho 4 tháng 2024 cụ thể (có `ngay_ct` hợp lệ nên không bị lọc theo ngày, nhưng TK trống không match
được Sổ chi tiết TK theo tài khoản). **Chặn phát sinh mới**: xác nhận `validateDetailAccount()`
(ACC-P0-03) đã tự động chặn TK rỗng cho chứng từ MỚI qua `VoucherService`/`PostingEngine` — chỉ còn
thiếu 1 test case tường minh, đã thêm `P0-03e` vào `testP0Fixes.js` (27/27 PASS, tăng từ 26).

### (6) AUTH-T02/T03 decision memo

`docs/decisions/2026-07-07_auth-t02-t03-decision-memo.md` — bổ sung đầy đủ khung so sánh (tác động
người dùng/bảo mật/code/migration/rollback) cho AUTH-T02 (A/B/C) và AUTH-T03 (tra DB mỗi request vs
blacklist table), theo đúng kiến trúc thực tế của dự án (không có hạ tầng cron — nghiêng về AUTH-T03
Phương án 1). **Không tự chọn** — chờ người phụ trách quyết định.

### (1) G1-06-T01 — Searchable dropdown dùng chung

Component `createAsyncSearchSelect()` (`public/app.js`) — tìm kiếm phía server, debounce 300ms, chống
race condition bằng generation counter (bài học NAV-T05), trạng thái loading/rỗng/lỗi quyền, điều hướng
bàn phím, giữ nguyên giá trị khi sửa. Áp dụng: Hóa đơn bán hàng (KH + 3 TK), Điều chỉnh công (nhân viên,
chỉ đang làm việc), UNC (đối tác). **Sửa 1 lỗi thật phát hiện khi khảo sát**: UNC cũ preload
`/partners?limit=500` rồi lọc client — `dmkh` có **1869 dòng thật**, preload âm thầm bỏ sót **73%** đối
tác. Thêm `search` cho `GET /api/v1/bank-accounts` (trước chỉ có status/branch). Test:
`testG106SearchableDropdown.js` (14/14 PASS). Không sửa bảng dòng động PK1/PT1/PC1/BC1/BN1 và TK
Nợ/ngân hàng UNC (đã hoạt động đúng qua client-filter) — ghi `G1-06-T02` (P3).

### Test tổng hợp

`npm test` 30 bộ — xác nhận PASS toàn bộ (kết hợp chạy chuỗi + chạy lẻ từng file, 0 assertion FAIL).
[Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "34 bộ", số thật = 30 (29 +
testG106SearchableDropdown.js — DB-DATE-NULL-T01/Blueprint status/decision memo chỉ là tài liệu,
không thêm test).]
**Ghi chú môi trường**: chuỗi 30 file `node` nối tiếp qua `&&` thỉnh thoảng bị crash bởi lỗi nội bộ
Node.js/libuv trên Windows (`Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)`) tại điểm ngẫu
nhiên — đã xác minh không phải lỗi logic (điểm crash dịch chuyển khi sửa thử 1 file, mọi file đều PASS
100% khi chạy lẻ) — không chặn nghiệm thu, chỉ là flakiness runtime.

### Cập nhật tài liệu

`ACTIVE-BACKLOG.md` (đóng G1-06-T01, thêm G1-06-T02 và DB-DATE-NULL-T01, cập nhật top ưu tiên),
`PROJECT_STATUS.md` (mục Searchable dropdown + Rà soát mở rộng), `07-implementation-plan.md` (Giai
đoạn 4 tham chiếu tài liệu Blueprint mới), `MIGRATION-REGISTRY.md` (không đổi — không có migration mới
đợt này ngoài search param bổ sung, không phải schema).

### Lưu ý về vị trí tài liệu

Yêu cầu ban đầu nhắc `.claude/ACTIVE-BACKLOG.md`, `.claude/PROJECT-STATUS.md`, `.claude/DECISIONS.md`,
`.claude/CHANGELOG.md`, `.claude/MIGRATION-REGISTRY.md` — **các file này không tồn tại và không nên tạo
mới ở `.claude/`** (thư mục đó chỉ chứa cấu hình Claude Code: `rules/`, `agents/`, `settings.json`).
Toàn bộ tài liệu tracking thật của dự án đã nằm ở `docs/` từ trước theo đúng CLAUDE.md §8 (`docs/
project-audit/ACTIVE-BACKLOG.md`, `docs/PROJECT_STATUS.md`, `docs/decisions/*.md`,
`docs/project-audit/CHECKPOINT.md` — đóng vai trò changelog, `docs/database/MIGRATION-REGISTRY.md`) —
đã tiếp tục cập nhật đúng các file này, không tạo cấu trúc song song gây phân mảnh.

---

## 29. Kiểm chứng UI thật G1-06-T01 (Playwright) + phát hiện & sửa NAV-T05

- **Ngày:** 2026-07-08
- **Bối cảnh:** Checkpoint 28 để lại 1 giới hạn rõ ràng: "chưa kiểm chứng UI qua trình duyệt thật
  (không có Playwright trong môi trường này)". Người phụ trách yêu cầu tiếp tục — đã cài Playwright +
  Chromium thủ công (không thêm vào `package.json`, chỉ dùng kiểm chứng 1 lần) để đóng nốt giới hạn này.

### Kiểm chứng G1-06-T01 qua trình duyệt thật

Chạy kịch bản thật trên cả 3 màn hình đã áp dụng `createAsyncSearchSelect()`:

- **Hóa đơn bán hàng**: gõ tìm KH, ArrowDown/Enter/Escape đúng hành vi, tạo hóa đơn đầy đủ (KH + TK Nợ +
  TK Có DT), mở lại form SỬA xác nhận giá trị KH không mất. **11/11 PASS.**
- **UNC**: tìm kiếm + chọn đối tác bằng bàn phím, `onSelect` tự điền đúng tên người thụ hưởng. **4/4
  PASS.**
- **Điều chỉnh công**: cơ chế tìm kiếm đúng; trạng thái rỗng hiển thị đúng khi gõ "a" — xác minh qua API
  trực tiếp đây không phải lỗi (nhân viên duy nhất trong DEV có `status='0'`, API lọc `status=1` đúng
  thiết kế trả rỗng).

Cập nhật `docs/project-audit/acceptance/G1-06-T01.md` — xóa mục "chưa kiểm chứng UI", thêm mục "Cập nhật
2026-07-08 — đã kiểm chứng UI qua trình duyệt thật".

### Phát hiện lại NAV-T05 (bug thật, không phải chỉ lý thuyết) và sửa dứt điểm

Trong lúc kiểm chứng Hóa đơn bán hàng (tạo mới ngay sau đăng nhập, chưa đợi dashboard tải xong), lưu hóa
đơn xong bị crash `TypeError: Cannot set properties of null (setting 'innerHTML') at renderTable`. Điều
tra bằng log tuần tự theo dõi `tabContent` mỗi 50ms xác nhận: nội dung `tabContent` bị thay bằng
`<div class="metrics-grid">` (dashboard) dù URL/sidebar active menu vẫn là `ar-invoice` — đúng cơ chế đã
mô tả trong `NAV-T05` (đang ở trạng thái TODO, P2, trong `ACTIVE-BACKLOG.md` từ trước — **không phải
phát hiện mới**, mà là xác nhận lại bằng bằng chứng thực tế cho 1 ticket đã biết nhưng chưa sửa).

**Sửa theo đúng phương án gốc của ticket** (cơ chế chung, áp dụng nhất quán cho MỌI view loader async,
không phải chỉ dashboard): thêm `activeViewGen` (module-level, tăng mỗi lần `renderViewContent()` được
gọi) + rà soát thủ công toàn bộ 37 hàm `load*View()` trong `public/app.js`, phân 2 nhóm:

- **19 điểm ghi có nguy cơ thật** (ghi `tabContent.innerHTML` sau `await`, không phải vào phần tử con đã
  scope) — đã thêm guard `if (myGen !== activeViewGen) return;`: dashboard, accounts, partners,
  vouchers, trial-balance, cash-ledger, general-journal, TT200, `renderSubledgerView` (dùng chung bởi
  TSCĐ/CCDC/Lương/BHXH — sửa 1 chỗ có hiệu lực cho cả 4), users, audit-logs, bank-accounts,
  bank-statement, bank-recon, UNC, company-settings, closing-entries, và error-handler dùng chung của
  `VIEW_LOADERS` (4 view đăng ký qua registry).
- **Còn lại an toàn theo kiến trúc, không cần sửa**: các hàm chỉ ghi đồng bộ (không await trước) rồi tiếp
  tục ghi vào phần tử con đã scope (`#xxx-result`/`#xxx-table-wrap`) — nếu người dùng đã chuyển view,
  phần tử con đó bị tách khỏi DOM cùng `tabContent` cũ nên ghi vào nó là no-op, không ảnh hưởng view mới.
  Gồm cả `loadApprovalPendingView`/`loadUnpostedVouchersView` — **chính là 2 view "nạn nhân" trong bằng
  chứng tái hiện gốc của ticket** (bản thân chúng không có lỗi, lỗi nằm ở nguồn ghi đè là dashboard).

### Kiểm chứng

Playwright tái hiện đúng kịch bản gốc trong ticket (đăng nhập → bấm ngay `unposted-vouchers` → chờ 2.5s
dài hơn cả fetch dashboard chậm nhất từng quan sát): **3/3 PASS** — trước khi sửa, bước đầu FAIL đúng như
mô tả gốc. `npm test` toàn bộ 30 bộ chạy lại sau khi sửa 19 điểm — **không hồi quy**, PASS 100%. [Đính
chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "34 bộ", số thật = 30 (không đổi so với
checkpoint 28 — Playwright verify và NAV-T05 không nằm trong `npm test`, dự án chỉ dùng test tầng API).]

Biên bản đầy đủ: `docs/project-audit/acceptance/NAV-T05.md`. Đóng ticket trong `ACTIVE-BACKLOG.md`
(P2 → 0 còn lại).

### Cập nhật tài liệu

`ACTIVE-BACKLOG.md` (đóng NAV-T05, cập nhật top ưu tiên), `PROJECT_STATUS.md` (mục NAV-T05 mới + cập
nhật ghi chú kiểm chứng UI G1-06-T01), `docs/project-audit/acceptance/G1-06-T01.md` (thêm mục kiểm chứng
UI thật), `docs/project-audit/acceptance/NAV-T05.md` (mới).

### Ghi chú công cụ

Playwright + Chromium cài thủ công (global, không qua `npm install` trong repo) chỉ để kiểm chứng UI 1
lần — không phải công cụ test chính thức của dự án (`package.json` không đổi, vẫn 34 file test tầng API
bằng `fetch`). Các script `.spec.cjs` dùng để kiểm chứng đã xóa khỏi `scripts/` sau khi ghi nhận kết quả
vào biên bản nghiệm thu — không để lại file tạm trong repo.

---

## 30. G1-06-T02 — Searchable dropdown cho chứng từ PK1/PT1/PC1/BC1/BN1 (phạm vi thu hẹp có chủ đích)

- **Ngày:** 2026-07-08
- **Bối cảnh:** người phụ trách yêu cầu tiếp tục ("làm luôn nhé") sau khi được đề xuất danh sách việc
  có thể làm ngay ở checkpoint 29. Chọn G1-06-T02 (P3, đã có sẵn scope trong backlog từ G1-06-T01) vì
  không cần quyết định nghiệp vụ, khác với 2 mục còn lại (Blueprint NEEDS_CLARIFICATION cần xác nhận
  phạm vi từ business owner).

### Audit trước khi code — thu hẹp phạm vi có chủ đích

Ticket gốc mô tả 2 phần: dòng chi tiết KH/TK trong form chứng từ, và TK Nợ/TK ngân hàng trong UNC. Trước
khi code, audit lại nguồn dữ liệu của cả 2 phần: `.row-kh`/`v-head-kh` (đối tác) dùng
`apiCall('/api/v1/partners?limit=200')` — **`dmkh` có 1869 dòng, bỏ sót 89%** (nặng hơn cả lỗi UNC ở
G1-06-T01, 73%). Ngược lại, `.row-tk`/`v-head-tk` (TK kế toán) dùng `/api/v1/accounts` không giới hạn
(628 dòng tải đủ), và cả 2 trường TK trong UNC cũng không có giới hạn dòng — **không phải lỗi**. Quyết
định: chỉ sửa phần có bằng chứng lỗi dữ liệu thật (đối tác), giữ nguyên phần đã đúng để giảm rủi ro hồi
quy trên form dùng nhiều nhất hệ thống.

### Đã sửa

`public/app.js` — `openVoucherEditModal()`: xóa preload `limit=200`, đổi `v-head-kh` (header PT1/PC1/
BC1/BN1, không tồn tại cho PK1) và `.row-kh` (dòng chi tiết động, cả 5 loại) sang `createAsyncSearchSelect()`
— dòng chi tiết cần id duy nhất theo `rowSeq` tăng dần vì bảng có thêm/xóa dòng động.
`src/controllers/voucherController.js` — `getVoucherById()`: thêm LEFT JOIN `dmkh` lấy `ten_kh`/`ten_kh_i`
(không đổi schema) — cần cho nhãn hiển thị ban đầu khi mở form SỬA.

### Lỗi tự phát hiện qua `npm test` trước khi merge (không phải người dùng báo)

Bản JOIN đầu tiên áp dụng vô điều kiện cho mọi loại chứng từ ở header — chạy `npm test` phát hiện ngay
`testStability.js` FAIL (GET lại chứng từ PK1 vừa xóa để xác nhận 404, nhận 500). Xác nhận qua
`INFORMATION_SCHEMA.COLUMNS`: `ph11` (header PK1) không có cột `ma_kh` (đúng bản chất — PK1 hạch toán
kép thuần, không có đối tác cố định ở header). Sửa: JOIN header chỉ áp dụng khi `type !== 'PK1'`. Đây là
minh chứng cụ thể cho giá trị của bước "chạy `npm test` trước khi báo cáo hoàn thành" — lỗi bị chặn lại
trước khi đến tay người dùng.

### Test

`testG106T02.js` (mới, 9/9 PASS, đã thêm vào `npm test`) — xác nhận PT1 trả về `ten_kh` thật, PK1 không
còn lỗi 500, dòng chi tiết PK1 có `ma_kh_i` trả về đúng `ten_kh_i`. Kiểm chứng UI thật bằng Playwright
thủ công trên PK1 + PT1 (11/11 PASS — gõ tìm, chọn bàn phím, thêm dòng độc lập không ảnh hưởng dòng cũ,
giữ giá trị khi thêm dòng mới). `npm test` toàn bộ 31 bộ — **PASS 100%, hoàn thành trọn vẹn không bị
crash libuv** (khác các lần trước — có thể do ít file hơn hoặc ngẫu nhiên, không kết luận đã hết
flakiness). [Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "35 bộ", số thật = 31
(30 + testG106T02.js).]

### Cập nhật tài liệu

`ACTIVE-BACKLOG.md` (đóng G1-06-T02), `PROJECT_STATUS.md` (mục Searchable dropdown cập nhật), file mới
`docs/project-audit/acceptance/G1-06-T02.md`, `package.json` (thêm `testG106T02.js` vào chuỗi test).

---

## 31. AUDIT-LIMIT-T01 — Rà soát chủ động lỗi "limit cứng che dữ liệu"

- **Ngày:** 2026-07-08
- **Bối cảnh:** người phụ trách yêu cầu tiếp tục ("làm tiếp đi") sau checkpoint 30. Nhận thấy cùng một
  lớp lỗi (preload danh mục với `limit` cố định rồi lọc/đếm ở client) đã xuất hiện **2 lần liên tiếp**
  trong 2 ticket gần nhất (UNC ở G1-06-T01: bỏ sót 73% đối tác; form chứng từ ở G1-06-T02: bỏ sót 89%) —
  đây là dấu hiệu của một anti-pattern lặp lại trong codebase, không phải 2 lỗi độc lập ngẫu nhiên. Chủ
  động `grep` toàn bộ `public/app.js` tìm `limit=[0-9]` để rà soát hệ thống thay vì chờ phát hiện tiếp
  theo từng ticket riêng lẻ.

### Phát hiện 2 lỗi thật khác

**(1) Đối Chiếu & Khóa Sổ — sai số "Số dòng bút toán":** `queryReconcileClose()` gọi
`general-journal?...&limit=100` rồi hiển thị `journalData.length` (tối đa 100) làm số dòng bút toán trên
màn hình kiểm tra trước khi khóa sổ. Kỳ 2026 thật có **2944 dòng** — màn hình hiển thị tối đa 100, sai
lệch ~29 lần. May mắn quyết định "Sẵn sàng khóa sổ" tính từ `trialData` (API tổng hợp riêng, không giới
hạn dòng) nên **không sai kết quả pass/fail**, chỉ sai THÔNG TIN hiển thị — vẫn nghiêm trọng vì đây là
con số kế toán trưởng xem trước khi quyết định khóa sổ. Sửa: backend `getGeneralJournal` vốn đã trả
`meta.total` (từ `COUNT(*)` riêng) — chỉ cần đổi frontend dùng `meta.total` thay vì `.length`, đồng thời
giảm `limit` xuống 1 (không cần dữ liệu dòng thật, chỉ cần tổng số).

**(2) Ghi sổ hàng loạt — chứng từ nháp cũ biến mất vĩnh viễn:** `loadDraftList()` gọi
`vouchers/${t}?page=1&limit=200` (không lọc status) rồi lọc `status !== '2'` ở client. Backend sắp xếp
`ORDER BY ngay_ct DESC` — chứng từ nháp có `ngay_ct` cũ bị "chôn" ngoài 200 dòng đầu khi bảng có hàng
chục nghìn dòng mới hơn. **Bằng chứng cụ thể**: PK1 có 41,021 dòng, chỉ 6 dòng `status='0'` + 174 dòng
`status IS NULL`; xếp theo `ngay_ct DESC`, 2 chứng từ nháp thật (APK10044663 - 2024-12-31, APK10011422 -
2023-08-28) rơi vào vị trí thứ 17124 và 35038 — không cách nào `limit` hợp lý bắt được nếu lọc ở client.
Sửa: thêm tham số `excludeStatus` cho `GET /api/v1/vouchers/:type` (`voucherController.js`), lọc
`WHERE status IS NULL OR RTRIM(status) <> @excludeStatusFilter` **trước** OFFSET/LIMIT — giữ đúng ngữ
nghĩa "khác status 2, kể cả NULL" mà client cũ đã dùng, không tự suy đoán thêm ý nghĩa dữ liệu NULL (đó
là vấn đề dữ liệu riêng, không kết luận thêm trong ticket này).

### Đã kiểm tra và loại trừ (không phải lỗi)

4 chỗ preload khác có `limit` cố định: `loadBankReconView` (bank_statements chỉ 52 dòng thật, an toàn);
`loadReversalHistoryView` (có hiển thị `total` thật, không "ẩn" dữ liệu dù có thể thiếu phân trang nếu
vượt 500 — chưa có bằng chứng đã vượt); `getUnpostedVouchers`/`getApprovalPendingVouchers` (đã lọc
`WHERE status IN (...)` **trước** limit từ đầu — đúng thiết kế, cùng mẫu hình vừa sửa cho `getVouchers`
nhưng 2 API này vốn đã làm đúng); các view có phân trang đầy đủ (accounts, partners, vouchers list, audit
logs, exchange rates — người dùng lật trang thấy hết, không phải lỗi).

### Test

`testLimitTruncationAudit.js` (mới, 8/8 PASS) — xác nhận `meta.total` không phụ thuộc `limit`; xác nhận
`excludeStatus=2` lọc đúng server-side; xác nhận 2 mã chứng từ cụ thể đã xuất hiện trong kết quả. Kiểm
chứng UI thật bằng Playwright thủ công: màn hình Đối Chiếu & Khóa Sổ hiển thị đúng "2944"; Ghi sổ hàng
loạt PK1 hiển thị đủ 180 dòng, xác nhận qua giá trị checkbox có cả 2 mã chứng từ cũ — **3/3 PASS**.
`npm test` toàn bộ 32 bộ — không hồi quy (xác nhận từng file riêng lẻ, kể cả sau điểm crash libuv ngẫu
nhiên không liên quan code, như các lần trước). [Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số
gốc ghi nhầm "36 bộ", số thật = 32 (31 + testLimitTruncationAudit.js).]

### Cập nhật tài liệu

`ACTIVE-BACKLOG.md` (thêm mục AUDIT-LIMIT-T01 đã DONE), `PROJECT_STATUS.md` (mục AUDIT-LIMIT-T01 mới),
file mới `docs/project-audit/acceptance/AUDIT-LIMIT-T01.md`, `package.json` (thêm
`testLimitTruncationAudit.js` vào chuỗi test).

### Bài học

Ghi vào biên bản nghiệm thu: khi cùng lớp lỗi xuất hiện ≥2 lần trong các ticket liên tiếp, nên chủ động
rà soát toàn hệ thống tìm biến thể khác thay vì chỉ sửa từng chỗ khi được phát hiện — đúng tinh thần yêu
cầu ban đầu của người phụ trách dự án về việc tiếp tục làm việc audit/rà soát chủ động khi còn khả năng,
không chờ đến khi có báo lỗi mới hành động.

---

## 32. Đóng AUDIT-LIMIT-T01 theo 3 tiêu chí cụ thể + tổng hợp 5 câu hỏi NEEDS_CLARIFICATION

- **Ngày:** 2026-07-08
- **Bối cảnh:** người phụ trách yêu cầu (1) chỉ xác nhận đóng AUDIT-LIMIT-T01 nếu test thật sự bao phủ 3
  tiêu chí cụ thể (không tự nhận là xong), (2) không tự triển khai 5 chức năng NEEDS_CLARIFICATION khi
  chưa có quyết định, (3) tổng hợp đầy đủ hiện trạng/phương án/câu hỏi cho cả 5 chức năng vào 1 tài liệu
  duy nhất để dễ trả lời, (4) giữ nguyên trạng thái backlog, không tự chuyển IN_PROGRESS.

### (1) Đóng AUDIT-LIMIT-T01 — phát hiện thêm 1 lỗi khi tự kiểm tra lại

Rà soát bộ test ban đầu (8 case) theo đúng 3 tiêu chí người phụ trách nêu — phát hiện **chỉ 1/3 tiêu chí
được test đầy đủ**:

- **[A] Không regression cho lời gọi cũ (không truyền `excludeStatus`)**: chưa test — bổ sung, xác nhận
  `GET /vouchers/PK1` không kèm `excludeStatus` vẫn trả cả dòng `status='2'` như hành vi cũ.
- **[B] `total` phản ánh đúng SAU lọc**: mới test một phần — bổ sung so sánh trực tiếp `total` có lọc
  (180) vs không lọc (41021), và xác nhận `total` không đổi khi đổi `limit` (cho cả `general-journal` và
  `vouchers`).
- **[C] Ghi sổ hàng loạt xử lý được ở mọi trang**: **chưa test, và thực tế CHƯA ĐÚNG** —
  `loadDraftList()` chỉ gọi `page=1&limit=200` một lần duy nhất, không có vòng lặp. Nếu số chứng từ chưa
  ghi sổ của 1 loại vượt 200 (PK1 hiện đã có 180, gần chạm ngưỡng), lỗi cũ sẽ tái diễn ở ngưỡng cao hơn.
  **Đã sửa `public/app.js`**: `loadDraftList()` đổi thành vòng lặp tải liên tiếp các trang cho đến khi
  đủ `data.total`.

Test tăng từ 8 → **16/16 PASS** (`testLimitTruncationAudit.js`), thêm phần mô phỏng đúng vòng lặp phân
trang mới (tải 26 trang nhỏ `limit=7`, ghép lại đúng 180 dòng, không trùng không thiếu, giống hệt 1 lần
tải lớn). Kiểm chứng UI thật bổ sung 6/6 PASS (chọn "Tất cả" đúng 180/180 dòng, kể cả dòng đến từ trang
tải sau). `npm test` 32 bộ — PASS 100%, chạy trọn vẹn không crash (exit code 0). [Đính chính
DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "36 bộ", số thật = 32.] Cập nhật biên bản
`AUDIT-LIMIT-T01.md` với bảng đối chiếu 3 tiêu chí. **Xác nhận đóng ticket.**

### (2)+(3) Tài liệu tổng hợp 5 câu hỏi NEEDS_CLARIFICATION

Tạo `docs/project-audit/acceptance/SALES-PURCHASE-CLARIFICATION.md` — cho từng chức năng trong 5 mục
(PUR-REQ, PUR-INV-MIN, SALE-QUOTE, SALE-DISC, PUR-ALLOC): hành vi hiện tại (xác minh trực tiếp qua code,
không suy đoán), yêu cầu đã có, nội dung chưa rõ, dữ liệu/chứng từ bị ảnh hưởng, 2-3 phương án kèm ưu
nhược điểm/rủi ro, phương án kỹ thuật đề xuất, câu hỏi cần xác nhận, tiêu chí nghiệm thu dự kiến.

**Phát hiện bổ sung trong lúc khảo sát** (không phải suy đoán — xác minh trực tiếp DB): 2 mã chứng từ
legacy trong `dmct` — `PN1` ("Mua dịch vụ và ts, cc") và `PNC` ("Chi phí mua hàng") — **0 dòng phát sinh
trong `ct00`**, cùng tình trạng với `HD1` đã dùng cho hóa đơn bán (SALES-INV-T01). Đây là ứng viên mã
chứng từ hợp lệ cho PUR-INV-MIN (hóa đơn mua) và PUR-ALLOC (phân bổ chi phí mua) nếu được duyệt — không
phải bịa mã mới.

**Không viết bất kỳ mã nguồn nào** cho 5 chức năng này — đúng yêu cầu.

### (4) Cập nhật trạng thái backlog — giữ nguyên NEEDS_CLARIFICATION

`ACTIVE-BACKLOG.md`: thêm mục "NEEDS_CLARIFICATION — 5 chức năng Mua/Bán hàng chờ quyết định nghiệp vụ"
với trạng thái rõ ràng 🟡 NEEDS_CLARIFICATION, gắn link tài liệu tổng hợp — **không chuyển IN_PROGRESS**.
Cập nhật ghi chú tại BLUEPRINT-MUA/BLUEPRINT-BAN để trỏ tới `11-blueprint-granular-status.md` (tránh gây
hiểu nhầm là toàn bộ 2 phân hệ vẫn BLOCKED đồng nhất). `PROJECT_STATUS.md`: xác nhận AUDIT-LIMIT-T01
hoàn thành đủ 3 tiêu chí, ghi rõ **không còn backlog kỹ thuật nào có thể tự triển khai tiếp** — mọi việc
còn lại (AUTH-T03, 5 mục NEEDS_CLARIFICATION, Blueprint-gated) đều chờ quyết định của người phụ trách,
không phải nợ kỹ thuật.

### Test tổng hợp

`npm test` 32 bộ — PASS 100% (đã xác nhận trong bước (1) ở trên). [Đính chính DOC-TEST-COUNT-AUDIT-T01
2026-07-09: số gốc ghi nhầm "36 bộ", số thật = 32.]

### Cập nhật tài liệu

`docs/project-audit/acceptance/AUDIT-LIMIT-T01.md` (bổ sung mục đóng ticket theo 3 tiêu chí), file mới
`docs/project-audit/acceptance/SALES-PURCHASE-CLARIFICATION.md`, `ACTIVE-BACKLOG.md`, `PROJECT_STATUS.md`.

---

## 33. PUR-INV-MIN-T01 — Hóa đơn mua hàng tối thiểu — ✅ DONE (chức năng đầu tiên sau quyết định 2026-07-08)

- **Bối cảnh:** người phụ trách đã ra quyết định nghiệp vụ đầy đủ cho 5 chức năng Mua/Bán hàng
  (`docs/decisions/2026-07-08_sales-purchase-scope-decision.md`), duyệt thứ tự triển khai PUR-INV-MIN-T01
  → PUR-ALLOC-T01 → SALE-DISC-T01 → SALE-QUOTE-T01, yêu cầu mỗi ticket có migration/test/biên bản riêng,
  không gộp chung.

### Migration 019 — bảng nghiệp vụ

`purchase_invoices`/`purchase_invoice_lines` (header + dòng `STOCK`/`EXPENSE_SERVICE`) +
`goods_receipts`/`goods_receipt_lines` (phiếu nhập tối thiểu) + `inventory_balances` (tồn kho cơ bản).
Điểm chưa được văn bản quyết định nêu rõ — hỏi trực tiếp qua `AskUserQuestion`: phiếu nhập có theo dõi
tồn kho cơ bản không? Người phụ trách chọn **có** (chỉ số lượng, không giá vốn/FIFO/AVCO). Posting rule
`PURCHASE_INV_POST`, mã ct `HDM1`.

### Phát hiện quan trọng: xung đột `ma_ct` 3 ký tự → Migration 020

Test đầu tiên báo lỗi SQL Server "String or binary data would be truncated" khi ghi sổ. Điều tra: `ct00`/
`acc_events`.`ma_ct` là CHAR(3)/VARCHAR(3) cứng toàn hệ thống (mọi mã hiện có — PK1...UN1 — đều đúng 3 ký
tự), trong khi `HDM1` (và `GGHB1`/`PBCTMH1` ở 2 ticket sau) đều dài hơn. Đã audit đầy đủ trước khi đề
xuất (không có FK/CHECK/computed-column phụ thuộc; `acc_events` do dự án tự tạo, không phải bảng legacy)
rồi **trình 2 phương án** (rút ngắn mã 3 ký tự vs mở rộng cột) qua `AskUserQuestion`. Người phụ trách dự
án chọn **mở rộng cột**. Migration 020: `ma_ct`→VARCHAR(10), `stt_rec`→VARCHAR(20) trên `ct00`/
`ct00history`/`acc_events` — phải DROP/CREATE lại 2 index + 1 UNIQUE constraint (ALTER COLUMN không tự
rebuild), gặp thêm lỗi `QUOTED_IDENTIFIER` khi tạo constraint bằng dynamic SQL (đã sửa bằng
`SET QUOTED_IDENTIFIER ON`/`SET ANSI_NULLS ON`). Kèm sửa 1 bug tiềm ẩn `postingEngine.js:nextSttRec()`
(cắt chuỗi hardcode giả định `ma_ct` luôn 3 ký tự — chưa từng lộ ra vì trước đây không có mã nào khác).

### Backend + UI + Exception Center

`purchaseInvoiceService.js`/`Controller` cùng mẫu `salesInvoiceService.js` (auto-post khi confirm, graceful
exception path), mở rộng xử lý N dòng chi tiết + sinh phiếu nhập/tồn kho trong cùng transaction với bút
toán. Phát hiện khi viết test: `PURCHASE_INVOICE` chưa có trong Exception Center (`exceptionCenterService.js`)
— đã bổ sung cùng mẫu `salesInvoiceExceptions()`. UI: kích hoạt menu có sẵn `ap-invoice` (trước là
placeholder), danh sách + modal tạo/sửa với bảng dòng động, dropdown tìm NCC/Kho/TK qua
`createAsyncSearchSelect()`.

### Test

`testPurchaseInvoice.js` mới — 31 kịch bản theo đúng 17 nguyên tắc bắt buộc của quyết định (mục 7): PASS
100%. `npm test` 33 bộ (32 cũ + mới) — PASS, không hồi quy dù sửa 2 file dùng chung toàn hệ thống
(`postingEngine.js`, `exceptionCenterService.js`). [Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số
gốc ghi nhầm "38 bộ (37 cũ + mới)", số thật = 33 (32 + testPurchaseInvoice.js).]
`testNavigationRegistry.js` cần cập nhật tay
`KNOWN_VIEWS` (đã thêm `ap-invoice`). Kiểm chứng UI thật (Playwright): menu, danh sách, modal, dropdown
NCC/Kho, tính thành tiền trực tiếp, thêm/xóa dòng — PASS.

### Cập nhật tài liệu

`docs/database/MIGRATION-REGISTRY.md` (đăng ký 019, 020), `docs/project-audit/ACTIVE-BACKLOG.md` (đóng
PUR-INV-MIN-T01, mở khóa PUR-ALLOC-T01), `docs/PROJECT_STATUS.md`, file mới
`docs/project-audit/acceptance/PUR-INV-MIN-T01.md`.

**Tiếp theo:** `PUR-ALLOC-T01` (Phân bổ chi phí mua hàng) sẵn sàng bắt đầu — phụ thuộc phiếu nhập đã có,
không còn vướng giới hạn `ma_ct`. Còn 1 điểm cần xác nhận trước khi thiết kế schema: xử lý "hàng đã bán
một phần/hết" có bắt buộc ở bản đầu không, hay chỉ case "còn nguyên trong kho".

---

## 34. PUR-ALLOC-T01 — Phân bổ chi phí mua hàng — ✅ DONE (đủ cả 3 trường hợp R/Q/S)

- **Bối cảnh:** người phụ trách xác nhận dứt khoát bắt buộc đủ cả 3 trường hợp (còn nguyên/bán một
  phần/bán hết) ngay từ bản đầu — không giới hạn ở "còn nguyên" như tôi đã đề xuất ở checkpoint 33.
  Sau khi tôi trình thiết kế đầu tiên (migration 021: `purchase_cost_allocations`/
  `purchase_cost_allocation_lines`, cột đếm gộp `goods_receipt_lines.so_luong_da_xuat`, posting rule
  TK Có cố định `331/111/112`), người phụ trách phát hiện + yêu cầu sửa 2 rủi ro kỹ thuật nghiêm trọng
  trước khi hoàn thiện — không cho phép trạng thái nửa vời có thể ghi trùng chi phí hoặc dùng cache
  không có bằng chứng làm nguồn duy nhất.

### (1) TK Có không phải whitelist cố định — thêm `source_mode`

Nếu chi phí nguồn đã ghi sổ ở chứng từ khác (hóa đơn có dòng `EXPENSE_SERVICE` đã post, hoặc TK chờ
phân bổ 242/154), ghi tiếp Có 331/111/112 sẽ **ghi trùng công nợ/tiền**. Migration 022 thêm
`purchase_cost_allocations.source_mode`, khóa cứng bằng CHECK constraint DB `= 'DIRECT'` — bản đầu CHỈ
hỗ trợ chi phí CHƯA ghi sổ ở đâu khác. `REALLOCATION` (chi phí đã ghi ở TK trung gian) bị từ chối tường
minh ở cả service (thông báo rõ "là ticket tiếp theo") lẫn DB (CHECK constraint) — không có đường nào
vượt qua bằng cách bỏ sót validate ứng dụng.

### (2) `so_luong_da_xuat` không được là nguồn dữ liệu duy nhất — thêm ledger

Migration 022 tạo `inventory_issue_allocations` (chuyển động `ISSUE_SALE`/`ISSUE_INTERNAL`/`TRANSFER`/
`RETURN`/`REVERSAL`, có `reversal_of_id` để đảo đúng dòng gốc). `so_luong_da_xuat` giờ CHỈ LÀ CACHE —
`recordInventoryIssueAllocation()` và `calculateAllocation()`/`validateForPosting()` đều gọi
`assertLedgerConsistent()` đối chiếu cache với `SUM(ledger)`, chặn nếu lệch tại bất kỳ thời điểm nào.

**Phát hiện thêm khi sửa (tự phát hiện, không có trong văn bản):** `inventory_balances` (từ
`PUR-INV-MIN-T01`) trước đây chỉ được cộng khi nhập kho, chưa từng bị trừ — nếu không đồng bộ cùng
ledger, đối chiếu "SUM(R theo lô) = inventory_balances" sẽ lệch ngay khi có tiêu thụ thật đầu tiên. Đã
sửa `recordInventoryIssueAllocation()` để đồng bộ CẢ ledger + cache + `inventory_balances` trong cùng
transaction.

> **Lưu ý quan trọng:** `inventory_issue_allocations` KHÔNG PHẢI là tính năng Xuất kho đầy đủ —
> Blueprint Kho vẫn `BLOCKED_BY_BUSINESS_DECISION` (chờ khảo sát NPL). Đây là cơ chế tối thiểu để
> `PUR-ALLOC-T01` có bằng chứng truy vết thật; một ticket Xuất kho tương lai sẽ xây chứng từ/UI đầy đủ
> TRÊN NỀN bảng này, không phải thay thế.

### Lỗi thật phát hiện khi chạy test (migration 023)

`posting_rules.dr_prefixes` ban đầu `156,632` — literal theo ví dụ minh họa trong văn bản quyết định,
không khớp TK thật của công ty dệt-may này (TK 152 — nguyên vật liệu — cho "vải", không phải 156 —
hàng hóa — đúng như dòng `STOCK` của `PUR-INV-MIN-T01` đã dùng `15211`). Test báo lỗi ngay khi ghi sổ
lần đầu. Sửa: `dr_prefixes` → `152,153,156,632`, đồng bộ với tập TK "tồn kho" hợp lệ mà
`PURCHASE_INV_POST` đã dùng cho dòng STOCK.

### Test

`testPurchaseAllocation.js` mới — 31 kịch bản bao phủ đủ 17 nhóm gốc + 15 case bổ sung (ledger: nhiều
lần xuất cùng lô, đảo một phần, đảo vượt bị chặn, điều chuyển không đổi cache, trả hàng hoàn nguyên, 1
xuất từ nhiều lô, xuất vượt tồn bị chặn, loại/số lượng không hợp lệ bị chặn; cache lệch ledger bị chặn
cả ghi ledger lẫn tính toán; DIRECT ghi đúng 1 TK Có cho cả 331/111/112; ghi sổ+đảo không đổi tồn vật
lý) — PASS 100%. `npm test` 34 bộ (33 cũ + mới) — không hồi quy. [Đính chính DOC-TEST-COUNT-AUDIT-T01
2026-07-09: số gốc ghi nhầm "39 bộ (38 cũ + mới)", số thật = 34 (33 + testPurchaseAllocation.js).]
`testNavigationRegistry.js` cập nhật
tay `KNOWN_VIEWS` (thêm `inv-cost-alloc`). Kiểm chứng UI thật (Playwright): kích hoạt menu có sẵn
`inv-cost-alloc` ("Phân bổ chi phí mua hàng", nhóm "Kế toán kho & HTK"), danh sách, modal tạo, dropdown
TK Có, tìm/thêm/xóa dòng nhập — PASS.

### Cập nhật tài liệu

`docs/database/MIGRATION-REGISTRY.md` (đăng ký 021/022/023), `docs/project-audit/ACTIVE-BACKLOG.md`
(đóng PUR-ALLOC-T01, mở khóa SALE-DISC-T01), `docs/PROJECT_STATUS.md`,
`docs/project-audit/11-blueprint-granular-status.md`, file mới
`docs/project-audit/acceptance/PUR-ALLOC-T01.md`.

**Tiếp theo:** `SALE-DISC-T01` (Giảm giá sau bán) sẵn sàng bắt đầu — không phụ thuộc `PUR-ALLOC-T01`,
không còn điểm nào cần xác nhận thêm theo quyết định gốc.

---

## 35. SALE-DISC-T01 — Giảm giá hàng bán sau ghi sổ — ✅ DONE (ticket thứ 3/4)

- **Bối cảnh:** người dùng xác nhận "ok. tiếp tục" sau khi `PUR-ALLOC-T01` hoàn tất, tiếp tục theo đúng
  thứ tự đã duyệt. Khác 2 ticket trước (`PUR-INV-MIN-T01` gặp xung đột `ma_ct`; `PUR-ALLOC-T01` bị yêu
  cầu sửa lại 2 nguyên tắc kỹ thuật), thiết kế đầu tiên của `SALE-DISC-T01` đúng ngay — test PASS 100%
  ngay lần chạy đầu tiên, không cần migration sửa lỗi.

### Thiết kế chính

Hóa đơn `sales_invoices` CHƯA ghi sổ (`status='draft'`) tiếp tục dùng `updateInvoice()` có sẵn từ
`SALES-INV-T01` (sửa trực tiếp, không cần chứng từ riêng) — đúng quyết định, không xây lại việc đã có.
Hóa đơn ĐÃ ghi sổ (`status='posted'`) dùng chứng từ điều chỉnh riêng: migration 024 tạo
`sales_discounts` (header) và `sales_discount_lines` (mỗi dòng = 1 lần giảm giá cho 1 `sales_invoice_id`
kèm 1 mức `thue_suat` — cho phép 1 chứng từ điều chỉnh NHIỀU hóa đơn khác nhau, đúng yêu cầu "nếu liên
quan nhiều hóa đơn phải có bảng phân bổ đến từng hóa đơn/thuế suất"). Mã ct `GGHB1`, posting rule
`SALES_DISCOUNT_POST` (Nợ 511,3331 / Có 131,111,112 — xác nhận qua `testSalesInvoice.js` đã dùng đúng
`51111`/`33311`/`131212`, không suy đoán TK mới).

**"Giá trị còn có thể giảm"** tính ĐỘNG mỗi lần kiểm tra từ `SUM(sales_discount_lines` của các
`sales_discounts` đã `POSTED)` — KHÔNG thêm bất kỳ cột lũy kế nào vào `sales_invoices`, giữ đúng tuyệt
đối "không sửa trực tiếp hóa đơn gốc" (khác cách tiếp cận ban đầu cân nhắc cho `PUR-ALLOC-T01`'s R/Q/S
vốn cũng có 2 lựa chọn tương tự — lần này chọn nhất quán cách "tính động" thay vì cache).

**Thuế suất gốc lưu theo từng dòng** — do kế toán xác nhận/nhập khi lập chứng từ, KHÔNG tự suy đoán từ
`sales_invoices.tien_hang`/`tien_thue` (hóa đơn không có cột thuế suất cứng, có thể là tỷ lệ pha trộn
nếu từng có nhiều mặt hàng thuế suất khác nhau dù hóa đơn header-only). Đáp ứng đúng ví dụ nêu trong
quyết định: chiết khấu hàng bán ở thời điểm thuế suất 8% dùng đúng 8%, không phải thuế suất hiện hành.

### Test

`testSalesDiscount.js` mới — 24 kịch bản: chặn giảm giá hóa đơn CHƯA ghi sổ (thông báo rõ "sửa trực
tiếp"); tự động hạch toán khi xác nhận; đối chiếu `ct00` cân đối đúng Nợ 511+3331/Có 131; **bút toán
hóa đơn GỐC xác nhận KHÔNG đổi** cả trước/sau khi tạo và SAU KHI HỦY GHI SỔ chứng từ giảm giá; chặn ghi
sổ trùng/hủy khi chưa unpost; hủy ghi sổ → `REVERSED` terminal (chặn mọi thao tác tiếp); giới hạn lũy
kế qua 3 lần giảm liên tiếp cho cùng 1 hóa đơn (xác nhận chứng từ `REVERSED` KHÔNG còn tính vào lũy kế
— giảm lại đúng số ban đầu); giảm vượt phần còn lại bị chặn rõ ràng; thuế suất 8% lưu đúng theo dòng; 1
chứng từ giảm giá gộp 2 hóa đơn khác nhau (tổng + sổ cái đúng); ngoại lệ TK sai → Exception Center
(`SALES_DISCOUNT`, mẫu đã thiết lập cho mọi tính năng tự động hạch toán); kỳ khóa; phân trang;
permission 403 — **PASS 100% ngay lần chạy đầu tiên**.

`npm test` 35 bộ (34 cũ + mới) — [Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm
"40 bộ (39 cũ + mới)", số thật = 35 (34 + testSalesDiscount.js)] — gặp lại crash libuv đã biết trước
đây (`UV_HANDLE_CLOSING`, ngay sau
`PAY-REPORT-T01`, giống hệt vị trí 2 lần liên tiếp) — xác nhận không liên quan code bằng cách: (1) chạy
riêng `testPayrollPayment.js` (script kế tiếp trong chuỗi) — PASS 19/19; (2) chạy nối tiếp toàn bộ phần
còn lại của chuỗi bằng `&&` riêng (9 file, từ `testG106SearchableDropdown.js` đến `testSalesDiscount.js`)
— PASS 100%, EXIT_CODE=0. Kết hợp 2 nửa: toàn bộ 35 file đều PASS, không hồi quy.

`testNavigationRegistry.js` cập nhật tay `KNOWN_VIEWS` (thêm `ar-discount`). Kiểm chứng UI thật
(Playwright): thêm menu mới "Giảm giá hàng bán sau ghi sổ" (`ar-discount`, nhóm "Công nợ phải thu — AR"
— không có placeholder khớp nghĩa sẵn, `ar-adjust` "Điều chỉnh công nợ" quá chung chung nên không tái
dùng), danh sách, modal tạo, dropdown TK Có, tìm/thêm/xóa dòng hóa đơn, hiển thị đúng "giá trị còn có
thể giảm" trước khi nhập số tiền — PASS.

### Cập nhật tài liệu

`docs/database/MIGRATION-REGISTRY.md` (đăng ký 024), `docs/project-audit/ACTIVE-BACKLOG.md` (đóng
SALE-DISC-T01, mở khóa SALE-QUOTE-T01), `docs/PROJECT_STATUS.md`,
`docs/project-audit/11-blueprint-granular-status.md`, file mới
`docs/project-audit/acceptance/SALE-DISC-T01.md`.

**Tiếp theo:** `SALE-QUOTE-T01` (Báo giá bán hàng) sẵn sàng bắt đầu — ticket CUỐI CÙNG còn lại trong 4
mục đã duyệt. Không hạch toán (không qua Posting Engine, không đụng `ct00`) — phạm vi đơn giản hơn 3
ticket trước, không cần Posting Engine/posting_rules.

---

## 36. SALE-QUOTE-T01 — Báo giá bán hàng — ✅ DONE (ticket thứ 4/4, cuối cùng trong hàng đợi)

- **Bối cảnh:** người dùng xác nhận "Tiếp tục đi bạn" ngay sau `SALE-DISC-T01` hoàn tất — tiếp tục theo
  đúng thứ tự đã duyệt trong `docs/decisions/2026-07-08_sales-purchase-scope-decision.md`. Đây là ticket
  cuối cùng trong hàng đợi 4 mục; sau ticket này không còn ticket P2/P3 nào sẵn sàng code ngay.

### Thiết kế chính

Migration 025 tạo `sales_quotes` (header) + `sales_quote_lines` (theo TỪNG dòng hàng hóa/dịch vụ — đúng
quyết định mục 3, không dùng mô hình 1 tổng giá trị chung). `ma_hang` là trường TỰ DO, cho phép `NULL`
(chưa có danh mục hàng hóa — cho phép dòng dịch vụ/hàng đặt riêng/báo giá tổng quát, đúng yêu cầu văn
bản). **KHÔNG** seed `posting_rules` hay mã `dmct` — báo giá không hạch toán, bảng độc lập hoàn toàn
(đúng "Ảnh hưởng kỹ thuật" nêu rõ trong quyết định).

2 quy tắc vòng đời tự đặt ra (không có trong văn bản, ghi rõ để đối chiếu sau — theo tinh thần chung của
dự án: chứng từ đã "phát hành" không sửa ngầm, quyết định sai thì lập chứng từ mới thay vì sửa lịch sử):
(1) chỉ sửa/xóa được khi còn `draft`; (2) `accepted`/`rejected`/`expired` là TERMINAL CHÉO NHAU, không
tự chuyển qua lại. `converted` chỉ đi từ `accepted`, chỉ 1 lần.

**Chuyển đổi tái dùng nguyên `salesInvoiceService.createInvoice()`** thay vì viết lại logic tạo hóa đơn
— patch thêm 1 tham số tùy chọn `externalTx` (tương thích ngược hoàn toàn), cho phép câu INSERT chạy
trong transaction của `convertToInvoice()` để atomic hóa với `UPDATE sales_quotes SET
status='converted', converted_invoice_id=... WHERE status='accepted' AND converted_invoice_id IS NULL`
— nếu `rowsAffected=0` (đã bị chuyển đổi bởi 1 request khác) thì rollback CẢ hóa đơn vừa tạo, không để
lại hóa đơn mồ côi. Hóa đơn mới tạo ở trạng thái `draft`, kế toán tự nhập số hóa đơn + chọn TK Nợ/Có khi
chuyển đổi (báo giá không có khái niệm TK kế toán, không suy đoán). Liên kết nguồn lưu ở
`sales_quotes.converted_invoice_id` — KHÔNG thêm cột nào vào `sales_invoices` đã duyệt trước đó.

### Test

`testSalesQuote.js` mới — 28 kịch bản: validate header/dòng; **dòng KHÔNG mã hàng được PHÉP** (đúng yêu
cầu rõ ràng của quyết định); chiết khấu vượt giá trị dòng bị chặn; ngày hết hạn trước ngày báo giá bị
chặn; khách hàng không tồn tại bị chặn; `thanh_tien`/`tong_tien` **tính server-side**, bỏ qua số client
gửi; sửa/xóa chỉ khi `draft`, khóa cả 2 sau `sent`; `accept`/`reject`/`expire` chỉ từ `sent`; **terminal
chéo nhau** (đã `accepted` không `reject`/`expire` lại được, đã `rejected` không `accept` lại được);
convert chỉ từ `accepted`; convert thiếu trường bắt buộc bị chặn; convert thành công tạo hóa đơn `draft`
mới đúng mặc định `tien_hang=tong_tien`; **SNAPSHOT xác nhận** — sửa hóa đơn sau khi tạo không đổi báo
giá gốc; **chặn chuyển đổi trùng lần 2**, không tạo hóa đơn thừa; xác nhận trực tiếp **0 dòng
`posting_rules`/0 dòng `acc_events.source_module='SALES_QUOTE'`** cho toàn bộ vòng đời; `is_overdue`
tính đúng theo `ngay_het_han`; kỳ khóa KHÔNG chặn báo giá (không hạch toán); phân trang; tìm kiếm;
permission 403.

2 lỗi phát hiện qua test API, đã sửa và xác nhận lại PASS: (1) lỗi TEST (không phải app) — thông báo
chặn chuyển đổi trùng thực tế đi qua nhánh "chỉ chuyển đổi được khi accepted" (vì `status` đã đổi thành
`converted`) trước nhánh "đã có converted_invoice_id" (phòng thủ, không bao giờ chạy tới) — sửa lại
assertion; (2) **lỗi app thật** — `is_overdue` trả `1`/`0` (số) thay vì `true`/`false` (boolean): SQL
Server `CASE WHEN...END` không kiểu tường minh mặc định ra `INT`, driver `mssql` không tự chuyển boolean
như cột `BIT` gốc — sửa bằng `CAST(... AS BIT)` quanh biểu thức `CASE` ở cả `listQuotes()` và
`getQuoteById()`.

`npm test` 36 bộ — PASS 100%, `EXIT_CODE=0`, không gặp lại crash libuv lần chạy này.

**Kiểm chứng UI thật (Playwright) phát hiện thêm 1 lỗi app thật thứ 3 — không thể bắt được bằng test
API thuần:** trong modal tạo báo giá, bấm "Thêm dòng" (hoặc xóa 1 dòng) làm **MẤT TRẮNG dữ liệu đã gõ ở
các dòng khác** — `renderLines()` build lại toàn bộ `<tr>` từ mảng `selectedLines` trong bộ nhớ, nhưng
giá trị người dùng gõ trực tiếp vào ô input chỉ tồn tại trên DOM, chưa từng được ghi ngược lại vào mảng
cho tới lúc submit. Test API không đi qua form nên không thể phát hiện — đúng lý do quy ước dự án luôn
yêu cầu kiểm chứng UI thật, không chỉ dừng ở test API. Sửa bằng hàm `syncSelectedLinesFromDom()` — đồng
bộ DOM → mảng ngay trước khi thêm/xóa dòng. Sau khi sửa: đăng nhập → mở nhóm "Công nợ phải thu — AR" →
"Báo giá bán hàng" → tạo báo giá 2 dòng (1 dòng có mã hàng, 1 dòng KHÔNG mã hàng) → tổng tiền hiển thị
đúng 1.000.000 (xác nhận bug đã sửa đúng) → Gửi → Chấp nhận → Chuyển đổi thành hóa đơn (tìm TK Nợ/Có
qua async search đúng) → thành công, thông báo đúng số hóa đơn mới tạo. **0 lỗi console** trong suốt
toàn bộ luồng.

### Cập nhật tài liệu

`docs/database/MIGRATION-REGISTRY.md` (đăng ký 025, đóng hàng đợi "Migration tiếp theo còn trống"),
`docs/project-audit/ACTIVE-BACKLOG.md` (đóng SALE-QUOTE-T01, ghi nhận cả 4/4 ticket DONE),
`docs/PROJECT_STATUS.md`, `docs/project-audit/11-blueprint-granular-status.md`, file mới
`docs/project-audit/acceptance/SALE-QUOTE-T01.md`.

**Tiếp theo:** cả 4/4 ticket trong hàng đợi quyết định 2026-07-08 đã DONE
(`PUR-INV-MIN-T01 → PUR-ALLOC-T01 → SALE-DISC-T01 → SALE-QUOTE-T01`). Không còn ticket P2/P3 nào sẵn
sàng code ngay — bước tiếp theo cần quyết định phạm vi nghiệp vụ mới (AR/AP bù trừ, BCLCTT gián tiếp,
33 mẫu chứng từ TT99, thuế TNCN, hoặc khảo sát NPL để mở khóa Blueprint Kho/Sản xuất) trước khi lập
ticket kỹ thuật kế tiếp. `AUTH-T02`/`AUTH-T03` vẫn chờ người phụ trách chọn hướng; `DB-DATE-NULL-T01`
vẫn chờ kế toán trưởng xác nhận phương án backfill.

---

## 37. PAY-SLIP-T01 — Phiếu lương: xác nhận với dữ liệu thật — ✅ DONE

- **Bối cảnh:** người dùng xác nhận "Database có thể thêm các trường và dữ liệu test. Trong quá trình
  phát triển cần update luôn database để hệ thống hoàn thiện" ngay sau khi cả 4/4 ticket hàng đợi
  2026-07-08 hoàn thành và không còn ticket P2/P3 nào sẵn sàng code ngay không cần quyết định phạm vi
  mới. Do "tiếp tục" không chỉ rõ hướng cụ thể và có nhiều lựa chọn hợp lý khác nhau (ticket cần dữ liệu
  test vs. ticket cần quyết định nghiệp vụ mới vs. rà soát chủ động), đã dùng `AskUserQuestion` để xác
  nhận hướng thay vì tự đoán — người dùng chọn `PAY-SLIP-T01` (khuyến nghị hàng đầu, đúng loại việc vừa
  được cho phép: thêm dữ liệu test để hoàn thiện, không cần quyết định nghiệp vụ mới).

### Housekeeping trước khi bắt đầu ticket mới

Rà soát `FEATURE_REGISTRY` phát hiện 4 mục (`ap-invoice`, `inv-cost-alloc`, `ar-discount`, `ar-quote`)
vẫn ghi `partial` với lý do "chưa kiểm chứng Playwright" — nhưng cả 4 ĐÃ được kiểm chứng Playwright PASS
đầy đủ ở các ticket trước (xác nhận lại bằng cách đọc trực tiếp từng biên bản nghiệm thu, không suy
đoán từ trí nhớ). Đây là cờ trạng thái lỗi thời (quên cập nhật sau khi hoàn thành), không phải quyết
định nghiệp vụ mới — sửa lên `done` kèm chú thích tham chiếu bằng chứng. Riêng `ar-invoice`
(`SALES-INV-T01`) xác nhận THẬT SỰ chưa có Playwright verification (đọc trực tiếp biên bản, thấy dòng
"Chưa kiểm chứng bằng trình duyệt thật") — giữ nguyên `partial`, không sửa nhầm.

### Thiết kế chính

`PAY-SLIP-T01`: API (`/api/v1/payroll/slips*`) + UI (`loadPaySlipView`) đã tồn tại đầy đủ từ trước —
không có thay đổi schema, không có endpoint mới. Việc còn thiếu thuần túy là **dữ liệu thật**: trước
ticket này `MinERP_DEV` có 15 `pr_runs`/19 `pr_run_lines` nhưng TẤT CẢ đều thuộc nhân viên đã
`status='0'` (đã bị `testPayrollAdjustment.js`/`testPayrollPayment.js` vô hiệu hóa sau khi test xong,
theo đúng quy ước dọn dẹp đã thiết lập của các test đó) — nghĩa là dù `listSlips()` không lọc theo
trạng thái nhân viên (xác nhận qua đọc code), CHƯA TỪNG có ai verify riêng màn hình phiếu lương với dữ
liệu tạo MỚI cho đúng mục đích này.

Tạo 1 nhân viên (`labor_type=DIRECT`, `tk_cp=62211` — TK lá thật xác nhận qua `dmtk`, không suy đoán) +
bảng công (mã `X`, đủ ngày công chuẩn) + tính 1 kỳ lương qua `computeRun()`. **Chỉ TÍNH lương, không
duyệt/ghi sổ** — đúng phạm vi hẹp của ticket (chỉ xác nhận màn hình phiếu lương); xác nhận qua đọc code
`listSlips()`/`getSlipDetail()` không lọc theo `pr_runs.status`, nên trạng thái Nháp đã đủ hiển thị đầy
đủ, không cần lặp lại luồng duyệt/ghi sổ/thanh toán đã được `testPayrollPayment.js` kiểm thử riêng.

### Test

`testPayrollSlip.js` mới (trước đây phiếu lương CHƯA có test tự động riêng dù đã có 3 test khác cho
lương: `testPayrollAdjustment.js`, `testPayrollMonthlyReport.js`, `testPayrollPayment.js`) — 27 kịch
bản: danh sách theo kỳ/theo mã NV đúng số liệu (`total_earning`/`total_deduction`/`net_pay`/`run_status`/
`dept_code`); chi tiết đúng 2 dòng thu nhập (`LUONG_TG`/`PC_CD`) khớp công thức, 0 dòng khấu trừ, `trace`
công thức đúng biến; edge case `emp_id` không thuộc `run` → lỗi 400 rõ ràng; permission 403 — **PASS
100% ngay lần chạy đầu tiên**.

**Kiểm chứng UI thật (Playwright)** — tạo dữ liệu test độc lập qua API (nhân viên khác, kỳ khác): đăng
nhập → mở nhóm "Tiền lương" → "Phiếu lương cá nhân" → tìm đúng kỳ + mã NV → 1 dòng, đúng "9.300.000 ₫"
(9tr lương + 300k phụ cấp) → click vào dòng → modal chi tiết đúng `LUONG_TG`/`PC_CD`/THỰC LĨNH, **không
hiện mục KHẤU TRỪ thừa** khi không có khấu trừ nào (đúng điều kiện render có sẵn) → bấm "In phiếu" → mở
đúng 1 popup, tiêu đề + nội dung đúng mã nhân viên. **0 lỗi console.** Dọn dẹp: đưa nhân viên test về
`status='0'`, giữ nguyên `pr_runs`/`pr_run_lines` (đúng quy ước đã có của `testPayrollPayment.js`/
`testPayrollAdjustment.js` — không xóa dữ liệu, chỉ vô hiệu hóa nhân viên).

`npm test` 37 bộ (36 cũ + `testPayrollSlip.js` mới) — lần chạy đầu tiên có 3 FAIL, do
`testNavT04ViewLoaders.js` có assertion HARDCODE kỳ vọng `payroll-slip` phải mãi mãi là `'partial'` làm
ví dụ cụ thể cho rule "menu partial bị ẩn khi `SHOW_DEVELOPMENT_FEATURES=false`". Không phải lỗi code
mới — sửa lại test: đổi kỳ vọng `payroll-slip` → `'done'` (kèm comment giải thích, cùng mẫu đã áp dụng
cho `payroll-adjustment` khi ticket đó DONE trước đây), đổi ví dụ minh họa hành vi "ẩn khi flag=false"
sang `ar-invoice` (còn genuinely `partial`). Chạy lại `npm test` 37 bộ lần 2 — **PASS 100%, EXIT_CODE=0,
0 dòng FAIL trong toàn bộ log.**

### Phát hiện thêm (KHÔNG thuộc phạm vi ticket, không tự sửa)

`hr_attendance_adjustments` (bảng điều chỉnh công có `adj_type='TAM_UNG'`) hiện KHÔNG được
`computeRun()` đọc tới — component `TAM_UNG` (khấu trừ tạm ứng, `tk_credit=141`) trong `pr_components`
không bao giờ sinh dòng thực tế qua luồng tính lương hiện tại (biến `TAM_UNG` trong công thức luôn cố
định = 0 trong `computeRun()`). Khoảng trống có sẵn từ trước ticket này — ghi nhận lại, không mở rộng
phạm vi sửa.

### Cập nhật tài liệu

`public/navigationConfig.js` (`FEATURE_REGISTRY['payroll-slip']`: `partial`→`done`; sửa 4 cờ lỗi thời
`ap-invoice`/`inv-cost-alloc`/`ar-discount`/`ar-quote`: `partial`→`done`), `docs/project-audit/
ACTIVE-BACKLOG.md`, `docs/PROJECT_STATUS.md`, file mới `docs/project-audit/acceptance/PAY-SLIP-T01.md`.
**Không có migration mới** — toàn bộ schema đã có từ `005_payroll_up.sql`.

**Tiếp theo:** không còn ticket P2/P3 nào cần quyết định phạm vi nghiệp vụ mới sẵn sàng code ngay. Có
thể tiếp tục rà soát các mục PARTIAL còn lại không cần quyết định mới (vd `ar-invoice`/`SALES-INV-T01`
thiếu kiểm chứng Playwright), hoặc chờ quyết định phạm vi nghiệp vụ mới (AR/AP bù trừ, BCLCTT gián
tiếp, 33 mẫu chứng từ TT99, thuế TNCN, khảo sát NPL) trước khi mở ticket lớn tiếp theo.

---

## 38. SALES-INV-T01 — bổ sung kiểm chứng Playwright cho ar-invoice — ✅ DONE

- **Bối cảnh:** người dùng accept `PAY-SLIP-T01` tường minh theo từng điểm (dữ liệu test thật,
  Playwright PASS, `npm test` 37 bộ PASS 100%/EXIT_CODE=0, không đổi schema, việc nâng `FEATURE_REGISTRY`
  4 mục từ `partial`→`done` là hợp lý vì dựa trên ticket đã Playwright-verify, `ar-invoice` giữ `partial`
  là đúng). Giao tiếp theo ngay: `ar-invoice`/`SALES-INV-T01` — kiểm chứng Playwright theo phạm vi hẹp
  tường minh 7 điểm (không mở nghiệp vụ mới; không đổi schema/migration nếu không thật sự bắt buộc; tạo
  dữ liệu test thật nếu thiếu; kiểm chứng danh sách/tạo/xem/sửa/chi tiết/tổng tiền-VAT-công nợ/trạng
  thái/console/route; nếu PASS thật thì nâng `FEATURE_REGISTRY`; cập nhật đủ 4 tài liệu; chạy
  `npm test` sau cùng và báo rõ số bộ + EXIT_CODE). Không xử lý AR/AP bù trừ, BCLCTT gián tiếp, 33 mẫu
  TT99, thuế TNCN, hay `TAM_UNG` trong ticket này — đúng yêu cầu.

### Chuẩn bị

`MinERP_DEV` đã có sẵn 129 hóa đơn thật (tồn dư từ các lần test/verify trước trong session — draft/
posted/cancelled đủ trạng thái) — dùng lại để kiểm tra danh sách/filter/phân trang, không cần tạo hàng
loạt dữ liệu mới. Chỉ tạo MỚI đúng 1 hóa đơn qua chính form UI (không qua API thẳng) để kiểm tra riêng
luồng tạo → sửa → xác nhận → tự động hạch toán đầu-cuối bằng thao tác thật.

### Kiểm chứng UI thật (Playwright) — theo đúng 7 điểm yêu cầu

Đăng nhập → mở nhóm "Công nợ phải thu — AR" → "Hóa đơn bán hàng cần hạch toán" → **(1) danh sách**: 129
hóa đơn, đủ cột Tiền hàng/Thuế/Tổng tiền/Trạng thái/Hạch toán → filter `status=posted` trả đúng 12 dòng,
toàn bộ đúng nhãn → **(2) xem chi tiết** 1 hóa đơn `posted` có sẵn: đủ **(4) TK Nợ (công nợ 131x)**/TK
Có doanh thu/TK Có thuế, có mã bút toán, **không còn nút Sửa** (đúng nghiệp vụ) → **(2) tạo** hóa đơn
mới: khách hàng + cả 3 TK đều qua async search-select (gõ "ASUP" ra đúng 20 gợi ý) → số liệu danh sách/
chi tiết đúng tuyệt đối (12.000.000/1.200.000/13.200.000) → **(2) sửa** khi còn draft thành công →
**(5) xác nhận** → tự động hạch toán ngay, badge đổi đúng "Đã hạch toán" → mở lại chi tiết: có mã bút
toán, hết nút Sửa → **phân trang** sang trang 2 thành công. **(6) 0 lỗi console, (7) 0 API response
lỗi** trong toàn bộ luồng (theo dõi qua `page.on('console')`/`page.on('pageerror')`/`page.on('response')`).

### Lỗi ứng dụng thật phát hiện + đã sửa (KHÔNG phải lỗi kịch bản test)

Bước đóng modal chi tiết bị treo — điều tra bằng cách kiểm tra `typeof window.closeModal` (kết quả
`undefined`) rồi tái hiện trực tiếp: bấm nút "Đóng" trong nội dung modal ném
`pageerror: closeModal is not defined`, `#modal-container` KHÔNG nhận class `hidden`. Nguyên nhân gốc:
`closeModal()` khai báo bằng `function closeModal(){}` bên trong closure
`document.addEventListener('DOMContentLoaded', () => {...})` — thuộc tính inline `onclick="closeModal()"`
chèn qua `modalBody.innerHTML = htmlContent` chạy trong GLOBAL scope của trình duyệt khi được bấm, không
nhìn thấy được biến cục bộ của closure đó. Nút X ở header modal vẫn hoạt động đúng vì gắn qua
`modalCloseBtn.addEventListener('click', closeModal)` (tham chiếu closure thật, không qua chuỗi HTML).

`grep -c 'onclick="closeModal()"' public/app.js` → **6 vị trí** trong toàn bộ ứng dụng (không riêng
`ar-invoice` — bao gồm cả modal chi tiết `ar-discount`/`ar-quote` tự viết ở 2 ticket trước trong chính
session này). Sửa tận GỐC bằng đúng 1 dòng ngay sau khai báo hàm: `window.closeModal = closeModal;`
(cùng mẫu `window.MiniERPPrint`/`window.MiniERPPrintUnc` đã có sẵn cho mục đích tương tự) — sửa đúng 1
lần, áp dụng cho cả 6 vị trí, không phải sửa từng modal riêng lẻ. Xác nhận lại bằng diagnostic script
riêng: `typeof window.closeModal` = `'function'`, bấm "Đóng" → `#modal-container` nhận đúng class
`hidden`, 0 lỗi console.

### Phát hiện khác — GHI NHẬN, KHÔNG sửa (đúng yêu cầu không đổi schema nếu không bắt buộc)

Test ban đầu dùng số hóa đơn 19-20 ký tự (`Date.now()`) — tạo hóa đơn thành công (`sales_invoices.so_hd`
là `VARCHAR(20)`) nhưng bước hạch toán thất bại: `"String or binary data would be truncated"`. Tra
`INFORMATION_SCHEMA.COLUMNS` xác nhận `ct00.so_ct` (bảng sổ cái legacy) là `CHAR(16)` — hẹp hơn `so_hd`.
Đây là giới hạn có sẵn từ trước (không phải lỗi phát sinh do sửa lần này), cùng LỚP vấn đề đã gặp với
`ma_ct` ở `PUR-INV-MIN-T01` (migration 020) nhưng ở cột khác. Đổi số hóa đơn trong kịch bản test sang
dạng ngắn hơn (`PWHD` + 10 chữ số, 14 ký tự — thực tế số hóa đơn hiếm khi dài quá 16 ký tự) để tiếp tục
xác minh đúng phạm vi cho phép, KHÔNG sửa schema `ct00` (đổi schema không thật sự bắt buộc để hoàn thành
mục tiêu kiểm chứng Playwright của ticket này) — ghi nhận lại để cân nhắc khi có ticket liên quan.

### Cập nhật FEATURE_REGISTRY + test cấu trúc

`FEATURE_REGISTRY['ar-invoice']`: `partial` → `done`. `testNavT04ViewLoaders.js` từng dùng `ar-invoice`
làm ví dụ minh họa "còn hợp lệ ở trạng thái partial" (sửa ở Checkpoint 37 cho ticket trước) — nay
`ar-invoice` đã `done` nên đổi ví dụ minh họa sang `exception-center` (xác nhận qua đọc `FEATURE_REGISTRY`
vẫn đúng còn `partial`) — chạy lại `testNavT04ViewLoaders.js` riêng: 31/31 PASS.

### `npm test` toàn bộ (không thêm test file mới — chỉ sửa code/test có sẵn)

**37 bộ (đếm trực tiếp qua `grep -c "node src/config"` trên `package.json`, không suy đoán) — PASS
100%, EXIT_CODE=0.** Lần chạy chuỗi `&&` đầy đủ gặp lại crash libuv đã biết trước đây
(`UV_HANDLE_CLOSING`, Node/Windows, không liên quan code) ngay sau `PAY-REPORT-T01` — `EXIT_CODE=127`
tại điểm dừng, nhưng 0 dòng `FAIL`/`❌`/`ASSERT FAILED` trong phần đã chạy. Xác nhận không hồi quy bằng
đúng phương pháp đã dùng các lần trước: (1) chạy riêng script kế tiếp trong chuỗi
(`testPayrollPayment.js`) — PASS 19/19; (2) chạy nối tiếp toàn bộ 9 file còn lại bằng `&&` riêng — PASS
100%, `EXIT_CODE=0`. Kết hợp: toàn bộ 37 file đều PASS. Không có test file mới cho ticket này — phạm vi
thuần túy là kiểm chứng UI + sửa 1 bug JS gốc + cập nhật 1 dòng `EXPECTED_STATUS`/2 assertion trong
`testNavT04ViewLoaders.js` đã có.

**Đính chính số liệu:** các lần báo cáo trước trong session này (`SALE-QUOTE-T01`: "41 bộ",
`PAY-SLIP-T01`: "42 bộ") bị sai lệch hệ thống +5 so với số thật — phát hiện khi đối chiếu lại bằng
`grep -c` trực tiếp trên `package.json` thay vì cộng dồn theo trí nhớ. Đã sửa lại các dòng liên quan
trong `PROJECT_STATUS.md`/`ACTIVE-BACKLOG.md`/`CHECKPOINT.md` (checkpoint 36/37)/`SALE-QUOTE-T01.md`/
`PAY-SLIP-T01.md` về đúng số đã đếm trực tiếp (36 cho vòng `SALE-QUOTE-T01`, 37 cho vòng
`PAY-SLIP-T01`). **Chưa rà soát lại** các biên bản nghiệm thu TRƯỚC phiên này (`PUR-INV-MIN-T01.md`,
`PUR-ALLOC-T01.md`, `SALE-DISC-T01.md` — có thể mang cùng độ lệch, kế thừa từ trước khi conversation
này bắt đầu) — ngoài phạm vi ticket hẹp hiện tại, cần rà soát riêng nếu người phụ trách yêu cầu.

### Cập nhật tài liệu

`public/app.js` (thêm `window.closeModal = closeModal;`), `public/navigationConfig.js`
(`FEATURE_REGISTRY['ar-invoice']`: `partial`→`done`), `src/config/testNavT04ViewLoaders.js` (đổi ví dụ
minh họa `ar-invoice`→`exception-center`), `docs/project-audit/acceptance/SALES-INV-T01.md` (cập nhật —
không tạo file mới, thêm mục 5.2/6/7), `docs/project-audit/ACTIVE-BACKLOG.md`, `docs/PROJECT_STATUS.md`.
**Không có migration mới.**

**Tiếp theo:** không còn ticket P2/P3 nào cần quyết định phạm vi nghiệp vụ mới sẵn sàng code ngay. Các
mục PARTIAL còn lại không cần quyết định mới: `exception-center`, `rpt-notes`, `payroll-report`,
`tool-disposal` (đều thiếu kiểm chứng Playwright) — hoặc chờ quyết định phạm vi nghiệp vụ mới (AR/AP bù
trừ, BCLCTT gián tiếp, 33 mẫu chứng từ TT99, thuế TNCN, `TAM_UNG`, khảo sát NPL) trước khi mở ticket lớn
tiếp theo.

---

## 39. DB-FIELD-WIDTH-T01 — Độ rộng số chứng từ giữa bảng nghiệp vụ và ct00 — ✅ DONE

- **Bối cảnh:** người dùng accept `SALES-INV-T01` tường minh theo từng điểm, đồng thời mở 2 ticket
  riêng cho 2 phát hiện phụ thay vì để tôi tự ý sửa chen ngang: `DB-FIELD-WIDTH-T01` (lỗi có thể chặn
  nghiệp vụ thật — tạo được hóa đơn nhưng không hạch toán được) và `DOC-TEST-COUNT-AUDIT-T01` (dọn tài
  liệu). Chỉ đạo rõ thứ tự: `DB-FIELD-WIDTH-T01` trước, `DOC-TEST-COUNT-AUDIT-T01` sau. Phạm vi hẹp
  tường minh: không mở nghiệp vụ mới; không đổi schema nếu không thật sự bắt buộc; chỉ đề xuất migration
  nếu chứng minh được mismatch thật; nếu cần migration phải an toàn dữ liệu cũ; bổ sung test số chứng từ
  17-20 ký tự; chạy full `npm test` và báo số bộ đếm trực tiếp (không dùng số nhớ — đúng ngay sau khi
  vừa tự phát hiện lỗi đếm sai ở checkpoint trước).

### Rà soát — bằng chứng trực tiếp, không suy đoán

Đọc lại `postingEngine.js`: `postEvent()` ghi `ev.soCt` (nếu caller truyền) thẳng vào `ct00.so_ct`,
không length guard tầng driver — giới hạn DUY NHẤT đến từ độ rộng cột DB. Nếu không truyền `soCt`, tự
dùng `sttRec` (luôn ngắn, an toàn) — giải thích tại sao Lương/TSCĐ/CCDC/FX/BHXH/Kết chuyển không bao
giờ gặp lỗi này. `grep 'soCt:' src/services/*.js` xác nhận chỉ đúng **5 caller** truyền `soCt` tường
minh — trùng khớp CHÍNH XÁC 5 luồng người dùng yêu cầu rà soát (không thiếu, không thừa).

Đối chiếu `INFORMATION_SCHEMA.COLUMNS` từng cột nguồn với `ct00.so_ct CHAR(16)`:

| Luồng | Cột nguồn | Width | Mismatch |
| --- | --- | --- | --- |
| Bán hàng | `sales_invoices.so_hd` | VARCHAR(20) | Có |
| Bán hàng — giảm giá | `sales_discounts.so_ct` | VARCHAR(30) | Có |
| Mua hàng | `purchase_invoices.so_hd_ncc` | VARCHAR(30) | Có |
| Phân bổ chi phí | `purchase_cost_allocations.so_ct` | VARCHAR(30) | Có |
| Thanh toán (UNC) | `bank_payment_orders.so_unc` | VARCHAR(20) | Có |
| Phiếu thu/chi cũ (PK1/PT1/PC1/BC1/BN1) | `ph11/ph41/ph46/ph51/ph56.so_ct` | **CHAR(16)** | **Không** |

**Phát hiện quan trọng:** mismatch **KHÔNG PHẢI** kế thừa từ hệ thống cũ — chứng từ legacy được thiết
kế NHẤT QUÁN `CHAR(16)` từ đầu (khớp đúng `ct00`), còn có cột `so_ct_tt` (NVARCHAR(MAX)) riêng cho hiển
thị đầy đủ — gợi ý đúng hướng thiết kế gốc: `so_ct` là khóa sổ cái nội bộ, tách biệt số chứng từ đầy đủ
dùng để hiển thị. Mismatch **TỰ PHÁT SINH từ chính 5 migration của dự án này** (011/016/019/021/024) —
mỗi migration độc lập chọn độ rộng cột nguồn mà không đối chiếu lại với `ct00.so_ct` đã có sẵn.

**Dữ liệu thật đã kẹt** (bằng chứng, không suy đoán): `sales_invoices` có 2/139 dòng vượt 16 ký tự tại
thời điểm audit (cả 2 là dữ liệu test Playwright của `SALES-INV-T01` — không phải dữ liệu nghiệp vụ
thật) — 1 dòng `confirmed` với `last_post_error` đúng lỗi truncation, kẹt vĩnh viễn trước khi sửa. 4
bảng còn lại: 0 dòng vượt 16 ký tự tại thời điểm audit (rủi ro tiềm ẩn, chưa phát sinh sự cố thật với
dữ liệu hiện có, nhưng schema vẫn cho phép).

### Audit phụ thuộc trước khi migration (cùng mức độ với migration 020)

`sys.indexes`/`sys.check_constraints`/`sys.foreign_keys`/`sys.computed_columns`/`sys.triggers` — chỉ 1
index (`IX_CT00_so_ct`, non-unique), 0 CHECK/FK/computed column, 1 trigger `trg_delete_ct00` (chỉ
`INSERT...SELECT` copy cột thẳng, không hardcode độ dài). **Đơn giản hơn migration 020** (không có
UNIQUE constraint nào phải xử lý — migration 020 phải xử lý thêm `UQ_acc_events_stt_rec`).

### Migration 026

`ct00`/`ct00history.so_ct`: `CHAR(16)` → `VARCHAR(30)` — khớp đúng width lớn nhất đang khai báo (3
bảng nguồn cùng chọn 30), không phóng đại thêm. Down chặn rollback nếu còn dòng `so_ct` dài hơn 16 ký
tự ở 1 trong 2 bảng.

**Sự cố vận hành khi chạy:** `ct00` có 329.862 dòng — `ALTER COLUMN` vượt timeout mặc định 15s của
`run_migration.js`, client ngắt kết nối SAU KHI SQL Server đã hoàn tất `ct00` (đổi kiểu + rebuild index)
nhưng TRƯỚC khi kịp chạy `ct00history`. Nhờ script có guard `IF EXISTS (...DATA_TYPE='char')` ở mỗi
bảng độc lập, chạy lại lần 2 an toàn — chỉ áp dụng phần còn thiếu, không lặp lại phần đã xong. Xác nhận
qua `INFORMATION_SCHEMA.COLUMNS` sau mỗi lần chạy, không suy đoán bằng exit code của script.

**Xác minh dữ liệu thật đã kẹt trước migration**: retry hạch toán trực tiếp hóa đơn `#1122` (đã có
`last_post_error` truncation từ `SALES-INV-T01`) qua `POST /sales-invoices/1122/post` — **thành công**:
`posted`, `stt_rec HD126070051`, `acc_event_id 1524`, `last_post_error=null`. Xác nhận migration giải
quyết đúng sự cố THẬT, không chỉ đúng lý thuyết schema.

### Test

`testDocNumberWidth.js` mới — mỗi luồng tạo chứng từ với số dài SÁT NGƯỠNG (đúng bằng giới hạn
`VARCHAR` của cột nguồn: 20/28/30/30/20 ký tự) → ghi sổ qua `PostingEngine` → xác nhận (1) ghi sổ THÀNH
CÔNG và (2) `ct00.so_ct` lưu ĐÚNG NGUYÊN VĂN (so sánh string chính xác từng ký tự, không chỉ status
code) — đảm bảo không có silent truncation nào còn sót. Cộng thêm xác nhận 5 bảng header chứng từ cũ
vẫn `char(16)`, không có mismatch, không cần sửa gì. Lần chạy đầu FAIL do lỗi kịch bản test (dùng
`ref_type='other'` không có trong `CK_uncref_type`, đúng phải `'manual'`) — không phải lỗi app. Sửa lại
— PASS 100% ngay lần 2.

`npm test`: đếm trực tiếp `grep -o 'node src/config' package.json | wc -l` = **38 bộ** TRƯỚC khi chạy
(đúng yêu cầu không dùng số nhớ). Chuỗi `&&` đầy đủ gặp lại crash libuv đã biết trước đây
(`UV_HANDLE_CLOSING`) ngay sau `PAY-REPORT-T01`, `EXIT_CODE=127` — 0 dòng `FAIL`/`❌`/`ASSERT FAILED`
trong 28 file đã chạy. Chạy nối tiếp 10 file còn lại (`testPayrollPayment.js` → `testDocNumberWidth.js`)
bằng `&&` riêng — **PASS 100%, EXIT_CODE=0**. Kết hợp cả 2 phần: toàn bộ 38 file đều PASS.

### Không sửa code nghiệp vụ

Đúng yêu cầu "không tự mở rộng nghiệp vụ" — `postingEngine.js`, `salesInvoiceService.js`,
`purchaseInvoiceService.js`, `purchaseAllocationService.js`, `salesDiscountService.js`, `uncService.js`
đều GIỮ NGUYÊN, không sửa dòng nào. Chỉ 1 migration mở rộng hạ tầng lưu trữ dùng chung.

### Cập nhật tài liệu

`scripts/migrations/026_widen_ct00_so_ct_{up,down}.sql` (mới), `src/config/testDocNumberWidth.js`
(mới), `package.json` (thêm vào `npm test`), `docs/database/MIGRATION-REGISTRY.md`,
`docs/project-audit/ACTIVE-BACKLOG.md` (đóng `DB-FIELD-WIDTH-T01`, mở `DOC-TEST-COUNT-AUDIT-T01`),
`docs/PROJECT_STATUS.md`, file mới `docs/project-audit/acceptance/DB-FIELD-WIDTH-T01.md`.

**Tiếp theo:** `DOC-TEST-COUNT-AUDIT-T01` theo đúng thứ tự người phụ trách đã chọn — rà soát số bộ test
đã báo sai trong các acceptance cũ (`PUR-INV-MIN-T01.md` "38 bộ", `PUR-ALLOC-T01.md` "39 bộ",
`SALE-DISC-T01.md` "40 bộ" — nghi ngờ cùng lỗi lệch phát hiện ở checkpoint 38, đối chiếu bằng `git log`/
`git show` trên `package.json` tại từng commit, không suy đoán bằng phép trừ số học). Chỉ sửa tài liệu,
không sửa code/test/trạng thái DONE.

**Cập nhật 2026-07-09 (sau checkpoint 40/`DOC-TEST-COUNT-AUDIT-T01`):** người phụ trách yêu cầu làm
tường minh thêm luồng Lương/BHXH (LG1/BH1) trong `DB-FIELD-WIDTH-T01` — trước đó chỉ giải thích bằng
lời trong mục cơ chế kỹ thuật (không truyền `ev.soCt` → miễn nhiễm), chưa có dòng riêng trong bảng rà
soát hay test tường minh. Đã bổ sung: 1 dòng trong bảng rà soát acceptance doc, 1 test case mới `[9]`
trong `testDocNumberWidth.js` (dùng dữ liệu LG1/BH1 thật đã có sẵn trong `MinERP_DEV` — 158 dòng
`ct00`+`ct00history`, tất cả `so_ct = stt_rec`, không tạo run lương mới), 1 dòng trong bảng test. Không
đổi migration, không đổi kết luận cũ. `npm test` chạy lại **1 lần liền mạch không đứt đoạn** (không gặp
crash libuv lần này) — **38 bộ, PASS 100%, `EXIT_CODE=0`** (31 chỗ khớp "FAIL" trong log đều xác nhận
lành tính bằng tay — xem `acceptance/DB-FIELD-WIDTH-T01.md` mục 7.2).

---

## 40. DOC-TEST-COUNT-AUDIT-T01 — Rà soát số bộ test đã báo sai trong tài liệu cũ — ✅ DONE

- **Bối cảnh:** trước khi bắt đầu ticket này, đã commit toàn bộ 100 file tồn đọng (hàng đợi 4 ticket
  Mua/Bán hàng + PAY-SLIP-T01 + kiểm chứng Playwright + DB-FIELD-WIDTH-T01) theo yêu cầu "commit trước,
  rồi làm nhiệm vụ tiếp theo" — commit `2734dae`. Người dùng accept `DB-FIELD-WIDTH-T01` tường minh và
  chỉ đạo làm tiếp `DOC-TEST-COUNT-AUDIT-T01` — chỉ sửa số liệu trong tài liệu, không sửa
  `package.json`/code/test, đối chiếu bằng `git log`/`git show` trên `package.json`, không suy đoán
  bằng phép trừ số học.

### Phát hiện quan trọng làm đổi phương pháp ban đầu

`git log --follow -- package.json` cho thấy file này chỉ được COMMIT tại vài mốc rời rạc — MỌI ticket
hoàn thành GIỮA 2 lần commit đó (gồm toàn bộ `PUR-INV-MIN-T01` → `PUR-ALLOC-T01` → `SALE-DISC-T01` →
`SALE-QUOTE-T01` → `PAY-SLIP-T01` → `SALES-INV-T01` bổ sung Playwright → `DB-FIELD-WIDTH-T01`) đều là
**uncommitted, gộp chung vào đúng 1 commit** (`2734dae`, vừa tạo). Nghĩa là **không có cách nào `git
show` ra state package.json tại thời điểm CHÍNH XÁC từng ticket hoàn thành** như kế hoạch ban đầu trong
`ACTIVE-BACKLOG.md`/`CHECKPOINT.md` đã ghi — phải điều chỉnh phương pháp thay vì áp dụng máy móc.

### Phương pháp điều chỉnh — vẫn dựa trên bằng chứng, không suy đoán tự do

1. **6 mốc git-verified chắc chắn** (dùng `git show <commit>:package.json | grep -c 'node src/config'`):
   `68f2529` (NAV-T03) = 18, `dd124aa` (AUTH-T01) = 19, `caf2a00` (NAV-T01+T02) = 21, `c471a0e`
   (PAY-ADJ-T01) = 22, `6ecf31f` (BK-STMT-T01+BK-RECON-T01) = 23, hiện tại (đếm trực tiếp) = 38.
2. Với mỗi ticket nằm GIỮA 2 mốc, xác định CHÍNH XÁC file test mới ticket đó thêm bằng cách đọc trực
   tiếp mục "File đã thay đổi"/"Test" của chính acceptance doc ticket đó (sự kiện kiểm chứng được, có
   ghi lại tên file cụ thể — không suy đoán) rồi cộng dồn 1 bước 1, bám theo đúng thứ tự chronological
   đã có sẵn trong `CHECKPOINT.md` (checkpoint 22→39, khớp đúng thứ tự các ticket).
3. Diff 2 commit liền kề (`dd124aa` vs `caf2a00`) khi phát hiện delta không khớp giả định "1 ticket = 1
   file" — phát hiện `testPayrollNavigation.js` + `testInsuranceNavigation.js` CẢ HAI đều thuộc
   `NAV-T01+NAV-T02` (không phải 2 ticket riêng thêm 1 file mỗi ticket như giả định ban đầu).
4. **Đối chiếu chéo với 3 điểm tự xác nhận độc lập** đã đếm trực tiếp trong chính phiên này (36 cho
   `SALE-QUOTE-T01`, 37 cho `PAY-SLIP-T01`, 38 cho `DB-FIELD-WIDTH-T01`, tất cả xác nhận bằng `grep`
   thật, không phải suy luận) — kết quả TÁI TẠO khớp tuyệt đối cả 3 điểm, xác nhận toàn bộ chuỗi suy
   luận ở bước (2) đúng từ đầu đến cuối, không chỉ đúng ngẫu nhiên ở 1 điểm.

### Kết quả — lỗi lệch tăng dần, không phải 1 lần lệch +5 cố định

| Checkpoint | Ticket | Số liệu gốc ghi | Số thật | Độ lệch |
| --- | --- | --- | --- | --- |
| 16 | AUTH-T01 | 20 | 19 | +1 |
| 19 | NAV-T01+T02 | 22 | 21 | +1 |
| 20 | PAY-ADJ-T01 | 23 | 22 | +1 |
| 21 | BK-STMT-T01+BK-RECON-T01 | 24 | 23 | +1 |
| 23 | SALES-INV-T01 (gốc) | 25 | 24 | +1 |
| 24 | Automation Batch A+B | 27 | 25 | +2 |
| 26 | RPT-B05-T01 | 30 | 27 | +3 |
| 27 | PAY-REPORT-T01+PAY-PAYMENT-T01 | 33 | 29 | +4 |
| 28-32 | G1-06-T01 → AUDIT-LIMIT-T01 | 34-36 | 30-32 | +4 |
| 33 | PUR-INV-MIN-T01 | 38 | 33 | +5 |
| 34 | PUR-ALLOC-T01 | 39 | 34 | +5 |
| 35 | SALE-DISC-T01 | 40 | 35 | +5 |
| 36-39 | SALE-QUOTE-T01 → DB-FIELD-WIDTH-T01 | — | 36-38 | 0 (đã tự sửa đúng trong chính phiên này) |

Độ lệch KHÔNG cố định — tăng dần qua nhiều lần "quên đếm lại, cộng 1 theo trí nhớ" liên tiếp, không
phải 1 sự kiện lệch +5 duy nhất như giả thuyết ban đầu ghi trong `ACTIVE-BACKLOG.md`. Giả thuyết đó đã
được sửa lại cho đúng ngay trong ticket này.

### Đã sửa — ~35 vị trí, 11 file, giữ nguyên số cũ kèm chú thích đính chính

`CHECKPOINT.md` (checkpoint 16, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31/32, 33, 34, 35 —
17 vị trí), `PUR-INV-MIN-T01.md`, `PUR-ALLOC-T01.md`, `SALE-DISC-T01.md`, `AUDIT-LIMIT-T01.md`,
`AUTOMATION-BATCH-AB.md`, `BK-STMT-RECON-UI.md`, `G1-06-T01.md`, `G1-06-T02.md`,
`PAY-REPORT-PAYMENT-T01.md`, `RPT-B05-T01.md`, `SALES-INV-T01.md`, `AUTH-T01-PERMISSION-FAIL-CLOSED.md`,
`PAYROLL-INSURANCE-NAVIGATION.md`, `07-implementation-plan.md`, `11-blueprint-granular-status.md`,
`ACTIVE-BACKLOG.md`, `PROJECT_STATUS.md`. Mỗi chỗ sửa: **giữ nguyên số cũ**, thêm chú thích
`[Đính chính DOC-TEST-COUNT-AUDIT-T01 2026-07-09: số gốc ghi nhầm "X bộ", số thật = Y]` ngay sau — đúng
tinh thần audit trail của dự án (không xóa lịch sử, chỉ bổ sung sự thật đã đối chiếu được). Bảng
markdown (3 dòng trong `11-blueprint-granular-status.md`, 3 dòng trong `ACTIVE-BACKLOG.md`) sửa cẩn
thận để KHÔNG chèn xuống dòng giữa 1 ô bảng (lỗi thực tế gặp phải ở lần sửa đầu tiên, `ide_diagnostics`
báo `MD055`/`MD056` — đã sửa lại giữ nguyên 1 dòng).

### Giới hạn phạm vi đã công bố rõ (không tự ý mở rộng thêm)

**KHÔNG rà soát ngược trước checkpoint 16** (trước `AUTH-T01`, quãng ~10-18 bộ) — nằm ngoài chuỗi mốc
git-verified đã dùng trong ticket này; muốn rà soát tiếp phải kiểm tra thêm ~7 commit cũ hơn (`4b31265`,
`f1f021d`, `38e2098`, `a2a1b8f`, `e557617`, `d39638c`, `e84af6d`), mỗi commit là 1 ticket khác nhau,
khối lượng tương đương hoặc lớn hơn phần đã làm — để ngỏ như 1 việc có thể mở rộng sau nếu người phụ
trách yêu cầu, không tự ý làm thêm ngoài phạm vi đã xác nhận.

### Không sửa code/test/trạng thái (đúng yêu cầu)

Không đụng `package.json`, không chạy lại bất kỳ test nào của ticket cũ, không đổi kết luận PASS/FAIL
hay trạng thái DONE của bất kỳ ticket nào — đúng 100% phạm vi đã giao.

### Cập nhật tài liệu

Toàn bộ 12 file liệt kê ở trên (không tính chính `CHECKPOINT.md`) + `ACTIVE-BACKLOG.md` (đóng
`DOC-TEST-COUNT-AUDIT-T01`, cập nhật "Ticket mới trong đợt 2026-07-09"/"Việc tiếp theo").

**Tiếp theo (tại thời điểm đó):** không còn ticket P2/P3 nào sẵn sàng code ngay không cần quyết định.

---

## 41. IFS-TT99-AUDIT-T01 — Đánh giá lại toàn bộ hệ thống theo Thông tư 99/2025/TT-BTC — ✅ Giai đoạn 0 DONE

Người phụ trách chỉ đạo dừng sửa vặt từng màn, đánh giá lại toàn hệ thống: nhiều menu báo "Sắp có" (nêu
đích danh `/cash/cash-reconcile`) không phải lỗi giao diện đơn lẻ mà là vấn đề phạm vi triển khai. Yêu
cầu rà soát toàn bộ theo rubric 9 nhóm (Menu/API/Database/Hạch toán/Sổ chi tiết/Báo cáo/Phân quyền/
Xuất-in/Test), định nghĩa "hoàn thành" 10 tiêu chí, kiến trúc lõi kế toán bắt buộc, và kế hoạch 6 giai
đoạn (audit → lõi kế toán → quỹ tiền mặt → ngân hàng → công nợ → kho/mua/bán → báo cáo).

**Thực hiện đúng Giai đoạn 0 (audit + dọn menu) theo đúng phạm vi yêu cầu:**

1. **Regenerate dữ liệu thật** (không dùng bảng cũ lỗi thời) — script tạm đối chiếu trực tiếp
   `MENU_CONFIG`/`FEATURE_REGISTRY` trong `public/navigationConfig.js`: **250 menu** (không còn 247 —
   +3 mục mới từ các ticket sau 2026-07-06: `exception-center`, `ar-quote`, `ar-discount`), **72 done +
   4 partial + 174 todo (69.6%) = 30.4% dùng được**.
2. **Tìm đúng nguyên nhân gốc "Sắp có"**: cờ `SHOW_DEVELOPMENT_FEATURES=true` (đã tồn tại sẵn từ
   NAV-T04, có comment gốc dự trù đúng tình huống này) khiến 174 menu `todo` vẫn hiện kèm badge "Sắp
   có" thay vì bị ẩn. **Đã sửa**: đổi mặc định `false`; đồng thời tinh chỉnh `isMenuVisible()` để 4 menu
   `partial` (đã có UI + dữ liệu thật, không phải placeholder rỗng) **không bị ẩn theo** — chỉ `todo`
   thuần bị ẩn. Xác nhận bằng Playwright thật: `/cash/cash-reconcile` hết hiện, `exception-center` vẫn
   hiện kèm "Đang hoàn thiện", 0 badge "Sắp có" còn lại toàn sidebar, 0 console error.
3. **Kiểm tra chéo hạ tầng dùng chung** (không audit lặp từng module) — phát hiện 5 khoảng trống hệ
   thống: (a) **khóa kỳ kế toán không được kiểm tra trong `voucherService.js` (PK1/PT1/PC1/BC1/BN1) /
   `closingEntryService.js` / `bankService.js`** dù CÓ kiểm tra ở 10 service khác — P0 thật, chưa sửa,
   đề xuất ticket riêng đầu Giai đoạn 1; (b) xuất Excel/PDF chỉ có cho 2/72 mục (BCTC, CDPS); (c) in chỉ
   có cho 5 chứng từ cũ + UNC + phiếu lương; (d) vòng đời 5 trạng thái (nháp/chờ duyệt/đã duyệt/đã ghi
   sổ/đã hủy) chỉ có ở UNC, còn lại gộp duyệt+ghi sổ; (e) phân quyền chi tiết theo hành động chỉ có ở
   `jv` (`approve`/`cancel` riêng), còn lại chỉ `.view`+`.manage` gộp. Audit log tập trung chỉ phủ
   TSCĐ/CCDC/khóa kỳ, chưa phủ cash/bank/AR/AP/payroll/insurance.
4. **Viết `docs/project-audit/ifs-tt99-status-audit.md`** (mới) — đầu ra bắt buộc Giai đoạn 0: tóm tắt
   điều hành, bảng 16 phân hệ theo % hoàn thành (Quỹ tiền mặt đúng 23% như người phụ trách nêu; 3 phân
   hệ 0% — Chi phí-giá vốn/Thuế/Ngân sách&QTTC), rubric 10 tiêu chí đối chiếu cross-cutting, danh sách
   P0/P1/P2, kế hoạch Giai đoạn 1-6 hiệu chỉnh theo thực trạng (không lặp việc đã xong), khuyến nghị giữ
   mô hình ticket-nhỏ-có-phê-duyệt đã chứng minh hiệu quả suốt dự án thay vì làm đại trà.
5. **Regenerate `NAVIGATION-MATRIX.md`** (lỗi thời từ 2026-07-06, sai lệch nhiều ticket sau đó) — bảng
   mục 5 + số liệu mục 6 khớp thực trạng 250 menu, trỏ sang tài liệu audit mới cho phân tích sâu.
6. **Cập nhật test khớp hành vi mới** — `testNavT04ViewLoaders.js`: 3 assertion đổi (mặc định cờ
   `false`, `partial` không còn bị ẩn khi cờ tắt) — không né test, ghi rõ lý do đổi. 32/32 PASS.

**Không làm trong Giai đoạn 0** (đúng phạm vi "audit trước, code sau", đợi quyết định phạm vi/kiến
trúc): không sửa P0 khóa kỳ, không thêm export/audit log tập trung/phân quyền chi tiết, không bắt đầu
bất kỳ ticket Giai đoạn 1-6 nào, không động vào 76 mục `done`/`partial` hiện có.

### Cập nhật tài liệu

`public/navigationConfig.js`, `src/config/testNavT04ViewLoaders.js`,
`docs/project-audit/NAVIGATION-MATRIX.md`, `docs/project-audit/ifs-tt99-status-audit.md` (mới),
`docs/project-audit/ACTIVE-BACKLOG.md`, `docs/PROJECT_STATUS.md`.

**Tiếp theo:** chờ người phụ trách quyết định (mục 7 của tài liệu audit): thứ tự ưu tiên thật giữa 6
giai đoạn, phạm vi Tạm ứng/Hoàn ứng, có đưa Thuế/Ngân sách&QTTC vào lộ trình không, mức đầu tư cho
export/in/phân quyền/audit log (làm tập trung 1 lần hay dần theo module).

---

## 42. IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01 — ✅ DONE (+ đính chính audit checkpoint 41)

Người phụ trách chốt toàn bộ quyết định Giai đoạn 1-6 (thứ tự ưu tiên, phạm vi Tạm ứng/Hoàn ứng,
Thuế+Ngân sách&QTTC đưa vào roadmap sau, export/in/phân quyền/audit log làm tập trung 1 lần) —
nhưng yêu cầu **Ưu tiên 0**: sửa P0-1 khóa kỳ TRƯỚC khi làm bất kỳ việc gì khác, "không được làm
ticket khác trước khi ticket này xong".

**Đính chính quan trọng — audit checkpoint 41 sai một phần:** khi bắt tay sửa, đọc trực tiếp
`voucherController.js` (audit gốc chỉ grep `src/services/`, bỏ sót tầng controller) phát hiện
PK1/PT1/PC1/BC1/BN1 **đã được `assertPeriodOpen()` bảo vệ đầy đủ cả 5 thao tác từ trước** —
không phải lỗ hổng. `bankService.js` (audit gốc liệt thiếu) thực ra chỉ là CRUD danh mục TK
ngân hàng, không phải chứng từ hạch toán, không cần khóa kỳ. `closingEntryService.js` cũng đã
có guard riêng (`period.status === 'locked'`, không dùng `periodService` nhưng tương đương).
**Phạm vi thật cần sửa chỉ có UNC — tạo/sửa/xóa (3 thao tác)**, ghi sổ/hủy ghi sổ UNC đã có sẵn
(kiểu cũ, `checkDateLocked` thủ công). Đã tự phát hiện và báo cáo rõ với người phụ trách trước
khi tiếp tục, đúng bước "trình bày hiện trạng" bắt buộc.

**Đã sửa:**

- `src/services/uncService.js`: thêm `assertPeriodOpen()` cho `createUnc()`/`updateUnc()` (kiểm
  tra cả ngày cũ lẫn ngày mới, giống pattern `voucherController.updateVoucher`)/`deleteUnc()`;
  đồng bộ `postUnc()`/`unpostUnc()` từ `checkDateLocked` thủ công sang cùng `assertPeriodOpen()`
  — đúng quyết định "hạ tầng dùng chung, sửa 1 lần" của người phụ trách.
- `src/controllers/uncController.js`: helper `bad()` trước đây luôn ép `status 400` và bỏ mất
  `err.code` — sửa để truyền đúng `err.status`/`err.code` (vd `409`/`PERIOD_LOCKED`) ra response.

**Test mới `testPeriodLockEnforcement.js`** — gọi thẳng API REST (không qua UI), dùng 1 kỳ kế
toán riêng (`2078-01`, tạo/xóa trong chính test, khóa/mở qua API thật) để chứng minh không
bypass được: PK1 đủ 5 thao tác (tạo/sửa/xóa/ghi sổ/hủy ghi sổ) đều chặn đúng khi khóa, mở lại
hoạt động bình thường; PT1/PC1/BC1/BN1 xác nhận riêng từng loại chặn tạo mới; UNC đủ 5 thao tác
(code path mới sửa). **23/23 PASS.**

2 lỗi kịch bản test tự phát hiện+sửa (không phải lỗi ứng dụng): (1) ngày test ban đầu
`2099-01-15` vượt giới hạn `smalldatetime` của `ph11.ngay_ct` (tối đa `2079-06-06`) → lỗi SQL
thật, đổi sang `2078-01-15`; (2) logic dọn dẹp UNC gọi `DELETE` sau `unpost` nhưng status quay về
`'paid'` (không phải `'draft'`, và `TRANSITIONS` không cho `'paid'→'cancelled'` qua API) nên
`DELETE` luôn thất bại âm thầm — sửa dọn trực tiếp bằng SQL, có assertion xác nhận rõ.

### Cập nhật tài liệu

`src/services/uncService.js`, `src/controllers/uncController.js`,
`src/config/testPeriodLockEnforcement.js` (mới), `package.json` (39 bộ),
`docs/project-audit/acceptance/IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01.md` (mới),
`docs/project-audit/ifs-tt99-status-audit.md` (đính chính mục 4.1, giữ nguyên bản gốc),
`docs/project-audit/ACTIVE-BACKLOG.md`.

**`npm test`:** 39 bộ (đếm trực tiếp) — PASS 100% qua 3 lần chạy kết hợp (chuỗi đầy đủ tới crash
libuv đã biết sau `PAY-REPORT-T01` + phần đuôi 11 file `&&` riêng + `testPeriodLockEnforcement.js`
chạy độc lập 2 lần liên tiếp, DB sạch sau mỗi lần).

**Tiếp theo theo đúng thứ tự đã chốt:** `IFS-G1-VOUCHER-LIFECYCLE-T01` (vòng đời 5 trạng thái
nháp/chờ duyệt/đã duyệt/đã ghi sổ/đã hủy cho các luồng hiện chỉ có 4 trạng thái) →
`IFS-G1-ACTION-PERMISSION-T01` → `IFS-G1-AUDIT-LOG-T01` → `IFS-G1-EXPORT-PRINT-FOUNDATION-T01` →
`IFS-G2-CASH-BANK-REAL-WORKFLOW-T01`.

**Cập nhật 2026-07-09 (phản hồi "Accepted with minor follow-up"):** người phụ trách chấp nhận kết
quả chính nhưng yêu cầu 4 điều kiện trước khi đóng hẳn — cả 4 đã hoàn thành, xem
`acceptance/IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01.md` mục 9-12: (1) UI/Playwright smoke test UNC
với kỳ khóa qua màn hình `bank-transfer-order` — PASS 5/5 (lỗi hiển thị đúng, modal không đóng
giả, không tạo bản ghi rác, 0 pageerror, 0 console error ngoài dự kiến); (2) xác nhận tầng guard —
PK1/PT1/PC1/BC1/BN1 ở **controller**, UNC/kết chuyển/10 service khác ở **service** — đồng ý rủi ro
bypass tiềm ẩn nếu có code nội bộ gọi tắt `VoucherService`, đưa khuyến nghị "chuyển guard xuống
service" vào backlog Giai đoạn 1 (`ACTIVE-BACKLOG.md`), không sửa ngay; (3) cập nhật nguyên tắc
audit bắt buộc vào `ifs-tt99-status-audit.md` (route→controller→service→DB→middleware→test→UI→dữ
liệu thật, không được kết luận chỉ bằng grep 1 thư mục); (4) không cần chạy lại `npm test` vì bổ
sung không đụng code nghiệp vụ/API. Ticket đóng hẳn, chuyển `IFS-G1-VOUCHER-LIFECYCLE-T01`.

---

## 43. IFS-G1-VOUCHER-LIFECYCLE-T01 — ✅ DONE

Người phụ trách phê duyệt thiết kế A2 (giữ `status` `CHAR(1)`, thêm mã `1`=Chờ duyệt/`3`=Đã
duyệt/`4`=Đã hủy) + B (cấu hình bắt buộc duyệt theo `ma_ct`, có default công ty) + C (Nháp xóa
vật lý được chỉ khi đủ 4 điều kiện — chưa gửi duyệt/chưa ghi sổ/không bút toán/không bị tham
chiếu — không đủ thì chuyển "Đã hủy").

**Migration 027** (đã chạy trên `MinERP_DEV`): CHECK constraint mới trên 5 bảng
`ph11/ph41/ph46/ph51/ph56.status`; seed `company_settings.require_approval_default='false'`
(tái dùng key-value có sẵn, không tạo bảng mới cho override theo `ma_ct`). Khảo sát trước khi
chạy xác nhận: dữ liệu hiện tại chỉ `0`/`2`/NULL (an toàn với CHECK mới); **đính chính con số
"20 file dùng status='0'/'2'"** từ ticket trước — 18/20 là false positive (bảng khác dùng chung
quy ước, không phải `ph11` v.v.), chỉ 2 file code thật cần sửa.

**Code mới:** `src/constants/voucherStatus.js` (constant + helper theo đúng mẫu người phụ trách
đưa ra). Sửa `voucherService.js` (`resolveRequireApproval()`), `voucherController.js` (3 handler
mới submit/approve/return-to-draft; `updateVoucher`/`deleteVoucher` theo bảng trạng thái mới;
`deleteVoucher` áp 4 điều kiện Quyết định C; `postVoucher`/`batchPostVouchers` theo
`canPost()`), `server.js` (3 route mới, dùng đúng vocabulary quyền có sẵn — không thêm action lạ
để tránh lặp lỗ hổng fail-open kiểu AUTH-T01), `public/app.js`+`style.css` (hiện đúng nút/badge
theo 5 trạng thái).

**Test `testVoucherLifecycle.js`** (mới) — 37/37 PASS, đủ 12 tiêu chí nghiệm thu, cả 2 chế độ
(không/có bắt buộc duyệt theo `ma_ct`), gọi thẳng API. UI smoke test (script tạm) — 5/5 PASS,
badge/nút cập nhật đúng theo trạng thái, 0 console error ngoài dự kiến.

**Hồi quy phát hiện+sửa** (thay đổi hành vi có chủ đích, không phải lỗi mới): `testStability.js`
và `testAccountingCoreFixes.js` giả định "xóa = xóa vật lý hoàn toàn" — nay sai vì chứng từ đã
từng ghi sổ (dù đã hủy ghi sổ) chuyển "Đã hủy" thay vì mất hẳn (đúng Quyết định C). Sửa cleanup
dùng SQL trực tiếp, không sửa business logic để né test.

### Cập nhật tài liệu

`src/constants/voucherStatus.js` (mới), `src/services/voucherService.js`,
`src/controllers/voucherController.js`, `server.js`, `public/app.js`, `public/style.css`,
`src/config/testVoucherLifecycle.js` (mới), `src/config/testStability.js`,
`src/config/testAccountingCoreFixes.js`, `package.json` (40 bộ),
`docs/project-audit/acceptance/IFS-G1-VOUCHER-LIFECYCLE-T01.md` (mới),
`docs/database/MIGRATION-REGISTRY.md`, `docs/project-audit/ACTIVE-BACKLOG.md`.

**`npm test`:** 40 bộ (đếm trực tiếp) — PASS 100%, chạy 1 lần liền mạch không đứt đoạn (không
gặp crash libuv lần này), `EXIT_CODE=0`.

**Tiếp theo theo đúng thứ tự đã chốt:** `IFS-G1-ACTION-PERMISSION-T01` (phân quyền chi tiết theo
hành động) → `IFS-G1-AUDIT-LOG-T01` (audit log tập trung) →
`IFS-G1-EXPORT-PRINT-FOUNDATION-T01` → `IFS-G2-CASH-BANK-REAL-WORKFLOW-T01`. Nợ kỹ thuật còn
treo: chuyển guard khóa kỳ + guard vòng đời của PK1/PT1/PC1/BC1/BN1 từ controller xuống service
(cùng vị trí tầng, nên gộp xử lý chung).

## 44. IFS-G1-ACTION-PERMISSION-T01 — ✅ DONE

Khảo sát `authMiddleware.js` + bảng `permissions`/`role_permissions` phát hiện: nhóm `jv` (PK1)
có sẵn 6 quyền chi tiết nhưng route PUT dùng chung action `'write'`→`jv.create`, khiến
**`jv.update` là quyền "chết"** (tồn tại trong DB/role_permissions từ trước, chưa từng được kiểm
tra). Nhóm `cash` (PT1/PC1)/`bank` (BC1/BN1) chỉ có `view`/`create` — mọi hành động khác dùng
chung `*.create`, nghĩa là sau `IFS-G1-VOUCHER-LIFECYCLE-T01`, ai tạo được phiếu cũng tự
duyệt/tự hủy được — không phân tách nhiệm vụ, trái với PK1.

Xác nhận qua `AskUserQuestion`: gán `approve`/`cancel` mặc định chỉ cho Kế toán trưởng + Quản
trị hệ thống (mirror `jv.approve`/`jv.cancel`); đặt tên 8 permission mới
`cash/bank.update|delete|approve|cancel`; tách `jv.update` khỏi `jv.create`.

**Migration 028** (đã chạy): seed 8 permission mới + gán ngay cho role hiện có trong cùng
migration (không để trống — tránh khóa nhầm quyền đang dùng của Kế toán trưởng/Kế toán viên khi
code mới deploy). Kế toán viên chỉ nhận `update`/`delete`, không `approve`/`cancel`.

**Đã sửa:** `authMiddleware.js` (`requireVoucherPermission()` mirror đủ 6 action cho cả 3 nhóm
jv/cash/bank), `server.js` (route PUT đổi action `'write'`→`'update'`). Không đổi UI — xác nhận
`renderVouchersTable()` chỉ lọc nút theo trạng thái, không theo quyền (đúng mẫu nhất quán sẵn có
cho PK1, permission enforce ở backend).

**Test `testActionPermission.js`** (mới) — 24/24 PASS: ma trận role×action cho cash/bank (accountant
tự duyệt/tự hủy bị chặn 403, chief_accountant làm được), cộng kịch bản thu hồi/khôi phục
`jv.update` thật qua SQL (đăng nhập lại lấy JWT mới, xác nhận chặn đúng rồi khôi phục đúng, không
lệch dữ liệu). `npm test` 41 bộ — PASS 100%, `EXIT_CODE=0`. DB sạch, `jv.update` khôi phục đúng 3
role như ban đầu. Biên bản:
[acceptance/IFS-G1-ACTION-PERMISSION-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/IFS-G1-ACTION-PERMISSION-T01.md).

**Phản hồi người phụ trách (2026-07-09): Accepted**, kèm 2 điều kiện ghi backlog (không chặn
ticket): (1) `IFS-G1-UI-PERMISSION-VISIBILITY-T01` (P1, mới) — UI chưa lọc nút theo quyền user,
chỉ lọc theo trạng thái; (2) roadmap kiểm soát nội bộ nâng cao (người tạo không tự duyệt được
chứng từ CHÍNH MÌNH tạo, người duyệt≠người ghi sổ khi bật kiểm soát chặt, admin override phải có
audit log, tự duyệt phải là cấu hình không hard-code) — ghi nhận cho vòng sau, chưa bắt buộc.

**Tiếp theo theo đúng thứ tự đã chốt:** `IFS-G1-AUDIT-LOG-T01` (audit log tập trung).

## 45. IFS-G1-AUDIT-LOG-T01 — ✅ DONE

Khảo sát đính chính giả định gốc của ticket ("audit log rải rác, cần xây service dùng chung") —
thực tế `logAudit()` (`src/utils/logger.js`) đã là 1 service tập trung, dùng ở ~20 controller,
10.349 dòng log thật từ trước. Route đọc (`GET /reports/audit-logs`, `admin.view`) đã có, không
có route sửa/xóa qua API.

Xác nhận qua `AskUserQuestion`: thêm cột `user_agent`+`note` vào `audit_logs` (migration 029); mở
rộng `logAudit()` hiện có (thêm 2 tham số tùy chọn cuối) thay vì viết lại ~100 chỗ gọi sang dạng
`auditLogService.record({...})` — giữ tương thích ngược hoàn toàn.

**3 lỗ hổng thật đã sửa:** (1) `postVoucher`/`unpostVoucher`/`batchPostVouchers` hard-code
old_values status sai (luôn `'0'`/`'2'` — sai khi ghi sổ từ "Đã duyệt" theo vòng đời mới); (2) UNC
không log old_values (luôn `null`) dù `uncService.js` đã tự fetch dữ liệu cũ nội bộ — nay trả kèm
cho controller dùng; (3) `updateVoucher`/`deleteVoucher` trước đây chỉ SELECT 3-4 cột trạng thái
làm old_values — đổi `SELECT *` để log đủ số tiền/diễn giải thật (phát hiện qua chính lúc viết
test mới, không phải khảo sát ban đầu).

**Test `testAuditLog.js`** (mới) — 39/39 PASS: đối chiếu trực tiếp `audit_logs` cho đủ vòng đời
PK1 (create/update/submit/approve/return-to-draft/post/unpost/cancel) + UNC (create/update/
submit), xác nhận KHÔNG ghi log khi bị chặn quyền (403) hoặc lỗi nghiệp vụ (400). `npm test` 42 bộ
— PASS 100%. DB sạch sau test. Biên bản:
[acceptance/IFS-G1-AUDIT-LOG-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/IFS-G1-AUDIT-LOG-T01.md).

**Phát hiện phụ, ghi ticket mới `ACC-PAGINATION-TIEBREAK-T01` (P2, ngoài phạm vi)**: phân trang
`getVouchers()` (`ORDER BY ngay_ct DESC, so_ct DESC`, thiếu tie-breaker duy nhất) có thể trả tập
hợp khác nhau giữa 1 lần tải lớn và nhiều lần tải nhỏ khi có dòng trùng cả 2 cột sắp xếp — **xác
minh bằng `git stash`**: tái hiện được trên code đã commit trước ticket này, không phải do
`IFS-G1-AUDIT-LOG-T01` gây ra.

**Tiếp theo theo đúng thứ tự đã chốt:** `IFS-G1-EXPORT-PRINT-FOUNDATION-T01` (hạ tầng export/in
dùng chung).

## 46. IFS-TT99-ACCOUNT-FOUNDATION-T01 — ✅ DONE

Theo yêu cầu `IFS-TT99-REBUILD-ROADMAP-T01` (khảo sát toàn diện TT99.xlsx so với `dmtk`/kiến
trúc hiện tại — 3 tài liệu đã lập: `tt99-account-mapping.md`, `ifs-tt99-rebuild-plan.md`,
`ifs-module-redesign.md`), người phụ trách dự án chốt **Phương án A** (giữ nền `dmtk`, không
rebuild toàn bộ — bằng chứng thật: 91.3% khớp TT99, hierarchy `tk_me`/`bac_tk` đáng tin cậy,
Posting Engine đã tập trung, không hard-code TK trong JS ngoài 1 trường hợp nhỏ).

**5 quyết định đã duyệt trước khi chạy:** (1) TT99.xlsx là nguồn chuẩn bổ sung, không xóa TK cũ
chưa chứng minh sai; (2) chỉ thêm đúng 3 cột `is_posting_account`/`normal_balance`/`tt99_source`
vào `dmtk` — không thêm `account_type` (hỏi lại trước, chưa duyệt); (3) script seed idempotent,
không overwrite tên TK cũ, log đủ số liệu; (4) hợp nhất kiểm tra TK cha về 1 helper dùng chung;
(5) ticket chỉ giới hạn nền tảng tài khoản, không đụng UI/module khác.

**Đính chính khi khảo sát refactor:** giả định ban đầu "8 file trùng lặp logic kiểm tra TK cha"
là SAI MỘT PHẦN — grep rộng ban đầu lẫn cả comment/tên biến liên quan. Grep chính xác trên đúng
mẫu SQL trùng lặp (`RTRIM(tk) <> @tk AND RTRIM(tk) LIKE`) xác nhận chỉ **5 file thật sự trùng**:
`uncService.js`, `bankService.js`, `payrollService.js`, `toolService.js`, `fixedAssetService.js`.
`voucherService.js` đã gọi đúng hàm dùng chung từ trước; `fxRevalueService.js` chỉ có comment
nhắc "TK tổng hợp", không có query trùng; `postingEngine.js` là nguồn hàm gốc, không phải file
cần refactor.

**Migration 030** (SQL + Node seed, dry-run trước khi chạy thật — cả 2 phần chạy trong CÙNG 1
transaction để `--dry-run` rollback sạch cả schema lẫn dữ liệu): thêm 3 cột `dmtk`; đọc trực tiếp
`TT99.xlsx` (sheet `Detail`, `exceljs`) — không hardcode danh sách TK trong JS; insert 16 TK TT99
còn thiếu (nhóm `215` Tài sản sinh học + `332`/`1383`/`2295`/`2414`/`3525`/`6275`/`82111`/`82112`),
thứ tự cha trước con tự tính bằng longest-prefix-match; backfill `is_posting_account` cho TOÀN BỘ
644 dòng theo đúng logic `validateDetailAccount()`; `normal_balance` lấy trực tiếp từ TT99 cho 184
TK, kế thừa từ TK cha gần nhất qua `tk_me` cho TK ngoài TT99 — 14 TK không tìm được cha để NULL +
log cảnh báo (13 TK legacy gốc trước TT99, không dùng trong TT99/2025, cộng TK `911` được chấp
thuận NULL).

**Đã sửa:** `src/services/postingEngine.js` (hàm mới `checkPostingAccount()`, refactor
`validateDetailAccount()` gọi lại chính hàm này — ưu tiên đọc `is_posting_account`, fallback
LIKE-prefix nếu giá trị NULL, không crash hệ thống); 5 service trên đều đổi sang gọi
`checkPostingAccount()` thay vì tự viết lại query LIKE-prefix riêng.

**Backup trước khi chạy thật:** `BACKUP DATABASE` (Windows Auth, sysadmin) →
`backups/MinERP_DEV_before_030_20260709_215102.bak`.

**Test `testAccountFoundation.js`** (mới) — 19/19 PASS: đối chiếu trạng thái `dmtk` sau migration
(644 dòng, 184 `tt99_source=1`, 0 `is_posting_account` NULL, 0 trùng mã, TK 911 `normal_balance`
NULL được chấp nhận); `checkPostingAccount()`/`validateDetailAccount()` đúng cho cả TK cha (215
mới thêm, 331/112/153/642/211/242 cũ) và TK lá; cả 5 service đã refactor vẫn từ chối đúng TK cha
(211/242/642/112) qua API thật và vẫn tạo được với TK chi tiết. `npm test` 43 bộ — chỉ 1 FAIL đã
biết trước không liên quan (`testLimitTruncationAudit.js`, xem `ACC-PAGINATION-TIEBREAK-T01`), DB
sạch sau test. Biên bản:
[acceptance/IFS-TT99-ACCOUNT-FOUNDATION-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/IFS-TT99-ACCOUNT-FOUNDATION-T01.md).

**Tiếp theo theo đúng thứ tự đã chốt:** `IFS-G1-EXPORT-PRINT-FOUNDATION-T01` (hạ tầng export/in
dùng chung) — trừ khi người phụ trách muốn tiếp tục các bước khác của `ifs-tt99-rebuild-plan.md`
(Phase 1: Công nợ AR/AP mở rộng tuổi nợ/dự phòng) trước.

## 47. IFS-G1-EXPORT-PRINT-FOUNDATION-T01 — ✅ DONE

Khảo sát trước khi code (Explore agent, bằng chứng file:dòng) xác nhận đúng mô tả ban đầu: chỉ 2
API Excel export (`/export/fs`, `/export/tb`, cả 2 trong `reportExportService.js`), không có
helper "gửi workbook" dùng chung — `exportController.js` lặp lại y hệt logic set header ở cả 2
route. Print có 3 cơ chế độc lập: `printVoucher()` (PT1/BC1/PC1/BN1/PK1, có `PRINT_CSS` chung
nhưng tự dựng khung HTML), `uncController.js:printUnc()` (copy nguyên khung HTML từ
`printVoucher()`, không gọi lại), và phiếu lương (không có route backend, HTML in dựng hoàn toàn
ở frontend với CSS riêng khác hẳn `PRINT_CSS`).

**Không phải "72 mục thiếu export" là do thiếu hạ tầng** — chỉ 1 service Excel chưa có helper
chuẩn hóa để module khác tái dùng sau này, và đúng 1 lỗi trùng lặp thật (`printUnc` copy code từ
`printVoucher`, cùng dạng lỗi đã sửa ở `IFS-TT99-ACCOUNT-FOUNDATION-T01`).

**Đã sửa (đúng phương án đã duyệt, cả 3 mục):**

1. `sendExcelWorkbook(res, workbook, fileName)` (`reportExportService.js`) — cả 2 route export
   (`exportFinancialStatement`, `exportTrialBalance`) gọi lại thay vì tự lặp set header.
2. `renderPrintShell({title, bodyContent, extraCss, toolbarLabel, hint, autoPrint})`
   (`printController.js`) — `printVoucher()` và `uncController.js:printUnc()` đều gọi lại, bỏ
   toàn bộ khung HTML copy ở `printUnc()`.
3. Phiếu lương: `printPayslip()` (`printController.js`, dùng `PayrollService.getSlipDetail()` có
   sẵn, không đổi service), route mới `GET /api/v1/print/payslip/:runId/:empId`
   (`payroll.view`, đúng quyền JSON endpoint hiện có); frontend (`app.js`) đổi nút "In phiếu"
   sang `window.MiniERPPrint('payslip', \`${runId}/${empId}\`)` giống các chứng từ khác, bỏ code
   `window.open`/`document.write` tự viết riêng (~15 dòng).

Không có migration/thay đổi schema.

**Test `testExportPrintFoundation.js`** (mới) — 18/18 PASS: export B01/TB vẫn đúng content-type/
filename sau refactor; in PK1/UNC vẫn đúng nội dung sau khi dùng khung dùng chung; route mới in
phiếu lương đúng nội dung, 404 khi không tồn tại, 403 khi thiếu `payroll.view`, 401 khi không
token. `npm test` 44 bộ — chỉ 1 FAIL đã biết trước không liên quan
(`testLimitTruncationAudit.js`, xem `ACC-PAGINATION-TIEBREAK-T01`). Biên bản:
[acceptance/IFS-G1-EXPORT-PRINT-FOUNDATION-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/IFS-G1-EXPORT-PRINT-FOUNDATION-T01.md).

**Tiếp theo:** không còn ticket nào trong Giai đoạn 1 lõi kế toán (5/5 DONE) — chờ người phụ
trách chọn hướng tiếp theo giữa: (a) Phase 1 `ifs-tt99-rebuild-plan.md` (Công nợ AR/AP mở rộng),
(b) các ticket P1/P2 đang chờ quyết định (AUTH-T02/T03, DB-DATE-NULL-T01,
ACC-PAGINATION-TIEBREAK-T01), hoặc (c) khảo sát nghiệp vụ dệt-may thật để mở khóa Blueprint
Mua/Bán/Kho/Sản xuất.

## 48. ACC-PAGINATION-TIEBREAK-T01 — ✅ DONE

Người phụ trách chọn sửa ticket P2 này (phát hiện phụ từ `IFS-G1-AUDIT-LOG-T01`, đã xác nhận
bằng `git stash` là lỗi tồn tại từ trước) thay vì các hướng cần quyết định nghiệp vụ mới.

**Sửa:** `getVouchers()` (`voucherController.js:142`) — thêm `stt_rec` (khóa duy nhất tuyệt đối,
xác nhận `COUNT(*) = COUNT(DISTINCT stt_rec)` cho cả 5 bảng header) làm tie-breaker cuối cùng:
`ORDER BY ngay_ct DESC, so_ct DESC, stt_rec DESC`.

**Phát hiện thêm khi sửa:** sau khi thêm tie-breaker, `testLimitTruncationAudit.js` mục `[4][C]`
**vẫn FAIL** — điều tra trực tiếp qua API (limit=250) cho thấy 2 tập hợp giống hệt nhau, chứng
minh fix ORDER BY đúng. Nguyên nhân FAIL còn lại: chính test dùng `limit=200` cứng cho "1 lần tải
lớn" (`itemsA`), nhưng số chứng từ PK1 chưa ghi sổ tích lũy qua nhiều lần chạy test trong suốt
dự án đã tăng lên 217 — vượt 200, khiến `itemsA` tự nó chỉ là tập con 200/217 dòng, không thể
bằng tập đầy đủ dù ORDER BY có đúng hay không. Đây là giả định lỗi thời của chính test
(`total ≤ 200`), không phải lỗi sản phẩm. **Đã sửa test:** `itemsA` (limit cứng) → `itemsBig`
(limit tính động theo `filteredTotal + 10`) để không còn phụ thuộc một ngưỡng cố định.

**Test:** `testLimitTruncationAudit.js` 17/17 PASS (trước: FAIL đúng 1 mục `[4][C]` suốt từ
`IFS-G1-AUDIT-LOG-T01`). `npm test` 44 bộ — **PASS 100%, EXIT_CODE=0, chạy 1 lần liền mạch không
đứt đoạn** — lần đầu tiên trong dự án không còn FAIL nào khi chạy toàn bộ. Không đổi schema/dữ
liệu. Biên bản:
[acceptance/ACC-PAGINATION-TIEBREAK-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/ACC-PAGINATION-TIEBREAK-T01.md).

**Tiếp theo:** không còn ticket P0/P1(code)/P2 nào sẵn sàng làm ngay không cần quyết định — chờ
người phụ trách chọn giữa Phase 1 TT99 (Công nợ AR/AP), AUTH-T02/T03, hoặc khảo sát nghiệp vụ
dệt-may để mở khóa Blueprint Mua/Bán/Kho/Sản xuất.

## 49. Công nợ AR/AP Phase 1 (Tuổi nợ + Dự phòng phải thu khó đòi) — ✅ DONE

Người phụ trách chọn tiếp tục Phase 1 `ifs-tt99-rebuild-plan.md`. Khảo sát trước khi code phát
hiện: "đối chiếu công nợ" (`GET /reports/ar-ap-ledger`) **đã DONE từ trước** — tài liệu roadmap mô
tả sai, phạm vi thật còn thiếu chỉ có Tuổi nợ và Dự phòng phải thu khó đòi.

Xác nhận qua `AskUserQuestion`: (1) làm cả 2 cùng lúc; (2) dùng đúng bậc tỷ lệ TT48/2019/TT-BTC
(6th-1năm:30% / 1-2năm:50% / 2-3năm:70% / ≥3năm:100%), chỉ áp dụng TK 131; (3) không có dữ liệu
hạn thanh toán đáng tin cậy (`dmkh.han_tt` toàn 0, `purchase_invoices.han_tt` 0 dòng có giá trị
trong toàn bảng) — tính tuổi nợ từ ngày phát sinh (`ngay_ct`), khớp FIFO trên `ct00`.

**Đã làm:** `arApAgingService.js` (tuổi nợ FIFO, không cần schema); migration 031 (chỉ seed — 1
posting_rule `AR_PROVISION`, 1 key `company_settings.ar_provision_brackets` JSON không hardcode,
1 permission `ar_provision.manage`); `arProvisionService.js` (so sánh dự phòng cần có với số dư
2293 hiện tại, ghi bút toán chênh lệch qua `PostingEngine.postEvent()`, cùng mẫu
`fxRevalueService.js`). 4 route mới, không thêm UI/menu (theo đúng phạm vi đã thống nhất).

**Phát hiện phụ nghiêm trọng khi viết test:** `GET /reports/ar-provision-preview` trả về giá trị
KHÁC NHAU giữa các lần gọi liên tiếp cùng tham số, không có ghi dữ liệu xen giữa. Điều tra xác
nhận `ct00` là bảng **HEAP** (không clustered index) có dòng trùng thật `(stt_rec, stt_rec0)` —
**cùng họ lỗi với `ACC-PAGINATION-TIEBREAK-T01`** (checkpoint 48, cùng ngày) nhưng ở bảng `ct00`
thay vì bảng header chứng từ. Đã thêm cột `id` (numeric, xác nhận duy nhất tuyệt đối toàn bảng —
330.496 dòng, `COUNT(*)=COUNT(DISTINCT id)`) làm tie-breaker cuối ở `arApAgingService.js`, và
tiện sửa luôn lỗi y hệt có sẵn từ trước ở `getArApLedger()` (`reportController.js` — cùng thiếu
tie-breaker, chưa từng bị phát hiện vì không có test đối chiếu nhiều lần gọi liên tiếp).

**Test `testArApAging.js`** (mới) — 25/25 PASS: validate tham số, cấu trúc 5 bậc tuổi nợ + đúng
tỷ lệ TT48, đối chiếu độc lập (test tự tính lại, không chỉ tin server) công thức dự phòng, ghi
sổ/hủy ghi sổ cân Nợ/Có đúng cặp TK 2293/6426, phân quyền `ar_provision.manage`. `npm test` 45 bộ
— PASS 100% (gặp crash libuv/Windows đã biết trước giữa chuỗi lệnh, chạy lại đuôi riêng theo đúng
quy ước — không phải lỗi test). Biên bản:
[acceptance/AR-AP-AGING-PROVISION-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/AR-AP-AGING-PROVISION-T01.md).

**Tiếp theo:** chờ người phụ trách chọn giữa Phase 2 TT99 (Mua/Bán/Kho — chờ khảo sát dệt-may),
AUTH-T02/T03 (đã có decision memo), hoặc DB-DATE-NULL-T01 (chờ kế toán trưởng). Ghi nhận thêm:
nên rà soát các báo cáo khác đọc trực tiếp `ct00` xem có cùng thiếu tie-breaker `id` không (chỉ
mới kiểm tra và sửa 2 nơi: aging mới viết + `ar-ap-ledger` có sẵn).

## 50. AUTH-T03 — Revocation tức thời khi khóa tài khoản — ✅ DONE

Người phụ trách chọn AUTH-T03 (loại trừ khảo sát nghiệp vụ dệt-may) từ danh sách 3 hướng còn lại
(AUTH-T02, AUTH-T03, DB-DATE-NULL-T01), chọn Phương án 1 theo đúng khuyến nghị decision memo
2026-07-07.

**Đã sửa:** `authenticateToken` (`src/middlewares/authMiddleware.js`) — sau khi `jwt.verify()`
thành công, tra thêm `SELECT status FROM users WHERE id=@userId` (tái dùng đúng logic đã có ở
`refreshMe()`); `status !== '1'` → `403 USER_INACTIVE`. Áp dụng cho MỌI route dùng middleware này
(toàn bộ API có xác thực) — khóa tài khoản có hiệu lực ngay request kế tiếp, không cần chờ token
hết hạn (8h) hay đăng nhập lại. Tiện sửa luôn 1 comment mislabeled ở `authController.js`
(`refreshMe()` trước đây trỏ nhầm "xem ticket AUTH-T02", đúng ra là AUTH-T03).

**Test `testAuthT03RevokeOnLock.js`** (mới) — 9/9 PASS: khóa tài khoản giữa phiên (không đăng
nhập lại) → token cũ bị chặn 403 ngay ở 2 route khác nhau; mở lại → cùng token cũ hoạt động lại
ngay (đúng bản chất JWT stateless, không phải blacklist theo token); hành vi cũ không đổi (token
sai vẫn 403, không token vẫn 401); admin không bị ảnh hưởng. `npm test` 46 bộ — PASS 100%,
`EXIT_CODE=0`, xác nhận không hồi quy ở bất kỳ route nào (middleware áp dụng toàn hệ thống). Biên
bản:
[acceptance/AUTH-T03-REVOKE-ON-LOCK.md](file:///f:/MiniERP/docs/project-audit/acceptance/AUTH-T03-REVOKE-ON-LOCK.md).

**Tiếp theo:** AUTH-T02 vẫn chờ quyết định riêng (khuyến nghị cũ: Phương án C — hoãn, chưa có chi
nhánh thứ 2 thật). Các hướng còn lại: DB-DATE-NULL-T01 (chờ kế toán trưởng), Phase 2 TT99 (Mua/
Bán/Kho — chờ khảo sát dệt-may, người phụ trách xác nhận CHƯA làm hướng này).
