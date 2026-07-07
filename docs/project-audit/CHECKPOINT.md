# Checkpoint — Rà soát & Xác nhận Quy tắc Dự án

Ngày cập nhật: 2026-07-07 (Checkpoint 22 — AUTH-T02: trình phương án, chờ duyệt)
Trạng thái: **⚠️ PILOT READY — P0 đã sửa (0 còn lại) · P1: 0 việc code còn lại (AUTH-T02 chờ quyết định của người phụ trách, không phải nợ kỹ thuật) · Migration cao nhất: 015**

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
  đã sửa, dọn dẹp trạng thái khóa trong khối `finally`) + `npm test` toàn bộ 20 bộ PASS, exit code 0.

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
  mới) + `npm test` toàn bộ 22 bộ PASS, exit code 0. `node --check` xác nhận cú pháp hợp lệ cho cả 2
  file sửa.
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
- **Test:** `testPayrollAdjustment.js` 14/14 PASS + `npm test` toàn bộ 23 bộ PASS, exit code 0.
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
  bug đã sửa), khớp/bỏ khớp thủ công, báo cáo tổng hợp — PASS toàn bộ 24/24. `npm test` toàn bộ 24 bộ
  PASS, exit code 0 (đã cập nhật `testNavigationRegistry.js` để công nhận 2 view mới).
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
  chính ticket. `npm test` 24 bộ PASS, exit code 0. Không còn nợ P1 nào cần code ngay.
