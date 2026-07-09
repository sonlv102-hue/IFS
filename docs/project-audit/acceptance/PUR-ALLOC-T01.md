# Biên bản nghiệm thu — PUR-ALLOC-T01: Phân bổ chi phí mua hàng

**Ngày:** 2026-07-08
**Trạng thái:** ✅ DONE
**Quyết định nghiệp vụ tham chiếu:**
- `docs/decisions/2026-07-08_sales-purchase-scope-decision.md` mục 5 (quyết định gốc)
- Quyết định xác nhận phạm vi 2026-07-08: bắt buộc đủ 3 trường hợp (còn nguyên/bán một phần/bán hết), không giới hạn bản đầu
- Quyết định chỉnh sửa 2026-07-08: khóa `source_mode=DIRECT`; `so_luong_da_xuat` chỉ là cache, bắt buộc có ledger truy vết

---

## 1. Tóm tắt

Chi phí mua hàng (vận chuyển, bốc xếp, kiểm định...) được phân bổ vào giá trị tồn kho (156-nhóm)
và/hoặc giá vốn (632) theo đúng tỷ lệ còn tồn/đã bán của từng lô hàng (`goods_receipt_line`), không
phân bổ chung theo kỳ/bộ phận. Bản đầu hỗ trợ đầy đủ cả 3 trường hợp bắt buộc: hàng còn nguyên, hàng
đã bán một phần, hàng đã bán hết — theo đúng yêu cầu xác nhận (không giới hạn ở "còn nguyên" như đề
xuất ban đầu của tôi).

## 2. Diễn biến quyết định (3 vòng)

1. **Quyết định gốc** (mục 5 văn bản 2026-07-08): mô tả nguyên tắc phân bổ theo lô, công thức R/Q/S,
   2 nhóm chi phí, mã chứng từ `PBCTMH1` — nhưng để ngỏ câu hỏi "có bắt buộc xử lý hàng đã bán một
   phần/hết ở bản đầu không."
2. **Quyết định xác nhận phạm vi**: trả lời dứt khoát — **bắt buộc cả 3 trường hợp** ngay từ bản đầu,
   kèm công thức chính xác `R = Q - S`, `Trường hợp 2: tien_ton_kho = C×R/Q`.
3. **Quyết định chỉnh sửa** (sau khi tôi trình thiết kế đầu tiên): phát hiện + sửa 2 rủi ro kỹ thuật
   nghiêm trọng trước khi hoàn thiện — xem mục 3, 4 dưới đây.

## 3. Vấn đề 1 đã sửa: TK Có không phải whitelist cố định — `source_mode`

**Rủi ro ban đầu**: thiết kế đầu tiên coi `331,111,112` là TK Có cố định cho mọi chứng từ `PBCTMH1`.
Nếu chi phí nguồn đã được ghi nhận ở chứng từ khác (vd hóa đơn mua hàng có dòng `EXPENSE_SERVICE` đã
post vào 642, hoặc TK chờ phân bổ 242/154), ghi tiếp Có 331/111/112 sẽ **ghi trùng công nợ/tiền**.

**Đã sửa**: thêm `purchase_cost_allocations.source_mode`, **khóa cứng bằng CHECK constraint DB**
`= 'DIRECT'` — chỉ hỗ trợ chi phí CHƯA từng ghi sổ ở đâu khác. `REALLOCATION` (chi phí đã ghi ở TK
chờ phân bổ/trung gian) **chưa triển khai** — bị từ chối tường minh ở cả tầng service (thông báo rõ
"REALLOCATION là ticket tiếp theo") lẫn tầng DB (CHECK constraint, không ai có thể vượt qua bằng cách
bỏ sót validate ứng dụng). Vì DIRECT mode không có bất kỳ trường nào tham chiếu tới 1 chứng từ chi phí
ĐÃ ghi sổ khác, việc "chọn nhầm chứng từ đã ghi sổ làm nguồn DIRECT" bị chặn cấu trúc (không có cách
nào nhập được).

## 4. Vấn đề 2 đã sửa: `so_luong_da_xuat` không được là nguồn dữ liệu duy nhất

**Rủi ro ban đầu**: migration 021 chỉ thêm 1 cột đếm gộp `goods_receipt_lines.so_luong_da_xuat`,
không có gì chứng minh nó đúng — không phân biệt được điều chuyển kho / đảo chứng từ / trả hàng với
tiêu thụ thật.

**Đã sửa** (migration 022): tạo bảng ledger `inventory_issue_allocations` — mỗi dòng là 1 chuyển động
cụ thể (`ISSUE_SALE`, `ISSUE_INTERNAL`, `TRANSFER`, `RETURN`, `REVERSAL`), có `reversal_of_id` để đảo
đúng dòng gốc. `so_luong_da_xuat` giờ CHỈ LÀ CACHE — mọi thao tác ghi vào ledger
(`recordInventoryIssueAllocation()`) đều đối chiếu cache với `SUM(ledger)` TRƯỚC khi cho ghi tiếp,
và cả `calculateAllocation()`/`validateForPosting()` đều gọi `assertLedgerConsistent()` để chặn nếu
cache lệch ledger tại bất kỳ thời điểm nào (kể cả giữa lúc tính toán và lúc ghi sổ).

**Phát hiện thêm trong lúc sửa** (không có trong văn bản, nhưng bắt buộc về logic): `inventory_balances`
(tổng hợp theo kho+mã hàng, từ `PUR-INV-MIN-T01`) trước đây CHỈ được cộng khi nhập kho, chưa từng bị
trừ — nếu không đồng bộ, việc đối chiếu "SUM(R theo lô) = inventory_balances" (nguyên tắc mục 3 của
quyết định) sẽ lệch ngay khi có tiêu thụ thật đầu tiên. Đã sửa: `recordInventoryIssueAllocation()`
đồng thời cập nhật `inventory_balances.so_luong_ton` (trừ khi tiêu thụ, cộng lại khi đảo/trả hàng,
không đụng khi điều chuyển) trong CÙNG transaction với ledger + cache.

> **Quan trọng**: bảng `inventory_issue_allocations` KHÔNG PHẢI là tính năng Xuất kho đầy đủ — Blueprint
> Kho vẫn `BLOCKED_BY_BUSINESS_DECISION` (chờ khảo sát NPL). Đây là cơ chế tối thiểu để `PUR-ALLOC-T01`
> có bằng chứng truy vết thật. Vì chưa có ticket Xuất kho, mọi chuyển động trong dữ liệu thật hôm nay
> đều = 0 (R luôn = Q) — bảng chỉ có dữ liệu khi test giả lập hoặc khi 1 ticket Xuất kho tương lai xây
> chứng từ/UI đầy đủ TRÊN NỀN bảng này.

## 5. Thiết kế đã triển khai

### 5.1 Migration 021 — bảng nghiệp vụ

`purchase_cost_allocations` (header: `so_ct`, `ngay_ct`, `phuong_phap`, `tong_chi_phi`, `tk_co`,
`ma_kh`, `status`) + `purchase_cost_allocation_lines` (mỗi dòng = 1 `goods_receipt_line`, snapshot
`co_so_phan_bo`/`ty_le`/`so_tien_phan_bo`/`so_luong_q`/`r`/`s`/`tien_ton_kho`/`tien_gia_von`/2 TK).
Posting rule `PURCHASE_ALLOC_POST`, mã ct `PBCTMH1`. Permission `purchase_allocation.view`/`.manage`.

### 5.2 Migration 022 — source_mode + ledger

`purchase_cost_allocations.source_mode` (CHECK `= 'DIRECT'`), bảng `inventory_issue_allocations`
(xem mục 4).

### 5.3 Migration 023 — sửa `dr_prefixes` (phát hiện khi chạy test thật)

`PURCHASE_ALLOC_POST.dr_prefixes` ban đầu `156,632` — literal theo ví dụ minh họa trong văn bản quyết
định ("Nợ 156"), nhưng công ty dệt-may này dùng TK **152** (nguyên vật liệu) cho "vải", không phải 156
(hàng hóa) — đúng như dòng `STOCK` của `PUR-INV-MIN-T01` đã dùng (`15211`). Test đầu tiên báo lỗi "TK
Nợ 15211 không hợp lệ" ngay khi ghi sổ. Đã sửa: `dr_prefixes` → `152,153,156,632`, đồng bộ với tập TK
"tồn kho" hợp lệ mà `PURCHASE_INV_POST` đã dùng.

### 5.4 Công thức (đã xác nhận đúng qua test)

```
Q = so_luong (goods_receipt_lines)             — số lượng đã nhập
S = SUM(ledger tiêu thụ hợp lệ) — cache đã đối chiếu với ledger, KHÔNG BAO GIỜ ước lượng từ inventory_balances gộp
R = Q - S                                       — còn tồn thực tế từ lô này
C = so_tien_phan_bo (dòng)                      — chi phí phân bổ cho lô (theo tiêu thức: giá trị/SL/thủ công)

R = Q  (còn nguyên):   tien_ton_kho = C,          tien_gia_von = 0
0<R<Q  (bán một phần): tien_ton_kho = C×R/Q,      tien_gia_von = C - tien_ton_kho
R = 0  (bán hết):      tien_ton_kho = 0,          tien_gia_von = C
```

`tk_no_ton_kho` tự động lấy từ `purchase_invoice_lines.tk_no` gốc (không cần kế toán chọn lại); `tk_no_gia_von`
(632) do kế toán chọn, bắt buộc nếu dòng có phần đã bán.

### 5.5 Vòng đời

`DRAFT → CALCULATED` (tính lại nhiều lần — mỗi lần XÓA HẾT dòng cũ, tính lại từ đầu, không cộng dồn) `→
POSTED` (mã ct `PBCTMH1`) `→ REVERSED` (TERMINAL — cùng nguyên tắc `HDM1`, không quay lại `CALCULATED`,
sửa sau ghi sổ phải lập chứng từ mới) `+ CANCELLED` (chỉ từ `DRAFT`/`CALCULATED`).

### 5.6 Backend + UI

`purchaseAllocationService.js`/`Controller` — CRUD header, `calculateAllocation()` (tính tỷ lệ + validate
đầy đủ 9 điều kiện chặn ở mục 7 văn bản gốc), `postAllocation()`/`unpostAllocation()` qua `PostingEngine`,
`recordInventoryIssueAllocation()` (ghi ledger + đồng bộ cache + `inventory_balances` cùng transaction).
UI: kích hoạt menu có sẵn `inv-cost-alloc` ("Phân bổ chi phí mua hàng" — trước là placeholder trong nhóm
"Kế toán kho & HTK"), danh sách + modal tạo với tìm-và-thêm dòng nhập, hiển thị kết quả tính toán R/Q/S/
tỷ lệ/số tiền trực tiếp trong modal, nút "Ghi sổ ngay".

## 6. Bằng chứng kiểm thử

### 6.1 `testPurchaseAllocation.js` — 31 kịch bản, PASS 100%

Bao phủ đủ 17 nhóm test gốc + toàn bộ 15 case bổ sung theo quyết định chỉnh sửa mục 4:

| Nhóm | Kịch bản | Kết quả |
| --- | --- | --- |
| Validate | Thiếu header, `source_mode=REALLOCATION` bị từ chối, NCC không tồn tại | PASS |
| 3 trường hợp R/Q/S | Còn nguyên (100% vào 156), bán một phần (chia đúng theo R/Q), bán hết (100% vào 632); tổng phân bổ khớp tuyệt đối tổng chi phí (làm tròn dồn về dòng cuối) | PASS |
| Tính lại | Tính lại nhiều lần không tăng/nhân đôi `so_luong_da_xuat`, không tạo dòng trùng | PASS |
| Ghi sổ/đảo | Đối chiếu `ct00` cân đối đúng từng TK; chặn ghi sổ trùng; chặn hủy khi chưa unpost; hủy ghi sổ → `REVERSED` terminal (chặn post/unpost/cancel lại); **Q/S vật lý của các lô không đổi trước/sau ghi sổ + đảo** | PASS |
| Ledger | Nhiều lần xuất cùng 1 lô; xuất vượt tồn bị chặn; đảo 1 phần đúng số lượng; đảo vượt phần còn lại bị chặn; điều chuyển kho không đổi cache; trả hàng hoàn nguyên đúng lượng; 1 lần xuất từ nhiều lô (chung `inventory_issue_line_id`); loại chuyển động/số lượng không hợp lệ bị chặn | PASS |
| Đối chiếu | `SUM(R theo lô) = inventory_balances` (theo kho+mã hàng) sau các chuyển động ledger | PASS |
| Cache lệch ledger | Giả lập cache hỏng (trong khoảng hợp lệ nhưng sai so ledger thật) → chặn cả ghi ledger lẫn tính toán phân bổ, thông báo rõ ràng | PASS |
| DIRECT — TK Có | Có 331, Có 111 (tiền mặt), Có 112 (ngân hàng) đều ghi đúng 1 tài khoản duy nhất, đúng số tiền | PASS |
| Kỳ khóa | Khóa/mở kỳ 2026-11 tạm thời (không đụng kỳ khác) — ghi sổ bị chặn khi khóa, thành công sau khi mở lại | PASS |
| Phân trang | 7 chứng từ, ghép nhiều trang nhỏ = đúng 1 lần tải lớn | PASS |
| Permission | 403 cho user không có `purchase_allocation.manage` | PASS |

### 6.2 `npm test` — 34 bộ, không hồi quy

Chạy toàn bộ sau khi sửa `posting_rules` (migration 023) — **0 FAIL** trên toàn bộ 34 file (33 file cũ +
`testPurchaseAllocation.js`). `testNavigationRegistry.js` cập nhật tay `KNOWN_VIEWS` (thêm `inv-cost-alloc`).

> [!NOTE]
> Đính chính DOC-TEST-COUNT-AUDIT-T01 (2026-07-09): số gốc ghi nhầm "39 bộ (38 cũ + mới)", số thật = 34
> (33 cũ + mới).

### 6.3 Kiểm chứng UI thật (Playwright)

Đăng nhập → mở nhóm "Kế toán kho & HTK" → "Phân bổ chi phí mua hàng" → tiêu đề đúng, nút "Tạo chứng từ
phân bổ" hiện → mở modal → gõ "33114" vào ô TK Có trả về đúng 1 gợi ý, chọn thành công → tìm dòng nhập
("ALLOC"/rỗng) trả về 20 gợi ý → thêm 1 dòng vào danh sách chọn → xóa dòng thành công. Không có lỗi
console.

## 7. Lỗi thật phát hiện + sửa trong quá trình triển khai

1. **`ALTER TABLE ADD COLUMN` + CHECK tham chiếu cột mới trong 2 statement riêng cùng batch** → lỗi
   "Invalid column name" (deferred name resolution) — phải gộp thành 1 statement.
2. **CHECK constraint so sánh 2 cột viết dạng inline theo cột** → lỗi 8141 "Column CHECK constraint
   references another column" — phải viết dạng table-constraint (dấu phẩy) trong cùng `ALTER TABLE ADD`.
3. **`dr_prefixes` ban đầu `156,632`** không khớp TK thật của công ty (152, không phải 156) — migration 023.
4. **Test tự tạo lỗi**: giả lập cache hỏng bằng giá trị vượt `so_luong` (999 > 50) bị chính CHECK
   constraint `CK_grl_daxuat` chặn đúng — sửa test dùng giá trị trong khoảng hợp lệ nhưng sai với ledger.

## 8. File đã thay đổi

**Migration:** `scripts/migrations/021_purchase_cost_allocation_{up,down}.sql`,
`022_inventory_issue_ledger_{up,down}.sql`, `023_fix_alloc_posting_rule_{up,down}.sql`

**Backend:** `src/services/purchaseAllocationService.js`, `src/controllers/purchaseAllocationController.js`,
`server.js` (routes `/api/v1/purchase-allocations*`)

**Frontend:** `public/app.js` (UI danh sách/modal), `public/navigationConfig.js` (kích hoạt `inv-cost-alloc`)

**Test:** `src/config/testPurchaseAllocation.js` (mới, 31 kịch bản), `src/config/testNavigationRegistry.js`
(thêm `inv-cost-alloc`), `package.json`

**Tài liệu:** `docs/database/MIGRATION-REGISTRY.md`, `docs/project-audit/ACTIVE-BACKLOG.md`,
`docs/PROJECT_STATUS.md`, `docs/project-audit/CHECKPOINT.md`, `docs/project-audit/11-blueprint-granular-status.md`,
`docs/project-audit/acceptance/PUR-ALLOC-T01.md` (tài liệu này)

## 9. Kết luận

`PUR-ALLOC-T01` hoàn thành đầy đủ phạm vi đã xác nhận (cả 3 trường hợp R/Q/S) và cả 2 điểm chỉnh sửa kỹ
thuật bắt buộc (source_mode=DIRECT khóa cứng; ledger truy vết thay cho cache đơn thuần). Phát sinh 1
migration sửa lỗi cấu hình TK (023) phát hiện qua test thật — đã sửa và xác minh lại toàn bộ. `SALE-DISC-T01`
(Giảm giá sau bán) là ticket tiếp theo trong thứ tự đã duyệt — không phụ thuộc `PUR-ALLOC-T01`.
