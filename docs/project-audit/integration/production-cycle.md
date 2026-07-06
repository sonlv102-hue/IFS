# Kiểm thử Tích hợp — Chu trình Sản xuất

**Ngày:** 2026-07-05
**Phạm vi:** Định mức → Lệnh sản xuất → Xuất NVL → Chi phí SX → SP dở dang → Nhập TP → Tính giá thành → Giá vốn → Sổ cái → Báo cáo

---

## Tổng quan

Chu trình sản xuất **gần như hoàn toàn chưa triển khai**. Trong 10 bước, 8 bước là **TODO** (không có backend, DB, API). Chỉ có bước 5 (WIP/154 — closing), bước 8 (COGS/632 — closing), bước 9 (Sổ cái) và bước 10 (Báo cáo) có logic backend, nhưng chỉ ở mức kết chuyển cuối kỳ và báo cáo tài chính — không phải module sản xuất chuyên dụng.

Frontend có **39 menu items** cho tồn kho (17) và giá thành/COGS (22), nhưng tất cả đều rơi vào placeholder "Chức năng chưa triển khai".

```mermaid
flowchart LR
    A["1. Định mức"] --> B["2. Lệnh SX"]
    B --> C["3. Xuất NVL"]
    C --> D["4. CP SX"]
    D --> E["5. SP dở dang"]
    E --> F["6. Nhập TP"]
    F --> G["7. Tính giá thành"]
    G --> H["8. Giá vốn"]
    H --> I["9. Sổ cái"]
    I --> J["10. Báo cáo"]

    style A fill:#ff6b6b,color:#fff
    style B fill:#ff6b6b,color:#fff
    style C fill:#ff6b6b,color:#fff
    style D fill:#ff6b6b,color:#fff
    style E fill:#ffa94d,color:#fff
    style F fill:#ff6b6b,color:#fff
    style G fill:#ff6b6b,color:#fff
    style H fill:#ffa94d,color:#fff
    style I fill:#51cf66,color:#fff
    style J fill:#ffa94d,color:#fff
```

> [!CAUTION]
> Module sản xuất nằm trong **Giai đoạn 4** của kế hoạch triển khai, với BLOCKER: "cần chốt Blueprint ERP dệt-may + khảo sát master data NPL trước khi thiết kế bảng". CLAUDE.md dòng 45 xác nhận đây là công việc tương lai.

---

## Chi tiết từng bước

### 1. Định mức (BOM — Bill of Materials)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | Không có mục BOM/định mức |
| Controller / Service | Không tồn tại |
| Migration / Bảng DB | Không có bảng `bom_*`, `dinh_muc_*` |
| Tìm kiếm | "bom", "dinh-muc", "dinh_muc" = 0 kết quả toàn bộ codebase |

---

### 2. Lệnh sản xuất (Production Order)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | Không có. `cost-by-wo` ("Tập hợp CP theo lệnh SX") là report placeholder |
| Controller / Service | Không tồn tại |
| Migration / Bảng DB | Không có |
| Tìm kiếm | "production", "san-xuat", "lenh-sx", "work-order" = 0 kết quả trong `app.js` và `server.js` |

---

### 3. Xuất nguyên vật liệu (Material Issue — TK 152→621)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | `inv-issue-post` ("Chứng từ xuất kho cần hạch toán") — placeholder |
| Controller / Service | Không tồn tại |
| Migration / Bảng DB | Không có inventory transaction tables |
| TK 152/621 | Không tham chiếu trong `src/` (trừ closingEntryService) |
| Bút toán kỳ vọng | Nợ 621 / Có 152 (chưa impl) |

---

### 4. Chi phí sản xuất (TK 622, 627)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | 3 placeholder: `cost-material` (CP NVL), `cost-labor` (CP nhân công), `cost-overhead` (CP SX chung) |
| Controller / Service | Không tồn tại |
| TK 622/627 tham chiếu | Chỉ trong `closingEntryService.js` L15: `PRODUCTION_PREFIXES = ['621', '622', '627']` — cho kết chuyển, không cho recording |
| Posting rules | ✅ Payroll posting PR_SALARY/INS_EMPLOYER cho phép dr_prefix `622,627` — nhân công vào CP SX |

**Ghi chú:** Chi phí nhân công sản xuất (622/627) được ghi nhận tự động qua module lương. Nhưng CP NVL (621) và CP SX chung (627 ngoài lương) chưa có engine.

---

### 5. Sản phẩm dở dang / WIP (TK 154)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ⚠️ **PARTIAL** (chỉ closing) |
| Closing engine | ✅ [closingEntryService.js](file:///f:/MiniERP/src/services/closingEntryService.js) L15-24, L115-122 |
| Report engine | ✅ [financialReportService.js](file:///f:/MiniERP/src/services/financialReportService.js) L141-150: `applyVirtualClosing()` |
| API | `GET /api/v1/closing/:periodId/preview`, `POST .../execute`, `POST .../reverse` |

**Bút toán kết chuyển (event KC1):**

| Nợ | Có | Ghi chú |
| --- | --- | --- |
| 154 | 621 | Kết chuyển CP NVL trực tiếp |
| 154 | 622 | Kết chuyển CP nhân công trực tiếp |
| 154 | 627 | Kết chuyển CP SX chung |

**Logic kết chuyển ảo (cho báo cáo giữa kỳ):**

```javascript
if (/^(621|622|627)/.test(tk)) toInventory += net;
// → acctMap.set('154', existing + toInventory)
```

**Vấn đề:**

- ⚠️ Chỉ có kết chuyển — không có WIP ledger, WIP valuation, production order linkage
- ⚠️ Closing engine giả định 621/622/627 đã có dữ liệu trong ct00 — nhưng module nguồn (xuất NVL, CP SX) chưa tồn tại

---

### 6. Nhập thành phẩm (FG Receipt — TK 155)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | Không có menu riêng cho nhập thành phẩm |
| Controller / Service | Không tồn tại |
| TK 155 | Không tham chiếu trong bất kỳ file nào |
| Bút toán kỳ vọng | Nợ 155 / Có 154 (chưa impl) |

---

### 7. Tính giá thành (Cost Calculation)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | 3 placeholder: `cost-costing` (Tính giá thành SP), `cost-order-cost` (Giá thành theo đơn hàng), `cost-variance` (Phân tích chênh lệch) |
| Controller / Service | Không tồn tại |
| Tìm kiếm | "gia-thanh", "cost-calc" = 0 kết quả |

---

### 8. Giá vốn / COGS (TK 632)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ⚠️ **PARTIAL** (chỉ closing) |
| Menu | 6 placeholder: `cogs-sale`, `cogs-by-order`, `cogs-by-product`, `cogs-adjust`, `cogs-transfer`, `cogs-report` |
| Closing engine | ✅ `EXPENSE_PREFIXES = ['632', '635', '641', '642', '811', '821']` — kết chuyển → 4212 |
| COGS recording | ❌ Không có — Nợ 632/Có 155 phải nhập thủ công qua PK1 |

**Bút toán kết chuyển cuối kỳ:**

| Nợ | Có | Ghi chú |
|---|---|---|
| 4212 | 632 | Kết chuyển GVHB → LNST chưa phân phối |

---

### 9. Sổ cái (General Ledger)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ✅ **EXISTS** |
| API | Trial Balance, Account Ledger, General Journal |
| Ghi chú | Hoạt động cho **bất kỳ TK nào** (152/154/155/621/622/627/632) — NẾU có dữ liệu trong ct00 |

---

### 10. Báo cáo

| Tiêu chí | Kết quả |
|---|---|
| **Trạng thái** | ⚠️ **PARTIAL** |

**Đã triển khai (cho TK sản xuất nếu có dữ liệu):**

| Báo cáo | Ghi chú |
| --- | --- |
| B01 Balance Sheet | ✅ TK 152→Hàng tồn kho, TK 154→SXKD dở dang |
| B02 Income Statement | ✅ TK 632→Giá vốn |
| Virtual closing | ✅ 621/622/627→154 trong BCTC giữa kỳ |
| Trial Balance | ✅ Hiển thị nếu có ps |

**Thiếu (tất cả TODO):**

| Menu ID | Tên |
| --- | --- |
| `cost-material` | Chi phí NVL trực tiếp |
| `cost-labor` | Chi phí nhân công trực tiếp |
| `cost-overhead` | Chi phí sản xuất chung |
| `cost-wip` | Sản phẩm dở dang |
| `cost-by-wo` | Tập hợp CP theo lệnh SX |
| `cost-costing` | Tính giá thành sản phẩm |
| `cost-order-cost` | Giá thành theo đơn hàng |
| `cost-variance` | Phân tích chênh lệch giá thành |
| `cogs-sale` → `cogs-report` | 6 mục COGS |
| `inv-summary` | Bảng tổng hợp nhập-xuất-tồn |
| `inv-detail-ledger` | Sổ chi tiết vật tư hàng hóa |
| `inv-cost-method` | Phương pháp tính giá xuất kho |

---

## Bảng tổng hợp

| # | Bước | Trạng thái | Backend | Frontend | Bút toán |
| --- | --- | --- | --- | --- | --- |
| 1 | Định mức (BOM) | ❌ TODO | — | — | — |
| 2 | Lệnh sản xuất | ❌ TODO | — | — | — |
| 3 | Xuất NVL (152→621) | ❌ TODO | — | Placeholder | Nợ 621/Có 152 (chưa impl) |
| 4 | CP SX (622, 627) | ❌ TODO | — | 3 placeholder | Lương→622/627 qua payroll ✅ |
| 5 | SP dở dang (154) | ⚠️ PARTIAL | Closing engine | — | KC: Nợ 154/Có 621,622,627 ✅ |
| 6 | Nhập TP (155) | ❌ TODO | — | — | Nợ 155/Có 154 (chưa impl) |
| 7 | Tính giá thành | ❌ TODO | — | 3 placeholder | — |
| 8 | Giá vốn (632) | ⚠️ PARTIAL | Closing engine | 6 placeholder | KC: Nợ 4212/Có 632 ✅ |
| 9 | Sổ cái | ✅ EXISTS | ct00 + reports | 5 view | Generic |
| 10 | Báo cáo | ⚠️ PARTIAL | BCTC + virtual closing | B01/B02 | 12+ report TODO |

---

## Vấn đề nghiêm trọng

| Mã | Mức | Mô tả |
| --- | --- | --- |
| PRD-01 | 🔴 P0 | **8/10 bước hoàn toàn TODO** — không thể chạy chu trình sản xuất |
| PRD-02 | 🔴 P0 | **Không có bảng DB sản xuất** — 0 migration cho BOM, lệnh SX, xuất NVL, nhập TP, giá thành |
| PRD-03 | 🔴 P0 | **Không có inventory management** — không có thẻ kho, phiếu xuất/nhập, tồn kho |
| PRD-04 | ⚠️ P1 | **Closing engine phụ thuộc dữ liệu chưa có** — 621/622/627→154 hoạt động đúng nhưng cần module nguồn |
| PRD-05 | ⚠️ P1 | **39 menu items = placeholder** — inventory (17) + cost/COGS (22) |
| PRD-06 | ⚠️ P2 | **Blueprint BLOCKER** — thiết kế bị block chờ "Blueprint ERP dệt-may" + khảo sát NPL |

---

## Workaround hiện tại

Kế toán thủ công qua PK1:

1. **Xuất NVL:** PK1 → Nợ 621 / Có 152
2. **CP nhân công:** Tự động qua module lương (Nợ 622/627 / Có 334) ✅
3. **CP SX chung:** PK1 → Nợ 627 / Có 111/112/331/...
4. **Kết chuyển vào 154:** Tự động qua closing engine (KC1) ✅
5. **Nhập TP:** PK1 → Nợ 155 / Có 154
6. **Giá vốn khi bán:** PK1 → Nợ 632 / Có 155
7. **Kết chuyển cuối kỳ:** Tự động (632→4212, 511→4212) ✅

> [!WARNING]
> Workaround không có: kiểm soát BOM, theo dõi lệnh SX, tính giá thành tự động, phương pháp tính giá xuất kho (FIFO/bình quân), kiểm kê tồn kho.

---

## Quan sát kiến trúc

1. **Closing engine đã sẵn sàng** cho sản xuất — logic 621/622/627→154 và 632→4212 hoạt động đúng.
2. **Virtual closing cho BCTC** — `financialReportService.js` tự động cộng gộp 621/622/627 vào 154 khi lập B01 giữa kỳ (chưa khóa sổ).
3. **Payroll đã hỗ trợ TK sản xuất** — posting rules cho phép dr_prefix `622,627,154` → chi phí nhân công sản xuất tự động ghi đúng TK.
4. **Tài liệu kiến trúc** (`lo_trinh_erp_detmay.md`) ghi rõ: "không tái sử dụng bảng trống ph71/ph81/ph84/lsx*" — sẽ thiết kế schema mới.
