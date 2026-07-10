# IFS Module Redesign — theo TT99.xlsx (sheet Demo/Module) đối chiếu roadmap hiện tại

**Ngày:** 2026-07-09
**Nguồn:** `TT99.xlsx` sheet `Demo` (203 dòng) + `Module` (224 dòng) — cả 2 là cây menu dạng text
thụt lề (không phải bảng dữ liệu), đọc trực tiếp bằng `exceljs`.

## 1. Nhận định quan trọng về 2 sheet nguồn

`Demo` và `Module` mô tả **tầm nhìn ERP đầy đủ quy mô sản xuất** (SAP/Odoo-style): Master Data
(Cost Center, Profit Center, BOM, Routing, Work Center, Machine), Production (Production Order,
WIP, Machine Time, Labor Time), Product Costing (Cost Rollup, Standard/Actual Cost, Settlement,
Variance Analysis), Cost Accounting (Internal Order, Activity Allocation, Statistical Key Figure).

**Đây là tài liệu tầm nhìn dài hạn, không phải đặc tả để triển khai ngay** — đối chiếu với
`CLAUDE.md` (dự án đã xác định rõ: "Không suy đoán nghiệp vụ chỉ từ tên bảng", "Không tạo module
trước khi xác định được quan hệ dữ liệu") và quyết định trước đó của dự án
(`BLUEPRINT-MUA`/`BLUEPRINT-BAN` đang **BLOCKED chờ khảo sát nghiệp vụ dệt-may thật**): phần lớn
nội dung sản xuất/costing nâng cao trong 2 sheet này **không có nghiệp vụ thật được xác nhận**
cho công ty dệt may hiện tại — không nên tạo menu cho các mục này ngay, đúng nguyên tắc "Không
chỉ tạo menu mới mà không có nghiệp vụ thật".

Tài liệu này dùng 2 sheet làm **khung tham chiếu để KHÔNG bỏ sót ý tưởng**, nhưng xếp trạng thái
theo đúng bằng chứng hiện có (đã DONE / đang làm / chờ Blueprint), không đổi thứ tự roadmap
Giai đoạn 1-6 đã chốt trước đó.

## 2. Cấu trúc 20 module — trạng thái hiện tại

| # | Module (theo yêu cầu) | Trạng thái | Bằng chứng | Quyền cần có |
| --- | --- | --- | --- | --- |
| 1 | Dashboard tài chính | 🟡 Partial | `loadDashboard()` có sẵn, hiển thị số liệu cơ bản — chưa có Cash Flow/Cost Analysis/Profitability như sheet Demo mô tả | `dashboard.view` |
| 2 | Hệ thống tài khoản TT99 | 🟢 Core, đang hoàn thiện | `dmtk` 91.3% khớp TT99 — xem `ifs-tt99-rebuild-plan.md` | `accounts.view`/`accounts.update` |
| 3 | Kỳ kế toán / khóa kỳ | ✅ DONE | `accounting_periods`, khóa kỳ enforce đủ PK1/PT1/PC1/BC1/BN1/UNC (`IFS-G1-P0-LOCK-PERIOD-ENFORCEMENT-T01`) | `jv.approve` (khóa/mở kỳ) |
| 4 | Phiếu kế toán | ✅ DONE | Vòng đời 5 trạng thái, audit log, phân quyền đủ | `jv.*` (6 quyền) |
| 5 | Tiền mặt | ✅ DONE | PT1/PC1, kiểm kê quỹ **chưa có** (menu `cash-count` còn todo) | `cash.*` (6 quyền) |
| 6 | Ngân hàng | ✅ DONE | BC1/BN1/UNC/sao kê/đối chiếu | `bank.*` (8 quyền + `bank.edit`/`bank.manage`) |
| 7 | Công nợ phải thu (AR) | ✅ DONE | Hóa đơn bán hàng + sổ chi tiết công nợ (`SALES-INV-T01`) + đối chiếu công nợ (`ar-ap-ledger`, đã có từ trước) + Tuổi nợ + Dự phòng phải thu khó đòi TT48/2019 (2026-07-10) | `sales_invoice.*`, `reports.view`, `ar_provision.manage` |
| 8 | Công nợ phải trả (AP) | ✅ DONE (tuổi nợ) | Hóa đơn mua hàng + phân bổ chi phí (`PUR-INV-MIN-T01`/`PUR-ALLOC-T01`) + đối chiếu công nợ + Tuổi nợ NCC (2026-07-10, không có dự phòng — TT48 chỉ áp dụng phải thu) | `purchase_invoice.*`, `reports.view` |
| 9 | Mua hàng | 🔴 BLOCKED chờ Blueprint | PO/GRN đầy đủ chưa khảo sát nghiệp vụ — chỉ có hóa đơn mua tối thiểu | — |
| 10 | Bán hàng | 🔴 BLOCKED chờ Blueprint (một phần) | SO/Delivery/giá vốn FIFO/AVCO chưa khảo sát — chỉ có hóa đơn bán tối thiểu + báo giá | — |
| 11 | Kho / giá vốn | 🔴 BLOCKED chờ Blueprint | Tồn kho cơ bản (chỉ số lượng, không FIFO/AVCO) — đủ cho mua/bán tối thiểu, chưa đủ cho quản lý kho thật | — |
| 12 | Thuế | ⚪ Later (Giai đoạn 6, đã chốt) | Chưa bắt đầu — TT99.xlsx bổ sung 2 TK thuế tối thiểu toàn cầu (82111/82112) cần đưa vào khi làm | `tax.*` (chưa tạo) |
| 13 | Tài sản cố định / CCDC | ✅ DONE | Cả 2 phân hệ + Posting Engine | `assets.*` |
| 14 | Lương / nhân sự liên quan kế toán | ✅ DONE | Chấm công, tính lương, BHXH, thanh toán lương | `payroll.*`/`insurance.*` |
| 15 | Dự án / hợp đồng | ⚪ Not started | Không có bảng/module nào — sheet Demo/Module có nhắc "Project"/"Cost Center theo Project" nhưng chưa xác nhận nghiệp vụ thật | — |
| 16 | Báo cáo tài chính | ✅ DONE | B01/B02/B03 + giữa niên độ, thuyết minh B09-DN | `reports.view` |
| 17 | Báo cáo quản trị | ⚪ Later | Sheet Demo có "Cost Analysis"/"Profitability Analysis" — chưa có nghiệp vụ thật, cần Cost Center/Profit Center trước (Blueprint) | — |
| 18 | Phân quyền | ✅ DONE | RBAC đầy đủ, phân quyền theo hành động (`IFS-G1-ACTION-PERMISSION-T01`) | `admin.manage` |
| 19 | Audit log | ✅ DONE | `IFS-G1-AUDIT-LOG-T01` — tập trung, đủ action lõi | `admin.view` |
| 20 | Export / Print | 🟡 Partial | Chỉ 2/72 mục có Excel export; in ấn có ở 5 chứng từ cũ + UNC + phiếu lương — ticket kế tiếp theo roadmap: `IFS-G1-EXPORT-PRINT-FOUNDATION-T01` | — |

## 3. Menu nào giữ / bỏ / làm mới / gộp lại

### Giữ nguyên (đã đúng, không đổi)

Toàn bộ menu đã `done` trong `FEATURE_REGISTRY` (72 mục) — Tiền mặt, Ngân hàng, TSCĐ/CCDC, Lương/
BHXH, Phiếu kế toán, Báo cáo tài chính cốt lõi, Quản trị người dùng, Audit log.

### Làm mới (theo đúng thứ tự roadmap đã chốt, không đổi lịch)

- `IFS-G1-EXPORT-PRINT-FOUNDATION-T01` (tiếp theo ngay sau audit log) — hạ tầng export/in dùng
  chung, giải quyết khoảng trống lớn nhất hiện tại (70/72 mục chưa có Excel export).
- Giai đoạn 3 (Công nợ AR/AP): bổ sung tuổi nợ, dự phòng phải thu khó đòi, đối chiếu công nợ —
  đúng như sheet `Module` liệt kê ("Tuổi nợ", "Dự phòng phải thu khó đòi", "Đối chiếu công nợ").
- Giai đoạn 4 (Mua/Bán/Kho/giá vốn): chờ Blueprint khảo sát nghiệp vụ dệt-may thật trước khi thiết
  kế PO/SO/GRN/Delivery/FIFO-AVCO đầy đủ.

### Menu nên GỘP LẠI (tránh trùng lặp với module đã có)

- Sheet `Module` liệt kê "Cost Center"/"Profit Center"/"Department"/"Workshop"/"Project" ở CẢ
  "Master Data" lẫn "Cost Accounting" — nếu triển khai sau này, nên định nghĩa 1 lần trong Master
  Data, các module khác chỉ tham chiếu, không định nghĩa lại (tránh lặp lại lỗi kiến trúc menu đã
  gặp ở TSCĐ/CCDC trước NAV-T04/T05/T06).
- "Chi phí trả trước"/"Chi phí trích trước" xuất hiện riêng trong sheet `Module` (mục "Assets &
  Allocation") nhưng về bản chất kế toán đã nằm trong phạm vi TK 242/335 hiện có trong CCDC/TSCĐ —
  nên gộp vào phân hệ TSCĐ/CCDC hiện có, không tách module riêng.

### Menu nên BỎ (không có nghiệp vụ thật, không tạo)

- Toàn bộ "Production"/"Product Costing" (BOM, Routing, Work Center, Production Order, WIP,
  Machine Time, Standard/Actual Costing, Settlement, Variance Analysis) — **không tạo menu placeholder
  cho các mục này** cho tới khi có Blueprint sản xuất dệt-may được khảo sát và duyệt, đúng nguyên
  tắc dự án đã có từ trước.
- "Nhà máy (Plant)"/"Phân xưởng"/"Machine" trong Master Data — phụ thuộc Blueprint sản xuất, chưa
  tạo.

### Menu lấy từ sheet Demo/Module cần bổ sung vào backlog (chưa làm ngay, nhưng ghi nhận)

- "Kiểm kê quỹ" (Tiền mặt) — hiện `cash-count` còn `todo`.
- "Đối chiếu quỹ" — hiện `cash-reconcile` còn `todo` (đây chính là mục người phụ trách nêu ở audit
  Giai đoạn 0 ban đầu).
- "Chuyển tiền giữa các quỹ" — chưa có.
- "Đề nghị thanh toán" — chưa có (khác Tạm ứng/Hoàn ứng đã quyết định phạm vi cơ bản trước đó).

## 4. Quyền cần có cho từng module

Đã liệt kê ở cột cuối bảng mục 2. Nguyên tắc chung (đã áp dụng nhất quán từ
`IFS-G1-ACTION-PERMISSION-T01`): mỗi module cần tối thiểu `view`/`create` — module có vòng đời
duyệt cần thêm `approve`/`cancel` tách biệt khỏi người tạo (segregation of duties), module chỉ có
`update`/`delete` khi có thao tác sửa/xóa thật.

## 5. Trạng thái tổng hợp: Core / Phase 1 / Phase 2 / Later

- **Core (đã DONE):** Kỳ kế toán, Phiếu kế toán, Tiền mặt, Ngân hàng, TSCĐ/CCDC, Lương/BHXH, Báo
  cáo tài chính, Phân quyền, Audit log, Hệ thống tài khoản (TT99, migration 030), Export/Print
  (hạ tầng dùng chung), Công nợ phải thu (AR, tuổi nợ + dự phòng) — 12/20 module.
- **Phase 1 còn lại (đúng roadmap):** Công nợ phải trả (AP) — đã có tuổi nợ, còn thiếu phần đối
  chiếu chi tiết hơn nếu cần (không có dự phòng — TT48 chỉ áp dụng phải thu).
- **Phase 2 (chờ Blueprint, đã BLOCKED có chủ đích):** Mua hàng, Bán hàng, Kho/giá vốn.
- **Later (chưa xác nhận nghiệp vụ, không tạo menu ngay):** Thuế, Dự án/Hợp đồng, Báo cáo quản
  trị, Dashboard nâng cao (Cash Flow/Cost Analysis/Profitability), toàn bộ Production/Costing
  nâng cao.

Không đề xuất đổi thứ tự Giai đoạn 1-6 đã chốt trước đó — tài liệu này chỉ bổ sung chi tiết đối
chiếu với tầm nhìn TT99.xlsx, không thay thế roadmap đã duyệt.
