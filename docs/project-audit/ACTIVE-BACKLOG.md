# ACTIVE BACKLOG — MiniERP

**Ngày tạo:** 2026-07-05
**Chỉ chứa:** ticket chưa DONE. Ticket đã nghiệm thu → xem `08-acceptance-results.md`.
**Cập nhật:** mỗi khi ticket chuyển trạng thái.

---

> [!NOTE]
> Thứ tự ưu tiên: (1) lỗi dữ liệu/hạch toán → (2) test lõi thiếu → (3) UAT prerequisite
> → (4) dependency của ticket khác → (5) báo cáo bắt buộc → (6) UI tiện ích.

---

## 🔴 P0 — Chặn triển khai

*Không còn ticket P0 mở — `ACC-015-T01` và `ACC-DATA-T01` đã DONE (xem `08-acceptance-results.md` đợt 09-fix-completion-plan, `07-implementation-plan.md` ACC-P0-04/ACC-P1-04/ACC-P1-05).*

---

## 🟠 P1 — Phải sửa trước PRODUCTION READY

### AUTH-T02 — Không có scope theo ma_dvcs/chi nhánh trong mô hình phân quyền

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | AUTH-T02 |
| **Ưu tiên** | P1 |
| **Trạng thái** | TODO |
| **Phạm vi** | JWT payload (`src/controllers/authController.js`) và toàn bộ `role_permissions` hiện là quyền toàn cục — không có `ma_dvcs`. User có `cash.view` xem được phiếu thu/chi của MỌI đơn vị, không riêng đơn vị được giao. Cần quyết định thiết kế: thêm cột `ma_dvcs` vào bảng phân quyền, hay bảng ánh xạ user↔chi nhánh riêng, rồi lọc ở mọi query liên quan |
| **Phụ thuộc** | Định hướng đa chi nhánh (`docs/architecture/lo_trinh_erp_detmay.md`) |
| **Migration** | Có khả năng cần (tuỳ phương án) — phải trình phương án + migration + rollback trước khi làm |
| **Độ phức tạp** | L — ảnh hưởng rộng toàn bộ API đọc dữ liệu theo chứng từ/tài sản/lương |
| **Bằng chứng** | `docs/project-audit/acceptance/AUTH-T01-PERMISSION-FAIL-CLOSED.md` mục 4 (AUTH-T02), `SECURITY-PERMISSION-MATRIX.md` mục 4 |

---

**INFRA-T01 và ACC-P1-T03 đã DONE** — `package.json` `npm test` hiện chạy 20 bộ (gồm `testP0Fixes.js`); audit trail unpost đã có qua migration 013. Đã xóa khỏi backlog.

---

### BK-T04 — Nghiệm thu tích hợp UNC đầy đủ 6 trạng thái

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | BK-T04 |
| **Ưu tiên** | P1 |
| **Trạng thái** | PARTIAL |
| **Phạm vi** | Test đầy đủ vòng đời UNC: draft → pending → approved → sent → paid → posted; test hủy; test Period Lock; test phí NH; kiểm tra sổ 112/331 |
| **File** | `src/config/testBankUncWorkflow.js` (16 case) + `src/config/testBankUncWorkflowExtended.js` (24 edge case, mới) |
| **Hạch toán** | UNC_PAID: Nợ 331/6xx → Có 112x; BANK_FEE: Nợ 635 → Có 112x |
| **Điều kiện nghiệm thu** | Biên bản BK-T04.md với kết quả test pass |
| **Còn thiếu** | Chỉ còn thiếu **biên bản nghiệm thu** (test đã đủ và PASS) — không cần thêm code/test |
| **Độ phức tạp** | S (chỉ còn viết biên bản) |

---

### BK-STMT-T01 — BANK-STMT: nhập sao kê ngân hàng

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | BK-STMT-T01 |
| **Ưu tiên** | P1 |
| **Trạng thái** | ⚠️ PARTIAL |
| **Phạm vi** | Bảng `bank_statements` + `bank_statement_lines` + `bank_import_profiles`; import Excel/CSV; chống trùng hash(ngày+ref+amount); cấu hình mẫu cột per-bank |
| **Phụ thuộc** | BK-T01 (DONE) |
| **Migration** | **014** — đã chạy trên MinERP_DEV (2026-07-06) |
| **API** | Đã có: `POST /bank/statements/import`, `GET /bank/statements`, `GET /bank/statements/:id/lines`, `POST /bank/statements/:id/confirm` (`src/controllers/bankStmtController.js`) |
| **UI** | **Chưa có** — menu `bank-statement-import` chỉ là nhãn trong `MENU_CONFIG`, không có route/view/mode trong `NAVIGATION_REGISTRY`/`FEATURE_REGISTRY`, không có loader trong `app.js` |
| **Hạch toán** | Không tự hạch toán — chỉ lưu raw data để đối chiếu |
| **Test** | Chưa có test riêng cho import/chống trùng (chưa kiểm chứng bằng file thật) |
| **Điều kiện nghiệm thu còn lại** | Viết UI trang import + danh sách + chi tiết dòng; viết test import 2 lần cùng file → không trùng |
| **Độ phức tạp** | M (chỉ còn phần UI + test) |

---

### BK-RECON-T01 — BANK-RECON: đối chiếu sao kê

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | BK-RECON-T01 |
| **Ưu tiên** | P1 |
| **Trạng thái** | ⚠️ PARTIAL (không còn BLOCKED — BK-STMT-T01 đã có backend) |
| **Phụ thuộc** | BK-STMT-T01 (backend DONE, UI còn thiếu) |
| **Migration** | **015** — đã chạy trên MinERP_DEV (2026-07-06) |
| **API** | Đã có: `GET /bank/recon/suggest`, `POST /bank/recon/link`, `DELETE /bank/recon/link/:id`, `GET /bank/recon/report` (`src/controllers/bankReconController.js`) |
| **UI** | **Chưa có** — cùng tình trạng BK-STMT-T01 |
| **Phạm vi còn lại** | UI đối chiếu (gợi ý tự động, khớp tay/tách/gộp, báo cáo chênh lệch) + test |
| **Độ phức tạp** | M (chỉ còn phần UI + test) |

---

### RPT-B05-T01 — Thuyết minh BCTC (B05-DN) — bắt buộc TT99

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | RPT-B05-T01 |
| **Ưu tiên** | P1 |
| **Trạng thái** | TODO |
| **Phạm vi** | B05-DN: 12 phần thuyết minh theo TT99/2014; tích hợp với BCTC cuối kỳ |
| **Migration** | Không (dùng `report_templates` đã có) |
| **Độ phức tạp** | L |

---

**RPT-SoCN-T01 và RPT-SoCN-T02 đã DONE** — `GET /api/v1/reports/ar-ap-ledger?tk=131|331` + `loadArApLedgerView()` wire cho cả hai. Đã xóa khỏi backlog.

---

### PAY-ADJ-T01 — Điều chỉnh công: API + UI

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | PAY-ADJ-T01 |
| **Ưu tiên** | P1 |
| **Trạng thái** | ⚠️ PARTIAL |
| **Phạm vi** | API CRUD đầy đủ (`GET/POST/PUT/DELETE /api/v1/payroll/adjustments`) + UI (`loadPayAdjView`) đã có |
| **Còn thiếu** | Test tạo điều chỉnh công thật qua UI trả lỗi validate nghiệp vụ (chưa xác nhận luồng tạo mới đầu-cuối) — cần điều tra lỗi validate cụ thể, không phải viết thêm code mới |
| **Migration** | Không (schema đã có) |
| **Độ phức tạp** | S (điều tra + sửa lỗi validate) |

---

### PAY-SLIP-T01 — Phiếu lương: UI + in

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | PAY-SLIP-T01 |
| **Ưu tiên** | P1 |
| **Trạng thái** | PARTIAL |
| **Phạm vi** | API (`/api/v1/payroll/slips`) + UI (`loadPaySlipView`, modal xem + in) đã có |
| **Còn thiếu** | Chỉ xác nhận được trạng thái danh sách rỗng — chưa có kỳ lương nào đã chạy để xác nhận hiển thị chi tiết thật + in |
| **Độ phức tạp** | S |

---

### NAV-T01 — Tách 6 màn hình Tiền lương thành route/mode riêng

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | NAV-T01 |
| **Ưu tiên** | P1 |
| **Trạng thái** | TODO |
| **Phạm vi** | `payroll-employees`/`payroll-import`/`payroll-timesheet`/`payroll-calculate`/`payroll-sheet`/`payroll-post` hiện có route/id riêng (đã sửa) nhưng vẫn cùng mở 1 view `loadPayrollView()` — cùng lỗi gốc như TSCĐ trước khi sửa. Cần tổng quát hoá `loadPayrollView(mode)` tương tự `loadFaView(mode)`. |
| **Phụ thuộc** | Đã có route/active-state đúng (xem `NAVIGATION-MATRIX.md`) — chỉ còn phần nội dung |
| **Migration** | Không (dự kiến) |
| **Độ phức tạp** | M |
| **Bằng chứng** | `docs/project-audit/NAVIGATION-MATRIX.md` mục 4 (SHARED_VIEW_DEFERRED) |

---

### NAV-T02 — Tách 4 màn hình BHXH & Công đoàn thành route/mode riêng

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | NAV-T02 |
| **Ưu tiên** | P1 |
| **Trạng thái** | TODO |
| **Phạm vi** | `ins-rate`/`ins-run`/`ins-reconcile`/`ins-post` cùng mở 1 view `loadInsuranceView()` — cùng mẫu lỗi NAV-T01 |
| **Độ phức tạp** | M |
| **Bằng chứng** | `docs/project-audit/NAVIGATION-MATRIX.md` mục 4 |

---

### NAV-T05 — Race condition: fetch dashboard chậm ghi đè nội dung view mới khi chuyển tab nhanh

| Thuộc tính | Giá trị |
|---|---|
| **Mã** | NAV-T05 |
| **Ưu tiên** | P2 |
| **Trạng thái** | TODO |
| **Phạm vi** | `loadDashboardView()` (và có thể các view loader async khác) không kiểm tra "view này còn đang active không" trước khi ghi `tabContent.innerHTML` sau khi fetch resolve. Nếu người dùng chuyển sang menu khác trong lúc fetch dashboard (chậm — truy vấn tổng hợp SQL) còn đang chạy, nội dung dashboard cũ ghi đè lên view mới khi fetch xong. Phát hiện khi kiểm thử NAV-T04 bằng Playwright (click nhanh ngay sau đăng nhập, trước khi dashboard tải xong) — không xảy ra khi thao tác bình thường (đợi dashboard tải xong rồi mới chuyển tab). Không sửa vì cần thêm cơ chế "generation counter"/hủy fetch cho TẤT CẢ view loader async, vượt phạm vi NAV-T04 (chỉ 4 hàm cụ thể) |
| **Phụ thuộc** | Không |
| **Migration** | Không |
| **Độ phức tạp** | M — cần 1 cơ chế chung (vd biến đếm thế hệ điều hướng, kiểm tra trước khi ghi tabContent), áp dụng nhất quán cho mọi view loader async, không phải sửa từng nơi |
| **Bằng chứng** | Tái hiện bằng Playwright: click `unposted-vouchers` ngay sau đăng nhập (trước khi `.metrics-grid` render) → nội dung hiển thị là dashboard, không phải bảng chứng từ; đợi dashboard tải xong rồi mới click → đúng như kỳ vọng |

---

### NAV-T06 — Modal Thanh lý TSCĐ/CCDC thiếu ô nhập giá bán/chi phí thanh lý

| Thuộc tính | Giá trị |
|---|---|
| **Mã** | NAV-T06 |
| **Ưu tiên** | P2 |
| **Trạng thái** | TODO |
| **Phạm vi** | `openMovementModal()` (`public/app.js`) — khi `mv-type = DISPOSAL`, form chỉ có Ngày/Bộ phận đích/Lý do, không có ô nhập giá bán và chi phí thanh lý. Backend (`FixedAssetService.dispose()`, `ToolService.writeOff()`) đã đọc `mv.disposal_proceeds`/`mv.disposal_cost` từ payload và cột tương ứng đã có sẵn trong `fa_movements`/`tool_movements` (xác nhận qua khảo sát schema 2026-07-06) — chỉ thiếu UI. Phát hiện khi triển khai API lịch sử điều chuyển/thanh lý (`docs/decisions/2026-07-06_fa-ccdc-movement-history-api.md`) |
| **Phụ thuộc** | Không |
| **Migration** | Không (cột đã tồn tại) |
| **API** | Không đổi — `POST /api/v1/fa/assets/:id/movements` và `/api/v1/tools/:id/movements` đã nhận 2 field này |
| **UI** | Thêm 2 input số (giá bán, chi phí thanh lý) trong `openMovementModal()`, chỉ hiện khi `mv-type = DISPOSAL` |
| **Test** | Thanh lý 1 tài sản có nhập giá bán/chi phí → `SELECT disposal_proceeds, disposal_cost FROM fa_movements WHERE id=X` có giá trị đúng (hiện luôn `NULL`) |
| **Độ phức tạp** | S |
| **Bằng chứng** | `grep -n "disposal_proceeds\|disposal_cost" public/app.js` → không có kết quả trong `openMovementModal()`; `src/services/fixedAssetService.js:484-485` đọc `mv.disposal_proceeds`/`mv.disposal_cost` |

---

## 🟡 P2 — Cần trước PRODUCTION READY

### AUTH-T03 — JWT không có revocation tức thời khi khóa tài khoản

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | AUTH-T03 |
| **Ưu tiên** | P2 |
| **Trạng thái** | PARTIAL (đã giảm thiểu một phần qua `refreshMe()`, chưa triệt để) |
| **Phạm vi** | JWT stateless — `authenticateToken` chỉ verify chữ ký/hạn, không tra `users.status`. Token đã phát hành trước khi bị khóa vẫn hợp lệ tới khi hết hạn (8h). AUTH-T01 đã thêm kiểm tra status vào `refreshMe()` (gọi ở mọi lần khởi động app) — thu hẹp cửa sổ rủi ro nhưng không chặn được request khác trong cùng phiên trước lần refresh tiếp theo |
| **Phương án đầy đủ** | (a) Tra `users.status` ở `authenticateToken` cho mọi request — đổi hiệu năng (thêm 1 query DB/request); hoặc (b) bảng blacklist/revocation token — cần migration + dọn token hết hạn định kỳ |
| **Độ phức tạp** | M |
| **Bằng chứng** | `docs/project-audit/acceptance/AUTH-T01-PERMISSION-FAIL-CLOSED.md` mục 4.2 và mục 4 (AUTH-T03) |

---

### PAY-PAYMENT-T01 — Thanh toán lương (Nợ 334 / Có 111/112)

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | PAY-PAYMENT-T01 |
| **Ưu tiên** | P2 |
| **Trạng thái** | TODO |
| **Phạm vi** | Module thanh toán lương; sinh PC1/BN1 tự động hoặc hạch toán qua PostingEngine |
| **Hạch toán** | Nợ 334 / Có 111 (tiền mặt) hoặc Có 112x (chuyển khoản) |
| **Độ phức tạp** | M |

---

### PAY-REPORT-T01 — Báo cáo lương/BHXH tháng

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | PAY-REPORT-T01 |
| **Ưu tiên** | P2 |
| **Trạng thái** | TODO |
| **Phạm vi** | Báo cáo tổng hợp lương theo tháng; bảng BHXH mẫu 02a-TBH; danh sách lao động đóng BHXH |
| **Độ phức tạp** | M |

---

### DB-AUDIT-T01 — Audit orphan data ct00 trước khi thêm FK vật lý

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | DB-AUDIT-T01 |
| **Ưu tiên** | P2 |
| **Trạng thái** | TODO |
| **Phạm vi** | Query tìm bản ghi ct00.tk không có trong dmtk; ct00.ma_kh không có trong dmkh; báo cáo kết quả |
| **Migration** | Không |
| **Độ phức tạp** | S |
| **Ghi chú** | Prerequisite cho ACC-P1-T01 (FK vật lý) |

---

### G1-04-T01 — Bỏ token qua query string cho print/export

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | G1-04-T01 |
| **Ưu tiên** | P2 |
| **Trạng thái** | PARTIAL |
| **Phạm vi** | Rà soát tất cả `window.open?token=` trong UI; chuyển sang fetch + blob |
| **Độ phức tạp** | S |

---

## 🔵 P3 — Tiện ích / cải tiến

### G1-06-T01 — Dropdown TK/đối tác có tìm kiếm trong modal chứng từ

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | G1-06-T01 |
| **Ưu tiên** | P3 |
| **Trạng thái** | TODO |
| **Phạm vi** | Thay thế input text TK bằng searchable dropdown trong modal PT1/PC1/BC1/BN1/PK1 |
| **Độ phức tạp** | M |

---

### BLUEPRINT-MUA — Blueprint phân hệ Mua hàng

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | BLUEPRINT-MUA |
| **Ưu tiên** | P2 |
| **Trạng thái** | 🔴 BLOCKED (chờ khảo sát nghiệp vụ) |
| **Phạm vi** | Tài liệu luồng chứng từ (PR→PO→GRN→Invoice); trạng thái; bảng DB; hạch toán từng bước; báo cáo |
| **Ghi chú** | Không viết code trước khi Blueprint ký duyệt |

---

### BLUEPRINT-BAN — Blueprint phân hệ Bán hàng

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | BLUEPRINT-BAN |
| **Ưu tiên** | P2 |
| **Trạng thái** | 🔴 BLOCKED |
| **Phạm vi** | SO→Delivery→Invoice→AR; giá vốn FIFO/AVG; hạch toán |

---

### BLUEPRINT-KHO — Blueprint phân hệ Kho

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | BLUEPRINT-KHO |
| **Ưu tiên** | P2 |
| **Trạng thái** | 🔴 BLOCKED |
| **Phụ thuộc** | Cần chốt phương pháp tính giá xuất kho (FIFO/AVCO/Đích danh) trước khi thiết kế |

---

### BLUEPRINT-SX — Blueprint phân hệ Sản xuất/Giá thành

| Thuộc tính | Giá trị |
| --- | --- |
| **Mã** | BLUEPRINT-SX |
| **Ưu tiên** | P3 |
| **Trạng thái** | 🔴 BLOCKED |
| **Phụ thuộc** | BLUEPRINT-KHO phải xong trước |

---

## Thứ tự ưu tiên thực hiện (top 5)

| # | Ticket | Lý do |
| --- | --- | --- |
| 1 | **BK-T04** | Chỉ còn thiếu biên bản nghiệm thu (test đã đủ, đã PASS) — nhanh, đóng dứt điểm chu trình ngân hàng |
| 2 | **PAY-ADJ-T01** | Điều tra lỗi validate khi tạo điều chỉnh công thật qua UI — phạm vi nhỏ, đã có API/UI |
| 3 | **BK-STMT-T01 / BK-RECON-T01** | Backend đã xong cả hai (migration 014/015 đã chạy) — chỉ còn thiếu UI, làm chung 1 đợt vì cùng phụ thuộc |
| 4 | **AUTH-T02** | Cần quyết định thiết kế scope theo ma_dvcs trước khi triển khai đa chi nhánh thật |
| 5 | **NAV-T01 / NAV-T02** | Tách màn hình Lương/BHXH dùng chung view — cùng mẫu lỗi đã sửa cho TSCĐ/CCDC, rủi ro thấp |

**Ticket đề xuất thực hiện tiếp theo:** `BK-T04` — chỉ cần lập biên bản nghiệm thu từ kết quả test đã có (`testBankUncWorkflow.js` + `testBankUncWorkflowExtended.js`, tổng 40 case PASS), không cần code mới, không có rủi ro regression.

---

*Cập nhật: 2026-07-06 | Claude Sonnet 5.*
