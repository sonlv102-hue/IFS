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
| **Trạng thái** | 🟡 CHỜ DUYỆT — đã trình 3 phương án, chưa code |
| **Phạm vi** | JWT payload (`src/controllers/authController.js`) và toàn bộ `role_permissions` hiện là quyền toàn cục — không có `ma_dvcs`. User có `cash.view` xem được phiếu thu/chi của MỌI đơn vị, không riêng đơn vị được giao |
| **Phụ thuộc** | Định hướng đa chi nhánh (`docs/architecture/lo_trinh_erp_detmay.md`) — hiện MinERP_DEV chỉ có 1 chi nhánh hoạt động (CTY) |
| **Migration** | Có khả năng cần (tuỳ phương án) — phải trình phương án + migration + rollback trước khi làm |
| **Độ phức tạp** | L — ảnh hưởng rộng toàn bộ API đọc dữ liệu theo chứng từ/tài sản/lương |
| **Quyết định** | [2026-07-07_auth-t02-branch-scope-decision.md](file:///f:/MiniERP/docs/decisions/2026-07-07_auth-t02-branch-scope-decision.md) — 3 phương án (A: bảng ánh xạ user↔chi nhánh + enforce đầy đủ; B: chỉ default_branch, chưa enforce đọc; C: hoãn có chủ đích tới khi có chi nhánh thứ 2 thật). Khuyến nghị: **Phương án C** hiện tại, quay lại chọn A khi có ≥2 chi nhánh hoạt động thật |
| **Bằng chứng** | `docs/project-audit/acceptance/AUTH-T01-PERMISSION-FAIL-CLOSED.md` mục 4 (AUTH-T02), `SECURITY-PERMISSION-MATRIX.md` mục 4 |

---

**INFRA-T01 và ACC-P1-T03 đã DONE** — `package.json` `npm test` hiện chạy 20 bộ (gồm `testP0Fixes.js`); audit trail unpost đã có qua migration 013. Đã xóa khỏi backlog.

---

**BK-T04 đã DONE** (2026-07-06) — biên bản [BK-T04.md](file:///f:/MiniERP/docs/project-audit/acceptance/BK-T04.md), 2 file test chạy lại xác nhận PASS (16 bước lifecycle + 24/24 edge case, không regression). Đã xóa khỏi backlog.

---

**BK-STMT-T01 và BK-RECON-T01 đã DONE** (2026-07-07) — xây UI nhập sao kê (`loadBankStmtView`,
`openBankStmtImportModal`, `openBankStmtLinesModal`) và đối chiếu (`loadBankReconView`,
`openReconSuggestModal`). **Phát hiện + sửa 1 lỗi thật**: `GET /bank/recon/suggest` trả 500
("Operand data type date is invalid for subtract operator") ngay từ lần gọi đầu tiên — endpoint viết
từ đợt trước nhưng chưa từng được gọi thử bằng API thật. Đã sửa (`bankReconController.js`, tính điểm
giữa khoảng ngày ở JS thay vì SQL). Bổ sung read-only `links` vào `getBankStatementLines()` để UI
hiện được nút "Bỏ khớp" (JOIN `bank_recon_links`, không đổi schema). Test:
`testBankStmtRecon.js` (24/24 PASS). Biên bản:
[BK-STMT-RECON-UI.md](file:///f:/MiniERP/docs/project-audit/acceptance/BK-STMT-RECON-UI.md). Đã xóa
khỏi backlog.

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

**PAY-ADJ-T01 đã DONE** (2026-07-07) — điều tra xác nhận lỗi validate trước đây **không phải bug**:
toàn bộ nhân viên mẫu trong MinERP_DEV có `status='0'` tại thời điểm test trước, `createAdjustment()`
từ chối đúng theo nghiệp vụ. Test với nhân viên `status='1'` xác nhận luồng CRUD hoạt động đúng
đầu-cuối (`testPayrollAdjustment.js`, 14/14 PASS). `FEATURE_REGISTRY['payroll-adjustment']` nâng lên
`done`. Biên bản: [PAY-ADJ-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/PAY-ADJ-T01.md).
Đã xóa khỏi backlog.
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

**NAV-T01 và NAV-T02 đã DONE** (2026-07-06) — `loadPayrollView(mode)`/`loadInsuranceView(mode)` đã
tổng quát hoá theo `mode` (`PAYROLL_MODE_OVERRIDES`/`INSURANCE_MODE_OVERRIDES` trong
`navigationConfig.js`), tái sử dụng nguyên 3 section nội bộ có sẵn cho mỗi nhóm. Biên bản:
[PAYROLL-INSURANCE-NAVIGATION.md](file:///f:/MiniERP/docs/project-audit/acceptance/PAYROLL-INSURANCE-NAVIGATION.md).
**Lưu ý:** chưa kiểm chứng bằng trình duyệt thật (Playwright không có sẵn trong môi trường đợt này)
— chỉ xác nhận bằng test cấu trúc Node (68/68 PASS) + `node --check` cú pháp. Đã xóa khỏi backlog.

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

*Không còn ticket P1 nào sẵn sàng code ngay.* `AUTH-T02` đã trình 3 phương án
(`docs/decisions/2026-07-07_auth-t02-branch-scope-decision.md`), đang **chờ người phụ trách dự án
chọn hướng** — không phải việc kỹ thuật còn tồn đọng. Các mục còn lại trong backlog là P2/P3 (không
chặn PRODUCTION READY) hoặc BLOCKED chờ blueprint nghiệp vụ (Mua/Bán/Kho/Sản xuất).

**Việc tiếp theo phụ thuộc quyết định của người phụ trách:**

- Nếu duyệt Phương án C (khuyến nghị) cho AUTH-T02 → không có việc code nào cần làm ngay, quay lại
  khi có chi nhánh thứ 2 thật.
- Nếu muốn triển khai luôn Phương án A/B → cần lập kế hoạch chi tiết riêng theo đúng quy trình 8 bước
  CLAUDE.md §5 trước khi code.

---

*Cập nhật: 2026-07-07 | Claude Sonnet 5.*
