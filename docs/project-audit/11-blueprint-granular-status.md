# 11 — Đánh giá lại chi tiết Blueprint Mua hàng / Bán hàng / Kho / Sản xuất

**Ngày lập:** 2026-07-07
**Lý do:** Rà soát lại toàn bộ vì trạng thái `BLOCKED` chung cho cả module là quá thô — tách theo từng
chức năng con, dùng 4 trạng thái: `READY_TO_IMPLEMENT`, `NEEDS_CLARIFICATION`,
`BLOCKED_BY_BUSINESS_DECISION`, `NOT_IN_SCOPE`.

---

## 0. Xác minh trước: "Blueprint dệt-may" có phải giả định sai không?

**Kết luận: KHÔNG sai — đây là quyết định nghiệp vụ chính thức, có tài liệu, có người quyết định, không
phải suy đoán hay sao chép nhầm từ dự án khác.**

Bằng chứng xác minh trực tiếp (không suy đoán):

- Tài liệu quyết định: `docs/decisions/2026-07-03_chon_huong_phat_trien_erp_detmay.md` — ghi rõ
  **"Người quyết định: Người phụ trách dự án (Business Owner)"**, ngày 2026-07-03, trạng thái **"Đã chốt"**.
- Căn cứ ra quyết định: khảo sát trực tiếp database `MinERP` gốc (không phải MinERP_DEV) ngày 2026-07-03
  — xác nhận doanh nghiệp là **doanh nghiệp dệt-may thật** (toàn bộ phân hệ vận hành mua/bán/kho/sản
  xuất trong DB gốc đều trống — `ph71`/`ph81`/`ph84`/`lsxph` = 0 dòng — doanh nghiệp đang dùng hệ thống
  cũ chỉ cho kế toán, quản lý vận hành ngoài hệ thống).
- Commit đưa tài liệu vào repo: `f47c5b9` (tác giả VN-IT — Le Van Son), 2026-07-05 — cùng đợt với các
  phân hệ TSCĐ/CCDC/Lương/BHXH, không phải commit đáng ngờ hay tách biệt bất thường.
- **Không tìm thấy** schema, route, migration hay module sản xuất thật nào trong code (`grep` toàn bộ
  `src/`/`public/` cho từ khóa dệt-may/textile/garment → 0 kết quả) — khớp với hiện trạng "chưa khảo sát
  nghiệp vụ vận hành" mà chính quyết định đã ghi nhận là bước bắt buộc tiếp theo.

**Hành động:** Giữ nguyên nội dung Blueprint dệt-may — **không đánh dấu deprecated**, không đổi tên.
Việc cần sửa là **cách áp dụng trạng thái BLOCKED** (thô, gộp chung cả module) chứ không phải bản thân
quyết định hướng đi.

---

## 1. Mua hàng

| Chức năng | Trạng thái | Lý do | Phụ thuộc |
| --- | --- | --- | --- |
| Đề nghị mua (Purchase Requisition) | `DEFERRED_BY_BUSINESS_DECISION` | **Quyết định 2026-07-08**: hoãn triển khai — quy trình quản trị nội bộ, không bắt buộc để hệ thống vận hành, ưu tiên thấp hơn 4 mục còn lại | Xem `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 1 |
| Đơn mua hàng (PO) | `BLOCKED_BY_BUSINESS_DECISION` | Cần master data NPL (nguyên phụ liệu: loại vải, khổ, màu, đơn vị tính) — đây chính là nội dung khảo sát nghiệp vụ mà quyết định 2026-07-03 đã xác định là bước bắt buộc, chưa thực hiện | Khảo sát nghiệp vụ NPL |
| Nhận hàng (GRN) | `BLOCKED_BY_BUSINESS_DECISION` | Phụ thuộc PO + Kho (nhập kho) | PO, Kho |
| Hóa đơn mua hàng | ✅ `DONE` — ticket `PUR-INV-MIN-T01` (2026-07-08) | Header + dòng `STOCK`/`EXPENSE_SERVICE`, mã ct `HDM1`, phiếu nhập tối thiểu + tồn kho cơ bản (chỉ số lượng) cho dòng `STOCK`. Test 31/31 PASS, `npm test` 33 bộ không hồi quy (đính chính DOC-TEST-COUNT-AUDIT-T01, gốc ghi nhầm 38). Xem `docs/project-audit/acceptance/PUR-INV-MIN-T01.md` | Xem `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 2 |
| Công nợ phải trả | `READY_TO_IMPLEMENT` phần báo cáo | Sổ chi tiết công nợ phải trả (331) **đã DONE** (`RPT-SoCN-NCC`, `GET /reports/ar-ap-ledger?tk=331`). Phần "cấn trừ theo PO/hóa đơn" cần PO/hóa đơn mua trước | — |
| Thanh toán nhà cung cấp | `READY_TO_IMPLEMENT` (đã DONE) | UNC (Ủy nhiệm chi) đã hoạt động đầy đủ, không phụ thuộc PO | — |
| Chi phí mua hàng (phân bổ) | ✅ `DONE` — ticket `PUR-ALLOC-T01` (2026-07-08) | Phân bổ đến từng lô hàng, đủ cả 3 trường hợp (còn nguyên/bán một phần/bán hết) qua ledger `inventory_issue_allocations`, mã ct `PBCTMH1`, chỉ hỗ trợ `source_mode=DIRECT`. Test 31/31 PASS, `npm test` 34 bộ không hồi quy (đính chính DOC-TEST-COUNT-AUDIT-T01, gốc ghi nhầm 39). Xem `docs/project-audit/acceptance/PUR-ALLOC-T01.md` | Xem `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 5 |
| Trả hàng nhà cung cấp | `BLOCKED_BY_BUSINESS_DECISION` | Phụ thuộc PO/GRN tồn tại trước | PO, GRN |

## 2. Bán hàng

| Chức năng | Trạng thái | Lý do | Phụ thuộc |
| --- | --- | --- | --- |
| Báo giá (Quotation) | ✅ `DONE` — ticket `SALE-QUOTE-T01` (2026-07-09) | Theo từng dòng hàng hóa/dịch vụ (mã hàng tự do, cho phép không có), không hạch toán (không `posting_rules`/`PostingEngine`). Vòng đời `draft→sent→accepted/rejected/expired→converted`; chuyển đổi tái dùng `createInvoice()` có sẵn, tạo `sales_invoices` draft mới (snapshot). Test 28/28 PASS, `npm test` 36 bộ không hồi quy (đính chính DOC-TEST-COUNT-AUDIT-T01, gốc ghi nhầm 41), kiểm chứng UI thật PASS. Xem `docs/project-audit/acceptance/SALE-QUOTE-T01.md` | Xem `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 3 |
| Đơn bán hàng (SO) | `BLOCKED_BY_BUSINESS_DECISION` | Cần master data mã hàng/size/màu, đơn giá theo khách hàng | Khảo sát nghiệp vụ bán hàng |
| Xuất kho | `BLOCKED_BY_BUSINESS_DECISION` | Phụ thuộc Kho (nhập/xuất) + phương pháp giá vốn | Kho, giá vốn |
| Hóa đơn bán hàng | `READY_TO_IMPLEMENT` — **đã DONE** | `SALES-INV-T01` đã triển khai (header-only, auto-post) | — |
| Công nợ phải thu | `READY_TO_IMPLEMENT` — **đã DONE** | `RPT-SoCN-KH` + `ar-invoice` | — |
| Thu tiền khách hàng | `READY_TO_IMPLEMENT` — **đã DONE** | BC1 (Báo Có) hoạt động đầy đủ | — |
| Trả hàng (Sales return) | `BLOCKED_BY_BUSINESS_DECISION` | Phụ thuộc SO/xuất kho/giá vốn để đảo đúng bút toán | SO, Kho, giá vốn |
| Giảm giá sau bán | ✅ `DONE` — ticket `SALE-DISC-T01` (2026-07-09) | Hóa đơn chưa `posted` sửa trực tiếp (có sẵn); hóa đơn `posted` dùng chứng từ điều chỉnh RIÊNG (mã ct `GGHB1`), "giá trị còn có thể giảm" tính động, không sửa hóa đơn gốc, thuế suất gốc lưu theo dòng. Test 24/24 PASS, `npm test` 35 bộ không hồi quy (đính chính DOC-TEST-COUNT-AUDIT-T01, gốc ghi nhầm 40). Xem `docs/project-audit/acceptance/SALE-DISC-T01.md` | Xem `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 4 |

## 3. Kho

| Chức năng | Trạng thái | Lý do | Phụ thuộc |
| --- | --- | --- | --- |
| Nhập kho | `BLOCKED_BY_BUSINESS_DECISION` | Cần master data vật tư/NPL + đơn vị tính + kho/vị trí | Khảo sát nghiệp vụ kho |
| Xuất kho | `BLOCKED_BY_BUSINESS_DECISION` | Như trên + phương pháp giá xuất | Khảo sát + giá vốn |
| Chuyển kho | `BLOCKED_BY_BUSINESS_DECISION` | Phụ thuộc cấu trúc nhiều kho/chi nhánh (liên quan cả AUTH-T02 — scope theo chi nhánh) | Cấu trúc kho, AUTH-T02 |
| Kiểm kê | `BLOCKED_BY_BUSINESS_DECISION` | Phụ thuộc tồn kho đã vận hành | Nhập/xuất kho |
| Điều chỉnh tồn kho | `BLOCKED_BY_BUSINESS_DECISION` | Như trên | Nhập/xuất kho |
| Theo dõi lô (Lot tracking) | `BLOCKED_BY_BUSINESS_DECISION` | Đặc thù ngành may rõ rệt (lô vải, khổ vải, cây vải, mét vải) — **cần khảo sát nghiệp vụ thật, không đoán** | Khảo sát nghiệp vụ NPL |
| Tính giá vốn | `BLOCKED_BY_BUSINESS_DECISION` | Đã có quyết định chờ từ trước: "Cần chốt phương pháp tính giá xuất kho (FIFO/AVCO/Đích danh)" (`ACTIVE-BACKLOG.md` cũ, `BLUEPRINT-KHO`) | Quyết định phương pháp giá vốn |
| Đối chiếu TK 156 | `BLOCKED_BY_BUSINESS_DECISION` | Không có gì để đối chiếu nếu chưa có nhập/xuất kho | Nhập/xuất kho |

## 4. Sản xuất

Toàn bộ giữ `BLOCKED_BY_BUSINESS_DECISION` — đúng yêu cầu "chỉ giữ BLOCKED các phần thật sự cần quyết
định riêng về sản xuất". Không có chức năng nào trong nhóm này tách được khỏi đặc thù ngành may (BOM,
định mức NPL, chuyền may, giá thành theo mã hàng) — không có phần nào hạ xuống `NEEDS_CLARIFICATION`.

## 5. Tổng kết — việc có thể làm ngay không cần khảo sát ngành may

**Cập nhật 2026-07-08 — đã có quyết định nghiệp vụ, không còn `NEEDS_CLARIFICATION` cho 5 mục này.**
Xem đầy đủ nội dung quyết định tại
`docs/decisions/2026-07-08_sales-purchase-scope-decision.md`, ticket kỹ thuật tại `ACTIVE-BACKLOG.md`.

**Đã DONE từ trước (không cần làm gì thêm):** Hóa đơn bán hàng, công nợ AR/AP (báo cáo), thu tiền
khách hàng (BC1), thanh toán nhà cung cấp (UNC).

**✅ DONE (2026-07-08):** Hóa đơn mua hàng tối thiểu — `PUR-INV-MIN-T01` (mã chứng từ `HDM1`). Phát sinh
migration 020 (mở rộng `ma_ct`/`stt_rec` toàn hệ thống) — xem
`docs/project-audit/acceptance/PUR-INV-MIN-T01.md`.

**✅ DONE (2026-07-08):** Phân bổ chi phí mua hàng — `PUR-ALLOC-T01` (mã chứng từ `PBCTMH1`), đủ cả 3
trường hợp còn nguyên/bán một phần/bán hết qua ledger `inventory_issue_allocations`. Phát sinh migration
023 (sửa `dr_prefixes` khớp TK thật của công ty) — xem `docs/project-audit/acceptance/PUR-ALLOC-T01.md`.

**✅ DONE (2026-07-09):** Giảm giá sau bán — `SALE-DISC-T01` (mã chứng từ `GGHB1`), "giá trị còn có thể
giảm" tính động, không sửa hóa đơn gốc — xem `docs/project-audit/acceptance/SALE-DISC-T01.md`.

**✅ DONE (2026-07-09):** Báo giá bán hàng — `SALE-QUOTE-T01`, theo từng dòng hàng hóa/dịch vụ, không
hạch toán, chuyển đổi tái dùng `createInvoice()` có sẵn (snapshot, không liên kết động) — xem
`docs/project-audit/acceptance/SALE-QUOTE-T01.md`.

**Cả 4/4 mục `READY_FOR_IMPLEMENTATION` theo quyết định 2026-07-08 đã DONE:**

1. ~~Hóa đơn mua hàng tối thiểu — `PUR-INV-MIN-T01`~~ ✅ DONE.
2. ~~Phân bổ chi phí mua hàng — `PUR-ALLOC-T01`~~ ✅ DONE.
3. ~~Giảm giá sau bán — `SALE-DISC-T01`~~ ✅ DONE.
4. ~~Báo giá bán hàng — `SALE-QUOTE-T01`~~ ✅ DONE.

Không còn mục nào `READY_FOR_IMPLEMENTATION` trong quyết định 2026-07-08 — bước tiếp theo cần quyết định
phạm vi nghiệp vụ mới trước khi mở khóa thêm chức năng (xem `docs/project-audit/ACTIVE-BACKLOG.md`).

**`DEFERRED_BY_BUSINESS_DECISION`:** Đề nghị mua hàng — hoãn triển khai theo quyết định 2026-07-08 (không
phải chờ khảo sát nghiệp vụ, mà là ưu tiên thấp hơn 4 mục trên).

**`BLOCKED_BY_BUSINESS_DECISION` — bắt buộc khảo sát nghiệp vụ NPL/ngành may trước khi thiết kế bất kỳ
schema nào:** PO, GRN, SO, toàn bộ Kho, toàn bộ Sản xuất, trả hàng 2 chiều.

## 6. Cập nhật tài liệu

- `docs/project-audit/07-implementation-plan.md` Giai đoạn 4: thay dòng "BLOCKED chung" bằng tham chiếu
  tới tài liệu này.
- `docs/architecture/lo_trinh_erp_detmay.md`: giữ nguyên (không phải tài liệu sai, chỉ cần đọc song song
  với bảng phân loại này).
