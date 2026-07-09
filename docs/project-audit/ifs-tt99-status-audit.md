# IFS-TT99-AUDIT-T01 — Đánh giá lại toàn bộ hệ thống kế toán theo Thông tư 99/2025/TT-BTC

**Ngày lập:** 2026-07-09
**Yêu cầu:** người phụ trách dự án — dừng sửa vặt từng màn, đánh giá lại toàn bộ hệ thống theo logic
kế toán hoàn chỉnh, lập kế hoạch hoàn thiện theo Thông tư 99/2025/TT-BTC (hiệu lực 01/01/2026).
**Phạm vi tài liệu này:** Giai đoạn 0 (audit + dọn menu) — điều tra bằng bằng chứng trực tiếp từ source
code + database `MinERP_DEV`, không suy đoán từ tên bảng/tên menu, đúng nguyên tắc CLAUDE.md.

---

## 1. Tóm tắt điều hành

| Chỉ số | Giá trị |
| --- | --- |
| Tổng số menu item | **250** (16 phân hệ) |
| Có xử lý thật (`done`) | 72 (28.8%) |
| Có UI + dữ liệu thật nhưng chưa đủ tiêu chí hoàn thành (`partial`) | 4 (1.6%) |
| Chưa có gì — placeholder thuần (`todo`) | **174 (69.6%)** |
| Tỷ lệ "dùng được" chung (`done`+`partial`) | **76/250 = 30.4%** |

**Nguyên nhân gốc hiện tượng "Sắp có" (đã xác nhận bằng code, đã sửa — mục 2):** cờ cấu hình
`SHOW_DEVELOPMENT_FEATURES` trong `public/navigationConfig.js` mặc định `true`, khiến toàn bộ 174 menu
`'todo'` vẫn hiển thị trên sidebar kèm badge "Sắp có" thay vì bị ẩn. Đây không phải lỗi rải rác từng
màn — đúng như nhận định của người phụ trách, đây là **1 quyết định cấu hình duy nhất** áp dụng cho
toàn hệ thống. Đã sửa (mục 2) — hiện tại menu `'todo'` bị ẩn hẳn.

**3 phân hệ chưa có bất kỳ chức năng nào (0%):** Chi phí và giá vốn (0/23), Thuế (0/14), Ngân sách &
Quản trị TC (0/14) — tổng 51 menu, hoàn toàn placeholder.

**Phân hệ đúng ví dụ người phụ trách nêu (Quỹ tiền mặt) — 23% hoàn thành:** chỉ Phiếu thu/Phiếu chi/Sổ
quỹ có xử lý thật; 10/13 menu còn lại (Thu khác, Chi khác, Chuyển tiền giữa quỹ, Tạm ứng, Hoàn ứng, Đề
nghị thanh toán, **Kiểm kê quỹ, Đối chiếu quỹ**, 2 báo cáo) là placeholder thuần.

**5 phát hiện hạ tầng xuyên suốt (không phải lỗi riêng lẻ, ảnh hưởng gần như mọi phân hệ đã "done") —
xem mục 4 để có bằng chứng chi tiết:**

1. **Khóa kỳ kế toán KHÔNG được kiểm tra ở đúng con đường ghi sổ được dùng nhiều nhất** — API khóa/mở
   kỳ có thật, nhưng `voucherService.js` (PK1/PT1/PC1/BC1/BN1 — Phiếu kế toán, Phiếu thu, Phiếu chi, Báo
   Có, Báo Nợ), `closingEntryService.js` (kết chuyển cuối kỳ), `bankService.js` **không gọi kiểm tra kỳ
   khóa trước khi ghi**. → **P0**, xem mục 4.1.
2. **Xuất Excel/PDF chỉ tồn tại cho 2 báo cáo** (BCTC B01/B02/B03, Bảng cân đối phát sinh) — toàn bộ các
   module "done" còn lại (hóa đơn bán/mua, giảm giá, phân bổ chi phí, sổ quỹ/ngân hàng/công nợ, TSCĐ,
   CCDC, lương, BHXH...) **không có xuất Excel/PDF**.
3. **In chứng từ chỉ có cho 5 chứng từ cũ** (PK1/PT1/PC1/BC1/BN1 qua `printController.js`) + UNC + phiếu
   lương — hóa đơn bán/mua hàng, giảm giá, báo giá, thanh lý TSCĐ/CCDC... không có in.
4. **Vòng đời chứng từ 5 trạng thái (nháp/chờ duyệt/đã duyệt/đã ghi sổ/đã hủy) chỉ có ở UNC** — các
   luồng còn lại (hóa đơn bán/mua, giảm giá, phân bổ chi phí) dùng mô hình 4 trạng thái đơn giản hơn
   (nháp/xác nhận/ghi sổ/hủy), gộp "duyệt" và "ghi sổ" làm 1 hành động — đây là quyết định phạm vi đã
   duyệt trước đây (`docs/decisions/2026-07-08_sales-purchase-scope-decision.md`), không phải sai sót,
   nhưng **không đạt tiêu chí mới** của người phụ trách.
5. **Phân quyền chi tiết theo hành động (xem/thêm/sửa/duyệt/ghi sổ/hủy ghi sổ riêng biệt) chỉ có ở phân
   hệ `jv`** (`jv.view`/`jv.approve`/`jv.cancel`) — hầu hết module khác chỉ có `.view` + `.manage` gộp
   chung mọi thao tác ghi (tạo/sửa/xác nhận/ghi sổ/hủy) vào 1 permission.

**Việc đã làm ngay trong Giai đoạn 0 (không phải chỉ audit giấy):**

- Sửa cơ chế "Sắp có": `SHOW_DEVELOPMENT_FEATURES` → `false`, menu `'todo'` ẩn hẳn khỏi sidebar; menu
  `'partial'` (có nội dung thật) vẫn hiện, tự nhãn "Đang hoàn thiện" (mục 2).
  Xác nhận bằng Playwright thật: badge "Sắp có" = 0 trên toàn sidebar, `/cash/cash-reconcile` không còn
  hiện. 0 console error.
- Regenerate `NAVIGATION-MATRIX.md` (lỗi thời từ 2026-07-06) khớp thực trạng.
- Cập nhật test `testNavT04ViewLoaders.js` (32/32 PASS) khớp hành vi mới.

### Nguyên tắc audit bắt buộc (bổ sung 2026-07-09, sau bài học audit sai ở mục 4.1)

Khi sửa `IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01`, phát hiện kết luận P0-1 ở mục 4.1 tài liệu này
**sai một phần** — do audit chỉ `grep` thư mục `src/services/`, bỏ sót guard đặt ở tầng
`src/controllers/`. Người phụ trách yêu cầu rút kinh nghiệm chính thức bằng văn bản, áp dụng cho
mọi audit sau này trong tài liệu này và các tài liệu tương tự:

> **Một chức năng KHÔNG được kết luận "thiếu" hoặc "đã có" nếu chưa kiểm tra đủ:**
> Route (`server.js`) → Controller (`src/controllers/`) → Service (`src/services/`) →
> DB/constraint (schema, CHECK, FK) → Middleware/Permission → Test (`src/config/test*.js`) →
> UI flow (`public/app.js`) → dữ liệu thật trong DB.
>
> Grep 1 thư mục duy nhất (vd chỉ `src/services/`) **không đủ căn cứ** để kết luận một cơ chế bảo
> vệ/nghiệp vụ có tồn tại hay không — logic có thể đặt ở bất kỳ tầng nào trong chuỗi trên, và các
> tầng khác nhau có thể dùng cách viết khác nhau (helper dùng chung vs kiểm tra inline) cho cùng
> một bất biến nghiệp vụ.

Mọi kết luận "thiếu X" trong tài liệu này từ 2026-07-09 trở đi đều đã được đối chiếu theo nguyên
tắc trên trước khi ghi nhận là P0/P1/P2 — nếu phát hiện kết luận nào trước đó chưa đạt chuẩn này,
đính chính theo đúng cách đã làm ở mục 4.1 (giữ nguyên bản gốc, thêm chú thích đính chính, không
xóa lịch sử).

---

## 2. Nguyên nhân gốc "Sắp có" — cơ chế kỹ thuật và cách đã sửa

`public/app.js` dòng 439: menu có `getFeatureStatus(id) === 'todo'` hiện badge
`<span class="menu-item-coming">Sắp có</span>` trong sidebar; khi bấm vào, dòng 792-813 render
`coming-soon-card` với nhãn "Trong backlog" thay vì nội dung thật.

**Trước khi sửa:**

```js
export const SHOW_DEVELOPMENT_FEATURES = true;
export function isMenuVisible(menuId, showDevFeatures = SHOW_DEVELOPMENT_FEATURES) {
  const status = getFeatureStatus(menuId);
  if (status === 'broken' || status === 'hidden') return false;
  if ((status === 'todo' || status === 'partial') && !showDevFeatures) return false;
  return true;
}
```

Cờ này đã tồn tại sẵn từ trước (ticket NAV-T04), với comment gốc giải thích rõ: *"Đổi thành false khi
triển khai production nghiêm ngặt muốn ẩn hẳn mọi chức năng chưa 'done' — đây là quyết định vận hành"*
— tức là hệ thống đã có công tắc cho đúng tình huống này từ trước, chỉ chưa được bật.

**Đã sửa (`public/navigationConfig.js`):**

```js
export const SHOW_DEVELOPMENT_FEATURES = false;
export function isMenuVisible(menuId, showDevFeatures = SHOW_DEVELOPMENT_FEATURES) {
  const status = getFeatureStatus(menuId);
  if (status === 'broken' || status === 'hidden') return false;
  if (status === 'todo' && !showDevFeatures) return false;   // chỉ 'todo' bị cờ chi phối
  return true;                                                 // 'partial' luôn hiện
}
```

**Quyết định kỹ thuật cần lưu ý:** `'todo'` (174 mục, hoàn toàn chưa có gì) bị ẩn hẳn — đúng lựa chọn
"ẩn" mà người phụ trách cho phép. `'partial'` (4 mục: `exception-center`, `payroll-report`,
`tool-disposal`, `rpt-notes`) **không bị ẩn** vì đã có UI + dữ liệu thật (không phải placeholder rỗng),
và tự nhãn rõ "Đang hoàn thiện" ngay trên sidebar — đúng lựa chọn thứ 2 mà người phụ trách cho phép
("ẩn HOẶC ghi rõ trạng thái"). Nếu người phụ trách muốn ẩn luôn cả 4 mục `partial` này, chỉ cần đổi 1
điều kiện (`status === 'todo'` → `status === 'todo' || status === 'partial'`).

**Giới hạn còn lại:** badge hiện tại KHÔNG có "người phụ trách và thời hạn hoàn thành" như yêu cầu đầy
đủ của mục 1 — hệ thống chưa có data model cho việc gán owner/deadline theo từng menu. Đây là việc cần
quyết định riêng (có đáng làm không, gắn vào đâu — `ACTIVE-BACKLOG.md` đã đóng vai trò này ở mức ticket,
chưa ở mức từng menu item).

**Đã kiểm chứng:**

- `testNavT04ViewLoaders.js`: 32/32 PASS (đã cập nhật 3 assertion khớp hành vi mới, xem mục 8).
- Playwright thật (script tạm, không commit): đăng nhập admin → xác nhận `/cash/cash-reconcile`
  ("Đối chiếu quỹ") không còn trong sidebar; `exception-center` ("Hàng chờ ngoại lệ kế toán") vẫn hiện
  kèm badge "Đang hoàn thiện"; menu `done` (Phiếu thu) vẫn mở được bình thường; **đếm toàn sidebar: 0
  badge "Sắp có" còn lại**; 0 console error.

---

## 3. Bảng tổng hợp theo phân hệ (16 nhóm)

Nguồn: tính trực tiếp từ `public/navigationConfig.js` (không suy đoán). Chi tiết từng menu (250 dòng) ở
[NAVIGATION-MATRIX.md](file:///f:/MiniERP/docs/project-audit/NAVIGATION-MATRIX.md) mục 5 (đã regenerate
cùng ngày).

| Phân hệ | Tổng | Done | Partial | Todo | Tỷ lệ dùng được |
| --- | --- | --- | --- | --- | --- |
| Tiền lương | 12 | 8 | 1 | 3 | **75%** |
| Công cụ dụng cụ | 13 | 7 | 1 | 5 | **62%** |
| Kế toán tổng hợp | 17 | 10 | 0 | 7 | **59%** |
| BHXH và Công đoàn | 8 | 4 | 0 | 4 | **50%** |
| Ngân hàng | 15 | 7 | 0 | 8 | **47%** |
| Tài sản cố định | 15 | 7 | 0 | 8 | **47%** |
| Tổng quan kế toán | 13 | 5 | 1 | 7 | **46%** |
| Báo cáo | 23 | 9 | 1 | 13 | **43%** |
| Thiết lập kế toán | 18 | 5 | 0 | 13 | **28%** |
| **Quỹ tiền mặt** | **13** | **3** | **0** | **10** | **23%** ⚠️ ví dụ người phụ trách nêu |
| Công nợ phải thu — AR | 19 | 4 | 0 | 15 | **21%** |
| Công nợ phải trả — AP | 17 | 2 | 0 | 15 | **12%** |
| Kế toán kho & HTK | 16 | 1 | 0 | 15 | **6%** |
| Chi phí và giá vốn | 23 | 0 | 0 | 23 | **0%** |
| Thuế | 14 | 0 | 0 | 14 | **0%** |
| Ngân sách & Quản trị TC | 14 | 0 | 0 | 14 | **0%** |
| **TỔNG** | **250** | **72** | **4** | **174** | **30.4%** |

**Đọc bảng này thế nào:** cột "Done" là chức năng đã có API + UI + hạch toán qua Posting Engine + test
PASS (định nghĩa "hoàn thành" CŨ của dự án — chỉ 4-5 tiêu chí kỹ thuật). Định nghĩa "hoàn thành" MỚI của
người phụ trách có **10 tiêu chí** (mục 1 yêu cầu gốc) — mục 4 dưới đây đối chiếu 72 mục "done" này với
10 tiêu chí mới, và kết luận: **không có mục nào trong 72 mục đạt đủ cả 10/10** (chủ yếu thiếu xuất
Excel/PDF, audit log tập trung, và phân quyền chi tiết theo hành động).

---

## 4. Đối chiếu 10 tiêu chí "hoàn thành" — bằng chứng cross-cutting

Áp dụng rubric người phụ trách đưa ra (mục 2 yêu cầu gốc) cho hạ tầng dùng chung, vì kiểm tra riêng
từng 72 mục "done" theo 9 cột sẽ trùng lặp — phần lớn các mục dùng chung 1 cơ chế (Posting Engine, 1
kiểu audit, 1 kiểu export). Bảng dưới liệt kê theo tiêu chí, không theo module.

| # | Tiêu chí | Hiện trạng thật (bằng chứng) |
| --- | --- | --- |
| 1 | Giao diện nhập liệu/danh sách/chi tiết | ✅ Có cho 72 mục `done` — kiểm chứng Playwright cho phần lớn (xem acceptance/*.md từng ticket) |
| 2 | API/backend đầy đủ | ✅ Có cho 72 mục `done` |
| 3 | Validate dữ liệu | ✅ Có ở tầng service (vd `validateVoucherPayload`, CHECK constraint DB) — chưa audit riêng từng field |
| 4 | Trạng thái chứng từ đủ 5 bước (nháp/chờ duyệt/đã duyệt/đã ghi sổ/đã hủy) | ⚠️ **Chỉ UNC có đủ** (`draft→pending→approved→sent→paid→posted→cancelled`, migration 011). Hóa đơn bán/mua, giảm giá: 4-5 trạng thái, gộp duyệt+ghi sổ (`draft→confirmed→posted→cancelled[→reversed]`). Phân bổ chi phí: `draft→calculated→posted→cancelled→reversed`. Chứng từ kho: chỉ `draft→posted→reversed`, không có bước duyệt. |
| 5 | Sinh bút toán kế toán | ✅ Toàn bộ 72 mục ghi sổ đều qua `PostingEngine.postEvent()` hoặc `VoucherService.postVoucher()` — không có module nào tự cộng/trừ số dư thủ công (đúng yêu cầu mục 3) |
| 6 | Cập nhật sổ chi tiết liên quan | ✅ Sổ chi tiết (`cash-ledger`, `bank-ledger`, `ar-ledger`, `ap-ledger`, `fa-ledger` qua `fa-reconcile`...) đọc trực tiếp từ `ct00` — cùng nguồn với sổ cái, không lệch theo thiết kế |
| 7 | In/xuất Excel/PDF | ❌ **Chỉ 2/72**: xuất Excel cho BCTC (B01/B02/B03) và Bảng cân đối phát sinh (`exportController.js`). In (browser `window.print()`) chỉ có cho PK1/PT1/PC1/BC1/BN1 (`printController.js`, whitelist cứng 5 loại), UNC (route riêng), phiếu lương. **~65/72 mục `done` không có in/xuất gì.** |
| 8 | Phân quyền theo vai trò (đủ hành động) | ⚠️ Có `.view` cho mọi module, nhưng **phân quyền theo HÀNH ĐỘNG riêng (duyệt/ghi sổ/hủy ghi sổ) chỉ có ở `jv`** (`jv.approve`/`jv.cancel`). Các module còn lại (`sales_invoice`, `purchase_invoice`, `sales_discount`, `sales_quote`, `purchase_allocation`, `insurance`, `payroll`, `assets`) chỉ có `.view`+`.manage` — 1 permission gộp tạo/sửa/xác nhận/ghi sổ/hủy. `bank` có 4 permission (`view/create/edit/manage`) nhưng cũng không tách duyệt/hủy. |
| 9 | Audit log (ai tạo/sửa/duyệt/hủy) | ⚠️ **Có ở mức cột dữ liệu** (`created_by`/`confirmed_by`/`posted_by` — xác nhận trong 14 service file) nhưng **audit log TẬP TRUNG** (bảng `audit_logs` + màn `Nhật ký thay đổi`) chỉ thật sự ghi nhận từ `fixedAssetService.js`, `toolService.js`, và thao tác khóa/mở kỳ (`periodController.js` qua `logAudit()`). Các module còn lại (cash/bank/AR/AP/payroll/insurance) có dữ liệu accountability riêng trong bảng của mình nhưng **không xuất hiện trong màn "Nhật ký thay đổi" chung**. |
| 10 | Test nghiệp vụ + đối chiếu số liệu | ✅ 38 bộ test (`npm test`), phần lớn có test API thật + một số có Playwright thật — mức độ tốt nhất trong 10 tiêu chí |

**Kết luận mục 4:** hạ tầng lõi (bút toán, sổ chi tiết, test) đã vững. Khoảng trống lớn nhất và đồng
loạt nhất là **#7 (xuất/in)**, **#8 (phân quyền chi tiết)**, **#9 (audit log tập trung)** — cả 3 đều là
**hạ tầng dùng chung**, nên sửa 1 lần sẽ nâng chuẩn cho toàn bộ 72 mục `done` cùng lúc, thay vì phải sửa
riêng từng module.

### 4.1. Phát hiện P0 riêng — khóa kỳ kế toán không được thực thi ở đường ghi sổ chính

> **Đính chính 2026-07-09 (sau khi bắt tay sửa `IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01`):** kết
> luận dưới đây SAI MỘT PHẦN — khi đọc trực tiếp `voucherController.js` (thay vì chỉ
> `voucherService.js`) phát hiện PK1/PT1/PC1/BC1/BN1 **đã được bảo vệ đầy đủ từ trước** (audit
> gốc chỉ grep `src/services/`, bỏ sót tầng controller). `bankService.js` cũng bị liệt sai — đó
> là CRUD danh mục TK ngân hàng, không phải chứng từ hạch toán, không cần khóa kỳ. `closingEntryService.js`
> cũng đã có guard riêng (không dùng `periodService` nhưng tương đương). **Phạm vi thật cần sửa
> chỉ có UNC (tạo/sửa/xóa)** — đã sửa xong, xem
> [acceptance/IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01.md](file:///f:/MiniERP/docs/project-audit/acceptance/IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01.md)
> mục 1 để có bảng đối chiếu đầy đủ + bằng chứng. Giữ nguyên nội dung gốc bên dưới để lưu vết audit
> trail, không xóa.

Yêu cầu mục 3 người phụ trách: *"Có khóa kỳ kế toán"* + kịch bản nghiệm thu #12: *"Khóa kỳ kế toán →
không cho sửa chứng từ trong kỳ đã khóa."*

**Bằng chứng:**

- `POST /api/v1/periods/:id/lock`, `GET /api/v1/periods/check?date=...` (`periodController.js`,
  `periodService.js`) tồn tại thật, có ghi `logAudit()`.
- Import `periodService`/gọi kiểm tra kỳ khóa **CÓ** trong: `salesInvoiceService.js`,
  `salesDiscountService.js`, `purchaseAllocationService.js`, `purchaseInvoiceService.js`,
  `payrollService.js`, `toolService.js`, `fixedAssetService.js`, `fxRevalueService.js`,
  `insuranceService.js`, `uncService.js` (10 service).
- Import/gọi kiểm tra kỳ khóa **KHÔNG CÓ** trong: **`voucherService.js`** (đường ghi sổ của PK1 — Phiếu
  kế toán, PT1 — Phiếu thu, PC1 — Phiếu chi, BC1 — Báo Có, BN1 — Báo Nợ — 5 loại chứng từ **cũ nhất và
  dùng nhiều nhất** hệ thống), **`closingEntryService.js`** (kết chuyển cuối kỳ — chính là nghiệp vụ
  luôn chạy NGAY TRƯỚC khi khóa kỳ), **`bankService.js`**.

**Hệ quả thật:** người dùng có quyền ghi sổ vẫn có thể tạo/ghi sổ/hủy ghi sổ Phiếu thu, Phiếu chi, Báo
Có, Báo Nợ, Phiếu kế toán trong một kỳ đã khóa — đúng chỗ hổng mà kịch bản nghiệm thu #12 muốn chặn.
`PostingEngine.postEvent()` (dùng chung cho 10 module đã có check) và `VoucherService.postVoucher()`
(dùng cho 5 chứng từ cũ) là 2 con đường ghi `ct00` **tách biệt** — việc thêm check ở 10 caller riêng lẻ
thay vì tập trung 1 chỗ là nguyên nhân khiến `voucherService.js` bị bỏ sót.

**Chưa sửa trong tài liệu này** — đây là thay đổi hành vi ảnh hưởng đường ghi sổ chính, cần phương án rõ
ràng (chặn ở đâu: `VoucherService.postVoucher()`/`unpostVoucher()`, hay tập trung vào 1 điểm dùng chung
với `PostingEngine`?) và có thể cần dữ liệu test tái hiện — đề xuất làm ticket riêng đầu Giai đoạn 1 (mục
6.1).

---

## 5. Danh sách lỗi P0 / P1 / P2

*(Phân loại riêng cho phạm vi audit này — không trùng với P0/P1/P2 đã đóng trong `CHECKPOINT.md` các
ticket trước, vốn là các lỗi khác đã xử lý xong.)*

### P0 — chặn nghiệp vụ thật hoặc sai lệch số liệu, cần xử lý trước khi mở rộng thêm module mới

| # | Vấn đề | Bằng chứng | Đề xuất |
| --- | --- | --- | --- |
| P0-1 | Khóa kỳ kế toán không được kiểm tra trong `voucherService.js`/`closingEntryService.js`/`bankService.js` | Mục 4.1 | Ticket riêng đầu Giai đoạn 1 — xem mục 6.1 |
| P0-2 | Menu `todo` hiển thị "Sắp có" trong sidebar chính | Mục 2 | **Đã sửa trong tài liệu này** |

### P1 — hạ tầng dùng chung còn thiếu, ảnh hưởng nhiều module cùng lúc

| # | Vấn đề | Phạm vi ảnh hưởng |
| --- | --- | --- |
| P1-1 | Không có xuất Excel/PDF ngoài 2 báo cáo BCTC/CDPS | ~65/72 mục `done` |
| P1-2 | Không có in ngoài 5 chứng từ cũ + UNC + phiếu lương | Hóa đơn bán/mua, giảm giá, báo giá, thanh lý TSCĐ/CCDC... |
| P1-3 | Phân quyền chỉ có `.view`+`.manage`, không tách duyệt/ghi sổ/hủy | Mọi module trừ `jv` |
| P1-4 | Audit log tập trung chỉ phủ TSCĐ/CCDC/khóa kỳ | cash/bank/AR/AP/payroll/insurance không có trong màn "Nhật ký thay đổi" |
| P1-5 | Vòng đời chứng từ thiếu bước "chờ duyệt" riêng (trừ UNC) | Hóa đơn bán/mua, giảm giá, phân bổ chi phí |
| P1-6 | Đối chiếu quỹ tiền mặt, kiểm kê quỹ chưa có (todo) | Đúng ví dụ người phụ trách nêu — Quỹ tiền mặt chỉ 23% |
| P1-7 | 3 phân hệ 0%: Chi phí-giá vốn, Thuế, Ngân sách & QTTC | 51 menu hoàn toàn chưa có gì |

### P2 — hoàn thiện, không chặn nghiệp vụ hiện tại

| # | Vấn đề |
| --- | --- |
| P2-1 | `ar-customers`/`ap-vendors` dùng chung view `partners`, chưa tách nội dung riêng (đã ghi backlog từ NAVIGATION-MATRIX.md gốc) |
| P2-2 | Badge "Đang hoàn thiện"/"Trong backlog" chưa có tên người phụ trách + thời hạn cụ thể (mục 2 giới hạn) |
| P2-3 | `tool-disposal` thiếu cột `disposal_proceeds`/`disposal_cost` ở tầng dữ liệu (`tool_movements`) — cần migration riêng nếu muốn đồng bộ với `fa_movements` |

---

## 6. Kế hoạch Giai đoạn 1-6 — hiệu chỉnh theo thực trạng thật

Khung 6 giai đoạn người phụ trách đề ra được **giữ nguyên cấu trúc**, nhưng nội dung từng giai đoạn hiệu
chỉnh lại theo thực trạng đã xác nhận ở mục 3-5 — không lặp lại việc đã xong, không đánh giá thời gian
kiểu "ngày lịch" (dự án này vận hành theo từng ticket một trong phiên làm việc với AI, không phải nhóm
dev theo giờ hành chính — thời gian ước lượng dưới đây là **số ticket/đơn vị công việc**, không phải cam
kết ngày).

### Giai đoạn 1 — Lõi kế toán: hầu hết ĐÃ CÓ, còn 3 khoảng trống cụ thể

**Đã có (không làm lại):** danh mục tài khoản (`accounts`/`setup-coa`, done), Posting Engine tập trung
(`postingEngine.js`), sổ cái + nhật ký chung (done), số chứng từ tự động theo `ma_ct+YYMM+seq`
(`nextSttRec`), dimension `ma_dvcs` xuyên suốt, bút toán Nợ/Có cân bắt buộc (constraint ở tầng
`PostingEngine`), chứng từ đã ghi sổ chặn sửa trực tiếp (`voucherController.updateVoucher` check
`status='2'`), chỉ hạch toán TK chi tiết (`validateDetailAccount`).

**Còn thiếu — 3 ticket đề xuất theo thứ tự ưu tiên:**

1. **Khóa kỳ kế toán — thực thi đủ ở mọi đường ghi sổ** (P0-1). Cần quyết định: tập trung check vào 1
   điểm (sửa `PostingEngine.postEvent()` + `VoucherService.postVoucher()`/`unpostVoucher()`) hay giữ
   phân tán nhưng bổ sung 3 chỗ thiếu. Có test tái hiện (tạo chứng từ trong kỳ đã khóa → phải bị chặn).
2. **Audit log tập trung** — mở rộng `logAudit()` (đã có sẵn, dùng cho khóa kỳ + TSCĐ/CCDC) sang các
   service còn thiếu, HOẶC ghi trực tiếp trong `PostingEngine.postEvent()`/`VoucherService` (v́ đây là
   2 điểm mọi bút toán đều đi qua — sửa 1 chỗ, phủ toàn bộ, tránh phải sửa từng service như cách làm cũ
   của TSCĐ/CCDC).
3. **Phân quyền chi tiết theo hành động** — quyết định có cần tách `.approve`/`.post`/`.cancel` riêng
   cho từng module hay chỉ cần ở mức đủ dùng (hiện `.manage` đã chặn được người không có quyền, chỉ là
   không phân biệt được "ai được duyệt" vs "ai được ghi sổ" trong cùng 1 người có `.manage`).

### Giai đoạn 2 — Quỹ tiền mặt: 23% → cần làm 10 menu còn `todo`

Đã có: Phiếu thu, Phiếu chi (qua `voucherService`, `voucherType: PT1/PC1`), Sổ quỹ tiền mặt.

Chưa có (đúng 10 mục nêu ở P1-6): Thu khác, Chi khác, Chuyển tiền giữa các quỹ, Tạm ứng, Hoàn ứng, Đề
nghị thanh toán, **Kiểm kê quỹ, Đối chiếu quỹ** (2 mục người phụ trách nêu tên trực tiếp), Báo cáo thu
chi theo ngày, Số dư quỹ theo loại tiền & đơn vị.

Lưu ý logic: PT1/PC1 hiện đã đi qua `voucherService.js` — nghĩa là "Tạm ứng"/"Hoàn ứng" có thể tái dùng
đúng con đường này (voucher type mới) thay vì tạo phân hệ riêng, cần khảo sát kỹ trước khi quyết định
(đúng bước 1-2 của quy trình bắt buộc CLAUDE.md — không suy đoán nghiệp vụ).

### Giai đoạn 3 — Ngân hàng: 47% → còn 8 menu `todo`

Đã có: Báo Có/Báo Nợ, Danh mục TK ngân hàng, Ủy nhiệm chi (đủ vòng đời draft→...→posted), Nhập sao kê +
Đối chiếu sao kê, Số dư TK ngân hàng.

Chưa có: Giấy nộp tiền, Chuyển tiền nội bộ, Vay và trả nợ vay, Phí ngân hàng, Lãi tiền gửi/vay, Giao
dịch chưa khớp (danh sách xử lý riêng — hiện đối chiếu sao kê có nhưng chưa rõ có màn riêng cho phần
"chưa khớp" hay gộp trong `bank-reconcile`, cần khảo sát), Sổ tiền gửi ngân hàng (riêng khỏi sổ chi tiết
chung), Theo dõi hạn mức tín dụng.

### Giai đoạn 4 — Công nợ phải thu/phải trả: AR 21%, AP 12%

Đã có: hóa đơn bán/mua hàng cần hạch toán (`ar-invoice`/`ap-invoice`), báo giá, giảm giá sau ghi sổ, sổ
công nợ 131/331, danh sách KH/NCC (dùng chung view `partners`, P2-1).

Chưa có (30 mục cộng gộp AR+AP): thu tiền KH, thanh toán NCC, tạm ứng/ứng trước 2 chiều, bù trừ công nợ,
điều chỉnh công nợ, công nợ theo hợp đồng/đơn hàng/dự án, tuổi nợ, cảnh báo quá hạn, xác nhận công nợ,
đối chiếu công nợ, dự phòng nợ khó đòi, sổ chi tiết công nợ riêng, báo cáo tổng hợp.

### Giai đoạn 5 — Kho, mua hàng, bán hàng, giá vốn: Kho 6%, Chi phí-giá vốn 0%

Đã có: hóa đơn mua hàng (phạm vi tối thiểu — header + STOCK/EXPENSE_SERVICE, không FIFO/AVCO/xuất kho
theo quyết định phạm vi đã duyệt trước đây), phân bổ chi phí mua hàng.

Chưa có: toàn bộ phần kho vận hành (nhập/xuất/chuyển kho/kiểm kê/điều chỉnh/sổ kho/thẻ kho), **toàn bộ
23 mục Chi phí và giá vốn (0%)** — đây là phân hệ lớn nhất còn 0%, bao gồm giá thành sản xuất (NVL/nhân
công/SXC/dở dang/tính giá thành) — phạm vi này phụ thuộc Blueprint ERP dệt-may (đã ghi nhận trong
`docs/decisions/` là BLOCKED chờ khảo sát chuỗi cung ứng NPL, không phải bỏ sót).

### Giai đoạn 6 — Báo cáo: 43%, cốt lõi TT99 đã có

Đã có: B01/B02/B03 (TT200 + TT99 đa khung), sổ nhật ký chung, sổ công nợ 131/331, dashboard quản trị,
export Excel cho BCTC + CDPS.

Chưa có: BCLCTT gián tiếp (`rpt-cashflow` — đã ghi nhận rõ trong `PROJECT_STATUS.md` là việc tiếp theo),
thuyết minh BCTC đầy đủ (`rpt-notes` mới `partial`), sổ quỹ/sổ ngân hàng/sổ TSCĐ riêng theo mẫu báo cáo
(khác với sổ chi tiết chung đã có), báo cáo quản trị theo dự án/hợp đồng/khách hàng (phụ thuộc dimension
dự án/hợp đồng — chưa có trong `setup-dimensions`, hiện vẫn `todo`).

**2 phân hệ ngoài phạm vi 6 giai đoạn gốc nhưng cũng 0%:** Thuế (14 mục — hóa đơn điện tử, VAT, TNCN,
TNDN...) và Ngân sách & Quản trị TC (14 mục) — người phụ trách không liệt kê trong 6 giai đoạn gốc, cần
xác nhận có đưa vào lộ trình hay giữ ngoài phạm vi dự án hiện tại.

---

## 7. Khuyến nghị mô hình thực thi

Toàn bộ 76 mục `done`/`partial` hiện tại của dự án này được xây theo đúng mô hình: **1 ticket nhỏ, phạm
vi hẹp, có khảo sát trước, có bằng chứng, có test PASS, có phê duyệt trước khi migration** — không phải
làm đại trà nhiều module cùng lúc. Khuyến nghị **giữ nguyên mô hình này** cho 174 mục còn lại thay vì cố
"làm hết Giai đoạn 2" trong 1 lần: mỗi mục ở mục 6 nên tách thành ticket riêng (như `DB-FIELD-WIDTH-T01`,
`SALES-INV-T01`... đã làm), có khảo sát bảng đọc/ghi trước, chờ duyệt nếu đổi schema.

**Việc cần quyết định trước khi bắt đầu Giai đoạn 1-6 (không thể tự quyết vì ảnh hưởng phạm vi/kiến
trúc):**

1. Thứ tự ưu tiên thật giữa 6 giai đoạn — đề xuất giữ theo đúng thứ tự người phụ trách đưa ra (Quỹ tiền
   mặt trước, vì đúng ví dụ "Sắp có" đã nêu), nhưng **P0-1 (khóa kỳ)** nên làm trước cả Giai đoạn 2 vì nó
   là lỗ hổng dữ liệu, không phải tính năng thiếu.
2. Phạm vi "Tạm ứng"/"Hoàn ứng" — dùng chung `voucherService.js` (thêm voucher type) hay tách riêng?
3. Thuế + Ngân sách & QTTC (28 mục, ngoài 6 giai đoạn gốc) — có đưa vào lộ trình không?
4. Mức đầu tư cho P1-1/P1-2/P1-3/P1-4 (export/in/phân quyền/audit log) — làm tập trung 1 lần (khuyến
   nghị, vì đây là hạ tầng dùng chung, sửa 1 lần lợi cho toàn bộ 72 mục `done`) hay làm dần theo từng
   module khi đến lượt.

---

## 8. File đã thay đổi trong Giai đoạn 0

| File | Thay đổi |
| --- | --- |
| `public/navigationConfig.js` | `SHOW_DEVELOPMENT_FEATURES`: `true`→`false`; `isMenuVisible()`: chỉ `'todo'` bị cờ chi phối, `'partial'` luôn hiện |
| `src/config/testNavT04ViewLoaders.js` | Cập nhật 3 assertion khớp hành vi mới (32/32 PASS) |
| `docs/project-audit/NAVIGATION-MATRIX.md` | Regenerate bảng mục 5 + số liệu mục 6 (250 menu, không còn 247) |
| `docs/project-audit/ifs-tt99-status-audit.md` | Tài liệu này (mới) |

**Không migration, không đổi schema, không đổi business logic của bất kỳ module `done` nào** — đúng
phạm vi "audit + dọn menu" của Giai đoạn 0.

## 9. Kết quả kiểm thử

- `testNavT04ViewLoaders.js` (chạy riêng): 32/32 PASS.
- Playwright thật (script tạm, không commit): 5/5 kịch bản đúng kỳ vọng, 0 console error (mục 2).
- Full `npm test`: xem báo cáo cuối phiên (mục kế tiếp trong báo cáo gửi người phụ trách) — 38 bộ, đếm
  trực tiếp bằng `grep -o 'node src/config' package.json | wc -l` trước khi chạy.

---

## 10. Việc KHÔNG làm trong Giai đoạn 0 (đúng phạm vi "audit trước, code sau")

- Không sửa P0-1 (khóa kỳ) — cần phương án + phê duyệt riêng (mục 6.1).
- Không thêm export Excel/PDF, không thêm audit log tập trung, không tách phân quyền chi tiết — đều là
  thay đổi hạ tầng dùng chung, cần quyết định phạm vi trước (mục 7).
- Không bắt đầu bất kỳ ticket nào của Giai đoạn 1-6 — chờ người phụ trách xác nhận thứ tự ưu tiên.
- Không động vào 72 mục `done`/4 mục `partial` hiện có — chỉ đọc để đánh giá, không sửa.
