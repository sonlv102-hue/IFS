# Kiểm thử Tích hợp — Chu trình Mua hàng

**Ngày:** 2026-07-05
**Phạm vi:** Đề nghị mua → Đơn mua hàng → Nhập kho → Hóa đơn mua → Công nợ phải trả → Ủy nhiệm chi → Báo Nợ → Ghi sổ → Sổ cái → Báo cáo

---

## Tổng quan

Chu trình mua hàng **chưa hoàn chỉnh**. MiniERP hiện là hệ thống kế toán tài chính (GL, tiền mặt, ngân hàng, lương, TSCĐ, BCTC). Các bước nghiệp vụ mua hàng (bước 1–4) hoàn toàn **TODO**. Các bước thanh toán và ghi sổ (bước 6–9) đã có backend nhưng hoạt động độc lập, không liên kết với chu trình mua.

```mermaid
flowchart LR
    A["1. Đề nghị mua"] --> B["2. Đơn mua hàng"]
    B --> C["3. Nhập kho"]
    C --> D["4. Hóa đơn mua"]
    D --> E["5. Công nợ PT (331)"]
    E --> F["6. Ủy nhiệm chi"]
    E --> G["7. Báo Nợ (BN1)"]
    F --> H["8. Ghi sổ"]
    G --> H
    H --> I["9. Sổ cái (ct00)"]
    I --> J["10. Báo cáo"]

    style A fill:#ff6b6b,color:#fff
    style B fill:#ff6b6b,color:#fff
    style C fill:#ff6b6b,color:#fff
    style D fill:#ff6b6b,color:#fff
    style E fill:#ffa94d,color:#fff
    style F fill:#ffa94d,color:#fff
    style G fill:#51cf66,color:#fff
    style H fill:#51cf66,color:#fff
    style I fill:#51cf66,color:#fff
    style J fill:#ffa94d,color:#fff
```

> [!IMPORTANT]
> Bước 1–4 (Đề nghị mua → Đơn mua → Nhập kho → Hóa đơn) hoàn toàn chưa triển khai. Dự án chờ Blueprint ERP dệt-may trước khi thiết kế bảng dữ liệu.

---

## Chi tiết từng bước

### 1. Đề nghị mua (Purchase Request)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | Không có mục nào cho "Đề nghị mua" trong `MENU_CONFIG` |
| Controller / Service | Không tồn tại |
| Migration / Bảng DB | Không có. Bảng legacy `ph71`/`ct71` = 0 dòng |
| API | Không có |
| FEATURE_REGISTRY | Không đăng ký |

**Vấn đề:**

- 🔴 Toàn bộ module cần thiết kế. Tài liệu ghi "cần khảo sát nghiệp vụ trước (Blueprint dệt-may)"

---

### 2. Đơn mua hàng (Purchase Order)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | Không có. Chỉ xuất hiện gián tiếp trong label: `ap-by-po` ("Công nợ theo đơn mua hàng") — placeholder |
| Controller / Service | Không tồn tại |
| Migration / Bảng DB | Không có `purchase_orders` |
| API | Không có |

**Vấn đề:**

- 🔴 AP module tham chiếu PO (`ap-by-po`) nhưng master data PO chưa tồn tại

---

### 3. Nhập kho (Goods Receipt)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | `inv-receipt-post` ("Chứng từ nhập kho cần hạch toán") — placeholder duy nhất |
| Controller / Service | Không tồn tại (`inventoryController.js` không có) |
| Migration / Bảng DB | Không có `goods_receipts`. Toàn bộ 16 mục menu kho hàng = placeholder |
| API | Không có |
| Bút toán kỳ vọng | Nợ 152/153/156 — Có 331 |

**Vấn đề:**

- 🔴 Không có `posting_rules` cho sự kiện nhập kho
- 🔴 Toàn bộ phân hệ tồn kho (16 menu items) chưa triển khai

---

### 4. Hóa đơn mua (Purchase Invoice)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ❌ **TODO** |
| Menu | `ap-invoice` ("Hóa đơn mua hàng cần hạch toán") — placeholder |
| Controller / Service | Không tồn tại |
| Migration / Bảng DB | Không có `purchase_invoices`. Legacy `cthhd` tồn tại nhưng không sử dụng |
| API | Không có |
| Bút toán kỳ vọng | Nợ 152+133(VAT) — Có 331 |

**Vấn đề:**

- 🔴 UNC tham chiếu `ref_type='invoice'` nhưng chỉ nhập free-text, không liên kết bảng hóa đơn
- 🔴 Thiếu xử lý VAT đầu vào (TK 133)

---

### 5. Công nợ phải trả (AP — TK 331)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ⚠️ **PARTIAL** |
| Menu | 17 mục menu AP đầy đủ (`ap-vendors` → `ap-summary`) — tất cả TODO |
| Dashboard | ✅ Hiển thị số dư TK 331 từ `ct00` (`SUM(ps_co - ps_no) WHERE tk LIKE '331%'`) |
| Quản lý đối tác | ✅ `dmkh` với lọc loại nhà cung cấp (partners.view) |
| UNC ref_type | ✅ `'debt'` = "Công nợ phải trả" |
| UNC posting | ✅ `UNC_PAID` cho phép Nợ 331 / Có 112 |
| Sổ phụ AP | ❌ Không có — dùng chung `cash-ledger` TK 331 |
| Tuổi nợ | ❌ Không có |
| Đối chiếu | ❌ Không có |
| API riêng | ❌ Không có — 17 mục menu không có backend |

**Bút toán thực tế:**

| Nguồn | Nợ | Có | Ghi chú |
| --- | --- | --- | --- |
| PK1 thủ công | 152/153/133/... | 331 | Kế toán tự lập phiếu |
| UNC_PAID | 331 | 112x | Qua PostingEngine |
| BN1 | Theo detail line | 112x | Qua VoucherService |

**Vấn đề:**

- ⚠️ AP balance chỉ là **derived** từ ct00, không có sổ phụ riêng
- ⚠️ Không có matching invoice ↔ payment
- ⚠️ 16/17 chức năng AP = placeholder

---

### 6. Ủy nhiệm chi (UNC)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ✅ **PARTIAL** (hoạt động, thiếu test) |
| Menu | `bank-transfer-order` → tab `bank-unc` |
| FEATURE_REGISTRY | `'bank-unc': 'partial'` — "UI+API+DB hoạt động, thiếu test (BK-T04)" |
| File chính | [uncService.js](file:///f:/MiniERP/src/services/uncService.js) (437 dòng), [uncController.js](file:///f:/MiniERP/src/controllers/uncController.js) (222 dòng) |
| DB | `bank_payment_orders`, `bank_payment_order_refs`, `dm_bank_accounts` |
| API | 14 endpoints: CRUD + submit/approve/send/paid/cancel + post/unpost + copy + print |

**Luồng trạng thái:**

```
draft → pending → approved → sent → paid → posted
                                         ↗ cancel (từ draft/pending/approved/sent)
```

**Bút toán (event UNC_PAID):**

| Nợ | Có | Ghi chú |
|---|---|---|
| TK do user chọn (331/6xx/1xx/...) | TK ngân hàng (112x từ `dm_bank_accounts`) | Qua PostingEngine, `ma_ct = 'UN1'` |

**Tính năng nổi bật:**

- ✅ Chống trùng thanh toán (`assertNoDuplicateRefs`)
- ✅ Kiểm tra số dư / hạn mức (`checkBalance`)
- ✅ Kiểm tra khóa kỳ
- ✅ Audit log
- ✅ Copy UNC, In mẫu

**Vấn đề:**

- ⚠️ Thiếu automated test (ticket BK-T04)
- ⚠️ `ref_type='invoice'` chỉ match text, không link bảng hóa đơn thật

---

### 7. Báo Nợ (BN1)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ✅ **DONE** |
| Menu | `bank-debit` → tab `bank`, voucherType `BN1` |
| FEATURE_REGISTRY | `'bank': 'done'` |
| File chính | [voucherController.js](file:///f:/MiniERP/src/controllers/voucherController.js), [voucherService.js](file:///f:/MiniERP/src/services/voucherService.js) |
| DB | Header: `ph56`, Detail: `ct56`, GL: `ct00` |
| API | Generic voucher: CRUD + post/unpost + print (7 endpoints) |

**Bút toán (qua VoucherService):**

| Có | Nợ | Ghi chú |
|---|---|---|
| TK header (112x — ngân hàng) | Các TK detail (331/641/642/133/...) | Two-pointer matching algorithm |

**Luồng trạng thái:** `Draft ('0') → Posted ('2')` — đơn giản 2 trạng thái (khác UNC có 6 trạng thái)

**Vấn đề:**

- ⚠️ BN1 vs UNC có chức năng chồng lấn — cả hai đều ghi Nợ ngân hàng nhưng BN1 không có phê duyệt

---

### 8. Ghi sổ (Posting)

| Tiêu chí | Kết quả |
|---|---|
| **Trạng thái** | ✅ **DONE** |

**Hai engine ghi sổ song song:**

| Engine | Áp dụng cho | File |
| --- | --- | --- |
| VoucherService | PK1, PT1, PC1, BC1, BN1 | [voucherService.js](file:///f:/MiniERP/src/services/voucherService.js) |
| PostingEngine | TSCĐ, CCDC, Lương, BHXH, UNC, Kết chuyển | [postingEngine.js](file:///f:/MiniERP/src/services/postingEngine.js) |

- ✅ Kiểm tra cân đối Nợ = Có (`Math.abs(totalDebits - totalCredits) > 0.01`)
- ✅ Validate TK chi tiết (không cho TK cha hoặc TK rác)
- ✅ Kiểm tra khóa kỳ
- ✅ Transaction + rollback
- ✅ Audit log

---

### 9. Sổ cái (ct00)

| Tiêu chí | Kết quả |
| --- | --- |
| **Trạng thái** | ✅ **DONE** |
| Bảng chính | `ct00` — sổ cái tập trung, mọi module đều ghi vào đây |
| Lịch sử | `ct00history` — trigger `trg_delete_ct00` lưu bản ghi bị xóa |
| Dashboard | Hiển thị số dư TK 111, 112, 131, 331 từ ct00 |
| Xem chi tiết | Trial Balance, Account Ledger, General Journal, TT200/TT99 |

---

### 10. Báo cáo

| Tiêu chí | Kết quả |
|---|---|
| **Trạng thái** | ⚠️ **PARTIAL** |

**Báo cáo đã triển khai (hoạt động cho TK 331 nếu có dữ liệu):**

| Báo cáo | API | Ghi chú |
| --- | --- | --- |
| Bảng CĐPS | `GET /api/v1/reports/trial-balance` | ✅ Hiển thị TK 331 |
| Sổ chi tiết TK | `GET /api/v1/reports/account-ledger?account=331` | ✅ Generic, không tách đối tác |
| Sổ NKC | `GET /api/v1/reports/general-journal` | ✅ |
| BCTC B01 | `GET /api/v1/reports/fs?report=B01` | ✅ TK 331 → Nợ phải trả |
| Excel export | `GET /api/v1/export/fs`, `/export/tb` | ✅ |

**Báo cáo mua hàng THIẾU (tất cả TODO):**

| Menu ID | Tên | Trạng thái |
| --- | --- | --- |
| `ap-detail-ledger` | Sổ chi tiết công nợ NCC | ❌ TODO |
| `ap-summary` | Báo cáo tổng hợp công nợ PT | ❌ TODO |
| `ap-aging` | Tuổi nợ phải trả | ❌ TODO |
| `ap-overdue` | Công nợ đến hạn, quá hạn | ❌ TODO |
| `rpt-ap-ledger` | Sổ công nợ | ❌ TODO |
| `inv-summary` | Bảng tổng hợp nhập–xuất–tồn | ❌ TODO |
| `inv-detail-ledger` | Sổ chi tiết vật tư hàng hóa | ❌ TODO |

---

## Bảng tổng hợp

| # | Bước | Trạng thái | Backend | Frontend | Bút toán |
| --- | --- | --- | --- | --- | --- |
| 1 | Đề nghị mua | ❌ TODO | — | — | — |
| 2 | Đơn mua hàng | ❌ TODO | — | — | — |
| 3 | Nhập kho | ❌ TODO | — | Placeholder | Nợ 152/Có 331 (chưa impl) |
| 4 | Hóa đơn mua | ❌ TODO | — | Placeholder | Nợ 152+133/Có 331 (chưa impl) |
| 5 | Công nợ PT (331) | ⚠️ PARTIAL | Dashboard query | 17 menu placeholder | Derived từ ct00 |
| 6 | Ủy nhiệm chi | ✅ PARTIAL | Full API+Service | Full UI | Nợ 331/Có 112 (UNC_PAID) |
| 7 | Báo Nợ (BN1) | ✅ DONE | Full CRUD+post | Full UI | Có 112/Nợ detail lines |
| 8 | Ghi sổ | ✅ DONE | Dual engine | — | Double-entry → ct00 |
| 9 | Sổ cái | ✅ DONE | ct00 + history | 5 view | — |
| 10 | Báo cáo | ⚠️ PARTIAL | Generic reports | BCTC done, AP TODO | — |

---

## Vấn đề nghiêm trọng

| Mã | Mức | Mô tả |
| --- | --- | --- |
| PUR-01 | 🔴 P0 | **Bước 1–4 hoàn toàn chưa triển khai** — không thể chạy chu trình mua hàng end-to-end. Chờ Blueprint ERP dệt-may |
| PUR-02 | 🔴 P1 | **AP module 16/17 chức năng = placeholder** — không có sổ phụ, tuổi nợ, đối chiếu |
| PUR-03 | ⚠️ P2 | **UNC ↔ Invoice gap** — UNC tham chiếu hóa đơn bằng text, không link bảng thật → risk trùng thanh toán |
| PUR-04 | ⚠️ P2 | **BN1 vs UNC chồng lấn** — cả hai ghi Nợ NH nhưng BN1 không có phê duyệt, cần hướng dẫn sử dụng |
| PUR-05 | ⚠️ P2 | **Không có posting_rules cho inventory** — PostingEngine chưa có event GOODS_RECEIPT |
| PUR-06 | ⚠️ P2 | **Legacy DB tables `ph71`/`ct71` không tái sử dụng** — kiến trúc ghi rõ sẽ thiết kế schema mới |

---

## Workaround hiện tại

Kế toán có thể thực hiện thủ công bằng chứng từ PK1 (Phiếu kế toán):

1. **Mua hàng nhập kho:** PK1 → Nợ 152/Có 331, Nợ 133/Có 331 (VAT)
2. **Thanh toán:** UNC hoặc BN1 → Nợ 331/Có 112
3. **Ghi sổ:** Post PK1 + Post UNC/BN1
4. **Xem số dư:** Sổ chi tiết TK 331 (view `cash-ledger`)

> [!WARNING]
> Workaround không có validation nghiệp vụ (matching PO↔GR↔Invoice), không kiểm soát trùng, không có approval workflow cho mua hàng.
