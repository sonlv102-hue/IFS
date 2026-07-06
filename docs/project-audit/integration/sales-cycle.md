# Kiểm thử Tích hợp — Chu trình Bán hàng

**Ngày:** 2026-07-05
**Phạm vi:** Đơn bán hàng → Xuất kho → Hóa đơn bán → Giá vốn → Công nợ phải thu → Báo Có → Ghi sổ → Sổ cái → Báo cáo

---

## Tổng quan

Chu trình bán hàng **gần như hoàn toàn chưa triển khai**. MiniERP là hệ thống kế toán tài chính, không phải ERP vận hành. Các bước 1–5 (Đơn bán → Xuất kho → Hóa đơn → Giá vốn → AR) đều **TODO**. Chỉ có bước 6 (Báo Có BC1) và bước 7–9 (ghi sổ, sổ cái) hoạt động đầy đủ.

Legacy DB có 754 bảng bao gồm bảng bán hàng/tồn kho nhưng tất cả đều **0 dòng dữ liệu**. Hệ thống mới chủ động bỏ qua các module này.

```mermaid
flowchart LR
    A["1. Đơn bán hàng"] --> B["2. Xuất kho"]
    B --> C["3. Hóa đơn bán"]
    C --> D["4. Giá vốn (632)"]
    C --> E["5. Công nợ PT (131)"]
    E --> F["6. Báo Có (BC1)"]
    F --> G["7. Ghi sổ"]
    G --> H["8. Sổ cái (ct00)"]
    H --> I["9. Báo cáo"]

    style A fill:#ff6b6b,color:#fff
    style B fill:#ff6b6b,color:#fff
    style C fill:#ff6b6b,color:#fff
    style D fill:#ffa94d,color:#fff
    style E fill:#ffa94d,color:#fff
    style F fill:#51cf66,color:#fff
    style G fill:#51cf66,color:#fff
    style H fill:#51cf66,color:#fff
    style I fill:#ffa94d,color:#fff
```

> [!IMPORTANT]
> Bước 1–3 (Đơn bán → Xuất kho → Hóa đơn) hoàn toàn TODO. CLAUDE.md ghi rõ "Blueprint ERP dệt-may: master data, chuỗi cung ứng NPL, sản xuất, giá thành" là công việc tương lai.

---

## Chi tiết từng bước

### 1. Đơn bán hàng (Sales Order)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | Không có mục Sales Order. Không có `so-*` ID nào |
| Controller / Service | Không tồn tại |
| Migration / Bảng DB | Không có. Legacy DB có bảng nhưng 0 dòng |
| API | Không có |

---

### 2. Xuất kho (Goods Issue)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | `inv-issue-post` ("Chứng từ xuất kho cần hạch toán") — placeholder, hiện "Chức năng chưa triển khai" |
| Controller / Service | Không tồn tại |
| Migration / Bảng DB | Không có inventory transaction tables |
| FEATURE_REGISTRY | Không đăng ký → `'todo'` |
| Bút toán kỳ vọng | Nợ 632 / Có 155–156 (chưa impl) |

---

### 3. Hóa đơn bán (Sales Invoice)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | `ar-invoice` ("Hóa đơn bán hàng cần hạch toán") — placeholder |
| Controller / Service | Không tồn tại |
| Migration / Bảng DB | Legacy `cthhd` tồn tại nhưng không sử dụng |
| API | Không có |
| Bút toán kỳ vọng | Nợ 131 / Có 511,3331 (chưa impl) |
| Feature Matrix | Dòng 43 — status TODO |

---

### 4. Giá vốn (COGS — TK 632)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ⚠️ **PARTIAL** (chỉ closing, ~15%) |
| Menu | 6 mục COGS (`cogs-sale`, `cogs-by-order`, `cogs-by-product`, `cogs-adjust`, `cogs-transfer`, `cogs-report`) — tất cả TODO |
| Closing engine | ✅ `closingEntryService.js` dòng 21: `EXPENSE_PREFIXES = ['632', '635', '641', '642', '811', '821']` — kết chuyển 632 → 4212 |
| Tính giá vốn | ❌ Không có COGS calculation engine (FIFO/bình quân/đích danh) |
| Posting rules | ❌ Không có event code cho COGS |

**Bút toán thực tế:**

| Loại | Nợ | Có | Engine |
| --- | --- | --- | --- |
| Kết chuyển cuối kỳ | 4212 | 632 | closingEntryService (KC1) |
| Ghi nhận GVHB | — | — | ❌ Không tồn tại |

---

### 5. Công nợ phải thu (AR — TK 131)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ⚠️ **PARTIAL** (~10%) |
| Menu | 17 mục AR đầy đủ — **16/17 là TODO**, chỉ `ar-customers` (→ partners) DONE |
| Controller / Service | ❌ Không có `arController.js`, `arService.js` |
| Sổ phụ AR | ❌ Không có. TK 131 **không** hardcode trong bất kỳ file src nào |
| Dashboard | ✅ Đọc số dư TK 131 từ ct00 |
| Account Ledger | ✅ Generic: `GET /api/v1/reports/account-ledger?account=131` — không tách đối tác |
| Tuổi nợ | ❌ Không có |
| Đối chiếu | ❌ Không có |

**Vấn đề:**

- 🔴 Không có sổ phụ AR (subledger)
- 🔴 Không có AR aging, matching, reconciliation
- 🔴 16/17 chức năng AR = placeholder

---

### 6. Báo Có (BC1)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ✅ **DONE** |
| Menu | `bank-credit` → tab `bank`, voucherType `BC1` |
| FEATURE_REGISTRY | `'bank': 'done'` |
| File | [voucherService.js](file:///f:/MiniERP/src/services/voucherService.js), [voucherController.js](file:///f:/MiniERP/src/controllers/voucherController.js) |
| DB | Header: `ph51`, Detail: `ct51`, GL: `ct00` |
| API | Full CRUD + post/unpost + print |
| In mẫu | `GET /api/v1/print/BC1/:id` — template TT99 |

**Bút toán (BC1 = Receipt):**

| Nợ | Có | Ghi chú |
|---|---|---|
| TK header (112x — ngân hàng) | TK detail (131/511/...) | User chọn TK đối ứng |

**Ví dụ thu tiền khách hàng:**

- Nợ 112x (ngân hàng) — Có 131 (công nợ KH)

---

### 7. Ghi sổ (Posting)

| Tiêu chí | Kết quả |
|---|---|
| **Trạng thái** | ✅ **DONE** |

Hai engine: VoucherService (BC1) và PostingEngine (modules). Chi tiết giống chu trình mua hàng.

---

### 8. Sổ cái (ct00)

| Tiêu chí | Kết quả |
|---|---|
| **Trạng thái** | ✅ **DONE** |

ct00 là sổ cái tập trung. TK 131/511/632 hiển thị nếu có dữ liệu.

---

### 9. Báo cáo

| Tiêu chí | Kết quả |
|---|---|
| **Trạng thái** | ⚠️ **PARTIAL** |

**Đã triển khai:**

| Báo cáo | Ghi chú |
| --- | --- |
| Trial Balance | ✅ Hiển thị TK 131/511/632 |
| Account Ledger | ✅ Generic cho TK 131 |
| B01 Balance Sheet | ✅ TK 131 → Phải thu |
| B02 Income Statement | ✅ TK 511/632 → Doanh thu/GVHB |
| B03 Cash Flow | ✅ Rule inflow 131/511 → mã 01 |

**Thiếu:**

| Menu ID | Tên |
| --- | --- |
| `ar-detail-ledger` | Sổ chi tiết công nợ KH |
| `ar-summary` | Báo cáo tổng hợp công nợ PT |
| `ar-aging` | Tuổi nợ phải thu |
| `rpt-revenue-product` | Doanh thu theo SP/KH |
| `rpt-profit-order` | Lợi nhuận theo đơn hàng |
| `cogs-report` | Doanh thu – Giá vốn – Lợi nhuận |
| `rpt-ar-aging` | Công nợ đến hạn |

---

## Bảng tổng hợp

| # | Bước | Trạng thái | Backend | Frontend | Bút toán |
| --- | --- | --- | --- | --- | --- |
| 1 | Đơn bán hàng | ❌ TODO | — | — | — |
| 2 | Xuất kho | ❌ TODO | — | Placeholder | Nợ 632/Có 155 (chưa impl) |
| 3 | Hóa đơn bán | ❌ TODO | — | Placeholder | Nợ 131/Có 511,3331 (chưa impl) |
| 4 | Giá vốn (632) | ⚠️ PARTIAL | Closing only | 6 placeholder | KC: Nợ 4212/Có 632 |
| 5 | Công nợ PT (131) | ⚠️ PARTIAL | Dashboard query | 17 placeholder (16 TODO) | Derived từ ct00 |
| 6 | Báo Có (BC1) | ✅ DONE | Full CRUD+post | Full UI | Nợ 112/Có TK_detail |
| 7 | Ghi sổ | ✅ DONE | Dual engine | — | Double-entry → ct00 |
| 8 | Sổ cái | ✅ DONE | ct00 + history | 5 view | — |
| 9 | Báo cáo | ⚠️ PARTIAL | Generic reports | BCTC done, AR TODO | — |

---

## Vấn đề nghiêm trọng

| Mã | Mức | Mô tả |
| --- | --- | --- |
| SAL-01 | 🔴 P0 | **Bước 1–3 hoàn toàn chưa triển khai** — không thể chạy chu trình bán hàng end-to-end |
| SAL-02 | 🔴 P1 | **AR module 16/17 chức năng = placeholder** — không có sổ phụ, tuổi nợ, đối chiếu |
| SAL-03 | 🔴 P1 | **Không có COGS engine** — giá vốn phải nhập thủ công qua PK1 |
| SAL-04 | 🔴 P1 | **Không có inventory module** — không kiểm soát tồn kho khi xuất |
| SAL-05 | ⚠️ P2 | **Không có posting_rules cho sales events** — chỉ có FA_DEP, PR_SALARY, INS, UNC, BANK_FEE, CLOSE_PNL |
| SAL-06 | ⚠️ P2 | **7+ báo cáo bán hàng/AR thiếu** |

---

## Workaround hiện tại

Kế toán thực hiện thủ công bằng PK1 + BC1:

1. **Ghi doanh thu:** PK1 → Nợ 131 / Có 511 + Nợ 131 / Có 3331 (VAT)
2. **Ghi giá vốn:** PK1 → Nợ 632 / Có 155 (thủ công, không kiểm kho)
3. **Thu tiền:** BC1 → Nợ 112 / Có 131
4. **Xem công nợ:** Sổ chi tiết TK 131 (`cash-ledger`)
5. **Cuối kỳ:** Kết chuyển 511→4212 và 632→4212 tự động

> [!WARNING]
> Workaround không có: kiểm soát tồn kho, tính giá vốn tự động, matching đơn hàng↔hóa đơn↔thu tiền, kiểm tra công nợ quá hạn.

---

## Quan sát kiến trúc

1. **MiniERP là accounting-first** — không phải operational ERP. Per `CLAUDE.md`: các module vận hành (sales, inventory, production) nằm trong kế hoạch tương lai.
2. **Closing engine đã sẵn sàng** cho TK 511/632: `REVENUE_PREFIXES = ['511', '512', '515', '521', '711']`, `EXPENSE_PREFIXES = ['632', '635', '641', '642', '811', '821']`. Kết chuyển cuối kỳ hoạt động đúng.
3. **Feature matrix xác nhận**: 241 mục menu, 55 DONE, 186 TODO. Toàn bộ nhóm AR (16/17), inventory (16/16), COGS (6/6) = TODO.
