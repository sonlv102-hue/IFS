# IFS-TT99-REBUILD-ROADMAP-T01 — Kế hoạch làm mới hệ thống theo TT99

**Ngày:** 2026-07-09
**Trạng thái:** 🟡 CHỜ DUYỆT — tài liệu kế hoạch, chưa chạy bất kỳ migration/seed/rebuild nào.
**Nguồn dữ liệu:** `F:\MiniERP\TT99.xlsx` (đọc trực tiếp bằng `exceljs`), khảo sát trực tiếp
`MinERP_DEV` (không suy đoán), khảo sát trực tiếp source code hiện tại.

> **Lưu ý về phương pháp:** Toàn bộ số liệu trong tài liệu này lấy từ truy vấn thật (SQL) hoặc đọc
> file thật (Excel) — không có số liệu suy đoán. Các chỗ chưa xác minh được đầy đủ ghi rõ "cần xác
> nhận thêm" thay vì đoán.

---

## 1. Hiện trạng hệ thống cũ

### 1.1. Chart of accounts (`dmtk`)

- **628 tài khoản** đang hoạt động, dùng chung cho toàn bộ hệ thống (`ct00`, `acc_events`,
  `posting_rules.dr_prefixes/cr_prefixes`, mọi bảng chứng từ nghiệp vụ).
- Đã có sẵn cấu trúc phân cấp **đáng tin cậy**: `tk_me` (mã cha), `bac_tk` (cấp bậc) — khảo sát
  toàn bộ 628 dòng xác nhận 0 dòng bất nhất (`bac_tk > 1` mà `tk_me` rỗng).
- **91.3% (168/184) tài khoản TT99.xlsx đã có sẵn** trong `dmtk`, cùng mã số. Xem chi tiết đối
  chiếu ở `tt99-account-mapping.md` mục 4.
- **Chưa có cột `is_posting_account`** — hệ thống hiện xác định "tài khoản cha không được hạch
  toán" bằng cách chạy lại 1 truy vấn LIKE-prefix mỗi lần validate (xem mục 3.1), thay vì đọc 1
  cột có sẵn.
- Trong 628 tài khoản, chỉ **305 tài khoản đã từng thực sự phát sinh** trong `ct00` (330.340 dòng
  chứng từ) — phần còn lại là danh mục dự phòng chưa dùng.

### 1.2. Chứng từ & sổ sách

- Chứng từ lõi (PK1/PT1/PC1/BC1/BN1): bảng `ph11/ph41/ph46/ph51/ph56` (header) +
  `ct11/ct41/ct46/ct51/ct56` (chi tiết) — vòng đời 5 trạng thái đã chuẩn hóa
  (`IFS-G1-VOUCHER-LIFECYCLE-T01`), khóa kỳ đã enforce
  (`IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01`), phân quyền theo hành động đã đủ
  (`IFS-G1-ACTION-PERMISSION-T01`), audit log tập trung đã có (`IFS-G1-AUDIT-LOG-T01`).
- **Sổ cái thật sự = `ct00`** (330.340 dòng) — MỌI phân hệ (bán hàng, mua hàng, lương, BHXH, TSCĐ,
  CCDC, tỷ giá, kết chuyển...) đều ghi vào đây thông qua **Posting Engine tập trung**
  (`src/services/postingEngine.js` + bảng `acc_events`) — không có module nào tự ý cập nhật số dư
  thủ công. Đây là điểm kiến trúc **đã đúng theo đúng nguyên tắc TT99/IFRS** yêu cầu, không cần
  rebuild.
- `posting_rules` (19 event code) lưu `dr_prefixes`/`cr_prefixes` dưới dạng **dữ liệu cấu hình có
  hiệu lực theo thời gian** (`effective_from/to`) — không hard-code TK trong logic JS, chỉ hard-code
  trong seed migration (chấp nhận được, vì đây là dữ liệu cấu hình, không phải business logic).
- Báo cáo tài chính (B01/B02/B03 + biến thể giữa niên độ) đọc từ `report_templates` +
  `report_lines` (không có trong khảo sát này nhưng đã xác nhận ở audit trước:
  "BCTC V2 đọc template từ DB, không hard-code") — **đúng nguyên tắc "báo cáo lấy từ ledger, không
  lấy trực tiếp từ chứng từ rời rạc"** đã yêu cầu.

### 1.3. Menu / Navigation

- **100% code-based**, không có bảng DB nào điều khiển menu hiện tại — toàn bộ nằm trong
  `public/navigationConfig.js` (`MENU_CONFIG`, `FEATURE_REGISTRY`, `NAVIGATION_REGISTRY`).
- 2 bảng `menu`/`menu_hddt` tồn tại trong DB nhưng là **di sản từ database gốc khảo sát ban đầu**
  (754 bảng) — grep toàn bộ `src/` xác nhận **0 chỗ nào code hiện tại tham chiếu tới 2 bảng này**.
  Không phải hệ thống menu đang dùng — có thể bỏ qua hoàn toàn, không cần rebuild hay xử lý.
- Giai đoạn 0 (audit TT99 trước đó) đã xác nhận: 250 menu item, chỉ 30.4% thật sự dùng được (72
  done + 4 partial), 174 còn "todo" (đã ẩn khỏi sidebar, không còn hiện "Sắp có").

### 1.4. Permissions

- Đã đủ mô hình phân quyền chi tiết theo hành động (`view/create/update/delete/approve/cancel`)
  cho 3 nhóm `jv`/`cash`/`bank` (vừa hoàn thành `IFS-G1-ACTION-PERMISSION-T01`). Chưa có scope
  theo chi nhánh (`AUTH-T02`, đang hoãn có chủ đích tới khi có ≥2 chi nhánh hoạt động thật).

---

## 2. Vấn đề kiến trúc hiện tại (thật, có bằng chứng — không phải "vá víu" lan man)

Phần lớn lo ngại "kiến trúc cũ không còn phù hợp" trong yêu cầu ban đầu **không được xác nhận
bởi bằng chứng thu thập được** đối với accounting core và chart of accounts — 2 phần này đã được
thiết kế đúng nguyên tắc (posting engine tập trung, không hard-code TK trong logic, dữ liệu tài
khoản đã 91% khớp TT99 với hierarchy đáng tin cậy). Các vấn đề THẬT, cụ thể, đã xác minh:

1. **Thiếu cột `is_posting_account`** trên `dmtk` — hệ quả: ít nhất **8 file service**
   (`uncService.js`, `voucherService.js`, `postingEngine.js`, `bankService.js`,
   `payrollService.js`, `toolService.js`, `fixedAssetService.js`, `fxRevalueService.js`) tự viết
   lại cùng 1 logic LIKE-prefix để kiểm tra "đây có phải TK tổng hợp không" — trùng lặp code,
   rủi ro lệch nhau nếu sửa 1 chỗ quên chỗ khác.
2. **16 tài khoản TT99 chưa có trong `dmtk`** (mục 4, `tt99-account-mapping.md`) — chủ yếu tài
   khoản chi tiết mới (thuế tối thiểu toàn cầu 82111/82112...), không áp dụng "tài sản sinh học"
   215-family cho công ty dệt may.
3. **31 tên tài khoản lệch chính tả/diễn đạt** so với văn bản TT99 chính thức — không sai bản
   chất, chỉ chưa đồng bộ hoàn toàn.
4. **1 hard-code TK thật trong code nghiệp vụ**: `bankService.js` kiểm tra `tk.startsWith('112')`
   — chấp nhận được (quy tắc cấu trúc mã TK 112 ổn định, không phải business rule dễ đổi), nhưng
   nên chuyển sang đọc từ cấu hình nếu muốn triệt để "không hard-code".
5. **Menu/module thực tế mới đạt 30.4%** so với tầm nhìn đầy đủ trong sheet `Demo`/`Module` —
   đây là khoảng cách **tiến độ triển khai theo roadmap**, không phải lỗi kiến trúc database.
   Phần lớn khoảng trống (BOM, Routing, Work Center, Production Order, Cost Center, Profit
   Center, Standard/Actual Costing...) thuộc nhóm sản xuất/costing nâng cao — đã **BLOCKED chờ
   Blueprint** theo quyết định trước đó của dự án, đúng vì công ty dệt may cần khảo sát nghiệp vụ
   thật trước khi thiết kế, không nên tạo module không có nghiệp vụ thật (đúng yêu cầu "Không chỉ
   tạo menu mới mà không có nghiệp vụ thật").

**Kết luận về mức độ "vá víu":** Lõi kế toán (chart of accounts, posting engine, sổ cái, báo cáo)
**không cần rebuild kiến trúc** — cần **hoàn thiện có mục tiêu** (bổ sung cột, seed 16 tài khoản,
dọn dẹp code trùng lặp). Phần thật sự cần "làm mới" là **mở rộng phạm vi module** theo đúng
roadmap Giai đoạn 2-6 đã chốt trước đó (Tiền/Ngân hàng → Công nợ → Mua/Bán/Kho → Báo cáo →
Thuế/Ngân sách), không phải viết lại từ đầu.

---

## 3. Danh sách bảng nên giữ / nên rebuild / nên bỏ

### 3.1. Nên GIỮ (không rebuild)

| Bảng | Lý do |
| --- | --- |
| `dmtk` | 628 dòng, 91.3% khớp TT99, hierarchy đáng tin cậy, 305 TK đã có dữ liệu thật (330K dòng `ct00`) — rebuild sẽ phá vỡ toàn bộ tham chiếu |
| `ct00`/`ct00history` | Sổ cái thật, 330.340 dòng dữ liệu thật, đã widen `so_ct`/`ma_ct` (migration 020/026) |
| `acc_events`, `posting_rules` | Posting Engine tập trung — đúng kiến trúc, đã có UNIQUE constraint chống trùng (migration 012) |
| `ph11/ct11`, `ph41/ct41`, `ph46/ct46`, `ph51/ct51`, `ph56/ct56` | Chứng từ lõi, vòng đời 5 trạng thái + khóa kỳ + phân quyền + audit log đều đã DONE |
| `accounting_periods`, `period_unlock_log` | Khóa kỳ đã enforce đầy đủ |
| `permissions`, `role_permissions`, `roles`, `users`, `user_roles` | Model phân quyền hoạt động tốt, chi tiết theo hành động, không có lỗ hổng đã biết (AUTH-T01 đã rà soát) |
| `audit_logs` | Tập trung, đã đủ 8+ action nghiệp vụ lõi, vừa bổ sung `user_agent`/`note` |
| `report_templates` + bảng liên quan | BCTC engine đọc từ DB, không hard-code |
| Toàn bộ bảng subledger đã DONE (`fixed_assets`, `tool_items`, `hr_employees`, `pr_runs`, `ins_run_headers`, `sales_invoices`, `purchase_invoices`, `bank_payment_orders`...) | Đã có test, có nghiệp vụ thật, dữ liệu thật |

### 3.2. Nên BỔ SUNG (không phải rebuild — thêm cột/dữ liệu vào bảng đang giữ)

| Việc | Chi tiết |
| --- | --- |
| `dmtk.is_posting_account` (cột mới, tính toán 1 lần từ `tk_me` hiện có) | Cho phép mọi service dùng chung 1 nguồn sự thật thay vì tự tính LIKE-prefix |
| Seed 16 tài khoản TT99 còn thiếu | Theo đúng mã/tên trong `tt99-account-mapping.md`, gắn đúng `tk_me`/`bac_tk` theo cấu trúc đã có |
| (Tùy chọn, không bắt buộc) đồng bộ 31 tên tài khoản theo đúng văn bản TT99 | Chỉ đổi `ten_tk`, không đổi mã — rủi ro thấp |

### 3.3. Nên BỎ hoặc đánh dấu inactive

| Bảng/dữ liệu | Lý do |
| --- | --- |
| `menu`, `menu_hddt` | Không được code nào tham chiếu — di sản database gốc, an toàn để bỏ qua (không xóa vội, chỉ xác nhận không dùng) |
| 7 tài khoản `161/417/441/461/466/611/631` trong `dmtk` | Đặc thù đơn vị sự nghiệp/DNNN hoặc phương pháp kiểm kê định kỳ — công ty này không dùng. **Đề xuất: đánh dấu `status` inactive, KHÔNG xóa** (có thể đã có dữ liệu lịch sử tham chiếu — cần kiểm tra trước khi làm bất cứ gì) |

### 3.4. KHÔNG có bảng nào cần rebuild triệt để (drop & tạo lại)

Không phát hiện bảng lõi kế toán nào ở trạng thái phải đập bỏ — mọi vấn đề đều xử lý được bằng
`ALTER TABLE ADD COLUMN` + seed dữ liệu bổ sung, giữ nguyên toàn bộ dữ liệu và tham chiếu hiện có.

---

## 4. Thiết kế database mới đề xuất

### 4.1. `dmtk` — bổ sung (không thay thế)

```
ALTER TABLE dmtk ADD is_posting_account BIT NULL;
-- Backfill 1 lần: is_posting_account = 1 trừ khi có tk khác nhận nó làm tk_me
UPDATE dmtk SET is_posting_account =
  CASE WHEN EXISTS (SELECT 1 FROM dmtk c WHERE RTRIM(c.tk_me) = RTRIM(dmtk.tk))
       THEN 0 ELSE 1 END;
ALTER TABLE dmtk ALTER COLUMN is_posting_account BIT NOT NULL;
```

Không tạo bảng `chart_of_accounts` mới song song với `dmtk` — sẽ tạo 2 nguồn sự thật xung đột
nhau (628 dòng dữ liệu thật + mọi FK/tham chiếu hiện có đều trỏ vào `dmtk.tk`). Thay vào đó, xem
`dmtk` **chính là** `chart_of_accounts` sau khi bổ sung cột còn thiếu — đáp ứng đủ 9 trường người
phụ trách yêu cầu:

| Trường yêu cầu | Cột `dmtk` tương ứng | Đã có? |
| --- | --- | --- |
| account_code | `tk` | ✅ |
| account_name | `ten_tk` (+ `ten_tk2` tiếng Anh) | ✅ |
| account_type | **chưa có cột riêng** — cần thêm | ❌ mới |
| parent_code | `tk_me` | ✅ |
| level | `bac_tk` | ✅ |
| is_posting_account | **chưa có** — mục trên | ❌ mới |
| normal_balance | **chưa có cột riêng** — cần thêm | ❌ mới |
| is_active | `status` | ✅ (đã có, char(1)) |
| created_at/updated_at | `date0`/`date` | ✅ (tên khác, chức năng tương đương) |

Đề xuất thêm 2 cột nữa cùng đợt: `account_type VARCHAR(20) NULL` và `normal_balance CHAR(1) NULL`
(`D`/`C`), backfill từ bảng mapping đã có ở `tt99-account-mapping.md` cho 184 mã TT99 — 444 mã
còn lại trong `dmtk` (chi tiết ngân hàng/khách hàng cụ thể của công ty) suy ra `account_type`/
`normal_balance` từ **tài khoản cha gần nhất đã được gắn nhãn** (kế thừa transitive qua `tk_me`),
không cần gắn tay từng dòng.

### 4.2. Accounting core — không đổi kiến trúc, chỉ dọn code trùng lặp

- Thêm 1 hàm dùng chung `isPostingAccount(pool, tk)` (hoặc đơn giản hơn: 1 JOIN đọc
  `dmtk.is_posting_account` trực tiếp) trong `src/services/postingEngine.js`, thay thế 8 chỗ tự
  viết LIKE-prefix hiện tại. **Không đổi behavior** — chỉ đổi nguồn đọc từ "tính lại mỗi lần" sang
  "đọc cột đã tính sẵn".
- Posting Engine, `acc_events`, `ct00`, `report_templates` giữ nguyên 100%.

### 4.3. Module/Menu — không cần bảng DB mới

Menu tiếp tục code-based (`navigationConfig.js`) — đây là quyết định kiến trúc hợp lý cho quy mô
hệ thống hiện tại (250 menu item, không cần CMS-hoá menu). Không đề xuất tạo bảng `menu`/`modules`
mới trong DB.

---

## 5. Thiết kế module/menu mới theo TT99.xlsx

Xem chi tiết đầy đủ tại `ifs-module-redesign.md`. Tóm tắt: sheet `Demo`/`Module` trong file là
**tầm nhìn ERP đầy đủ** (Production, BOM, Routing, Cost Center, Standard Costing...) — vượt xa
phạm vi một công ty dệt may SME đang ở giai đoạn accounting-first. Đề xuất giữ 20 module người
phụ trách liệt kê làm khung phân loại, nhưng gắn trạng thái Core/Phase 1/Phase 2/Later theo đúng
roadmap Giai đoạn 1-6 đã chốt trước đó (không tạo mới, chỉ ánh xạ lại cho khớp).

---

## 6. Phương án database — đánh giá A/B/C

### Phương án A — Giữ database cũ, bổ sung bảng/cột mới

**Ưu điểm:** Rủi ro thấp nhất. Không đụng 330K dòng `ct00`, 628 dòng `dmtk`, 40+ bộ test đang
PASS, hàng chục ticket đã DONE (posting engine, vòng đời chứng từ, phân quyền, audit log). Thời
gian triển khai ngắn (1 migration nhỏ + 1 seed script). Tận dụng được 91.3% dữ liệu TT99 đã khớp
sẵn.

**Nhược điểm:** Không "làm mới" theo nghĩa đen — nếu mục tiêu là trải nghiệm "hệ thống mới tinh"
thì phương án này không tạo cảm giác đó (vì đúng là không cần).

### Phương án B — Rebuild một phần (giữ user/role/permission, rebuild accounting core)

**Ưu điểm:** Nếu bằng chứng cho thấy accounting core hỏng thì đây là lựa chọn đúng.

**Nhược điểm chí mạng theo bằng chứng đã thu thập:** **Accounting core hiện tại KHÔNG hỏng** —
Posting Engine tập trung, không hard-code TK trong logic, 91.3% TK đã khớp TT99, sổ cái/báo cáo
đã đúng kiến trúc. Rebuild accounting core sẽ phải: viết lại `postingEngine.js`, di trú 330.340
dòng `ct00`, viết lại mọi test liên quan (ít nhất 15+ file test hiện đang PASS), rủi ro hồi quy
rất cao, không có lợi ích tương xứng với rủi ro.

### Phương án C — Rebuild toàn bộ MinERP_DEV

**Ưu điểm:** Sạch tuyệt đối về mặt hình thức.

**Nhược điểm:** Mất toàn bộ 330K dòng dữ liệu chứng từ thật, 628 tài khoản đã cấu hình (bao gồm
chi tiết ngân hàng/khách hàng công ty thật), toàn bộ user/role/permission đang hoạt động đúng,
toàn bộ dữ liệu test/nghiệm thu tích lũy qua ~45 checkpoint. Không có bằng chứng nào cho thấy cần
mức độ này. Vi phạm tinh thần "không suy đoán" nếu thực hiện mà không có lý do cụ thể được chứng
minh.

### Khuyến nghị

**Phương án A**, với phạm vi bổ sung cụ thể ở mục 4 (thêm 3 cột `dmtk`, seed 16 tài khoản, dọn 8
chỗ code trùng lặp). Đây là kết luận dựa trên bằng chứng thu thập được (mục 1-2), không phải theo
quán tính "giữ nguyên cho an toàn" — nếu khảo sát cho thấy accounting core thật sự hỏng thì đã đề
xuất Phương án B/C như quan điểm ban đầu người phụ trách nêu.

---

## 7. Kế hoạch migrate/seed dữ liệu tài khoản từ TT99.xlsx

1. **Migration 030** (schema): thêm 3 cột `dmtk.is_posting_account BIT`, `dmtk.account_type
   VARCHAR(20)`, `dmtk.normal_balance CHAR(1)` — nullable trước, backfill, rồi mới ràng buộc
   NOT NULL cho `is_posting_account`.
2. **Script backfill** (Node, đọc lại từ `dmtk` hiện có + bảng mapping đã tính ở
   `tt99-account-mapping.md`): tính `is_posting_account` từ `tk_me` (không suy đoán, tính toán
   thuần túy); gắn `account_type`/`normal_balance` cho 184 mã TT99 theo bảng mapping, kế thừa
   transitive cho các mã con/chi tiết ngân hàng-khách hàng (444 mã còn lại) từ tài khoản cha gần
   nhất đã gắn nhãn.
3. **Script seed 16 tài khoản mới** (Node, đọc trực tiếp `TT99.xlsx`, không hard-code danh sách
   trong code): với mỗi mã trong `Detail` chưa có trong `dmtk`, INSERT theo đúng `tk_me`/`bac_tk`
   suy ra từ cấu trúc mã (kế thừa thuật toán đã dùng ở `tt99-account-mapping.md`). **Idempotent**
   — chạy lại không tạo trùng (`IF NOT EXISTS` theo `tk`).
4. Log kết quả import ra file + console: số tài khoản đọc từ Excel, số đã có sẵn, số mới thêm, số
   bị bỏ qua (và lý do).

---

## 8. Kế hoạch test nghiệm thu

Ánh xạ đúng 15 tiêu chí người phụ trách yêu cầu:

| # | Tiêu chí | Cách kiểm chứng |
| --- | --- | --- |
| 1 | Import TT99.xlsx thành công | Script seed chạy xong, đúng log |
| 2 | Số lượng tài khoản khớp file | `SELECT COUNT(*) FROM dmtk WHERE tk IN (184 mã)` = 184 |
| 3 | Không có account_code trùng | `SELECT tk, COUNT(*) FROM dmtk GROUP BY tk HAVING COUNT(*)>1` = rỗng (đã xác nhận 0 trùng ở hiện trạng, test lại sau seed) |
| 4 | Tài khoản con nhận đúng parent_code | So khớp `tk_me` sau seed với bảng mapping đã tính |
| 5 | Tài khoản cha `is_posting_account=false` | Test 30 mã cha đã xác định |
| 6 | Tài khoản chi tiết `is_posting_account=true` | Test 154 mã chi tiết đã xác định |
| 7 | Không ghi sổ được vào tài khoản cha | Test gọi `postingEngine` với 1 TK cha thật (vd `128`) → phải bị chặn |
| 8 | Ghi sổ được vào tài khoản chi tiết | Test với TK chi tiết thật (vd `1111`) → thành công |
| 9 | Bút toán bắt buộc cân Nợ/Có | Đã có sẵn (`validateVoucherPayload`) — test lại không hồi quy |
| 10 | Sổ cái lấy từ journal/ledger | Đã đúng (`ct00`) — xác nhận lại không hồi quy |
| 11 | Báo cáo tài chính lấy từ ledger | Đã đúng (`report_templates`) — xác nhận lại không hồi quy |
| 12 | Menu/sidebar không còn "Sắp có" | Đã DONE từ Giai đoạn 0 — xác nhận lại |
| 13 | Quyền theo action vẫn hoạt động | `npm test` bộ `testActionPermission.js` không hồi quy |
| 14 | Full test pass | `npm test` toàn bộ (42 bộ hiện tại + bộ mới) |
| 15 | DB sạch sau test | Kiểm tra không còn dữ liệu test sót lại |

---

## 9. Rủi ro và rollback

| Rủi ro | Mức độ | Giảm thiểu |
| --- | --- | --- |
| Backfill `account_type`/`normal_balance` sai cho 444 mã kế thừa transitive | Trung bình | Log toàn bộ kết quả suy luận ra file trước khi UPDATE thật, người phụ trách rà soát mẫu trước khi chạy |
| 8 chỗ code LIKE-prefix bị thay sai, phá hạch toán | Thấp (đổi tuần tự từng file + test riêng) | Sửa từng file 1, chạy `npm test` sau mỗi file, không sửa hàng loạt cùng lúc |
| 7 tài khoản `161/417/441/461/466/611/631` có dữ liệu lịch sử tham chiếu | Chưa xác nhận | Kiểm tra `SELECT COUNT(*) FROM ct00 WHERE tk IN (...)` TRƯỚC khi đánh dấu inactive |
| Backup trước khi ALTER | Bắt buộc | `SELECT * INTO dmtk_backup_030 FROM dmtk` trước migration 030 |

**Rollback:** migration 030 down script drop 3 cột mới (không mất dữ liệu gốc `dmtk`, chỉ mất
metadata mới thêm). Script seed 16 tài khoản có rollback riêng (DELETE theo đúng 16 mã, chặn nếu
đã phát sinh `ct00`).

---

## 10. Thời gian dự kiến

| Phase | Nội dung | Ước lượng |
| --- | --- | --- |
| Phase 0 | Backup `dmtk` + `ct00` snapshot trên `MinERP_DEV` | 15 phút |
| Phase 1 | Migration 030 (3 cột) + script backfill `is_posting_account`/`account_type`/`normal_balance` | 0.5-1 ngày |
| Phase 2 | Script seed 16 tài khoản TT99 còn thiếu | 0.5 ngày |
| Phase 3 | Dọn 8 chỗ code LIKE-prefix trùng lặp sang dùng `dmtk.is_posting_account` | 1 ngày (sửa + test từng file) |
| Phase 4 | Test nghiệm thu đầy đủ 15 tiêu chí | 0.5 ngày |
| Phase 5 (riêng, không thuộc ticket này) | Module/menu redesign theo `ifs-module-redesign.md` | Theo đúng roadmap Giai đoạn 2-6 đã chốt, không đổi lịch trình hiện tại |

**Tổng Phase 0-4: ~3-4 ngày làm việc.**

---

## 11. Câu hỏi cần người phụ trách quyết định

1. **Xác nhận Phương án A** (giữ `dmtk`, bổ sung cột + seed 16 tài khoản) thay vì B/C như định
   hướng ban đầu — có đồng ý với kết luận dựa trên bằng chứng ở mục 2 và mục 6 không?
2. **16 tài khoản mới**: có cần cả nhóm "Tài sản sinh học" (215-family, 6 mã) dù công ty dệt may
   không có nghiệp vụ nuôi trồng, hay chỉ seed 10 mã còn lại thực sự có thể dùng?
3. **31 tên tài khoản lệch chính tả/diễn đạt**: có muốn đồng bộ theo đúng văn bản TT99 luôn trong
   đợt này, hay để nguyên tên hiện tại (không bắt buộc, không ảnh hưởng hạch toán)?
4. **7 tài khoản `161/417/441/461/466/611/631`**: đánh dấu inactive ngay, hay giữ nguyên (chưa xác
   nhận có dữ liệu lịch sử tham chiếu hay không — cần kiểm tra trước)?
5. **`ifs-module-redesign.md`**: có cần chốt lại thứ tự Phase ngay trong ticket này, hay giữ
   nguyên roadmap Giai đoạn 1-6 đã chốt trước đó (khuyến nghị: giữ nguyên, chỉ dùng tài liệu mới
   để đối chiếu/bổ sung, không thay thế roadmap đã duyệt)?
