# Chiến lược Tự động hóa nghiệp vụ kế toán — MiniERP

**Ngày:** 2026-07-07
**Phạm vi:** Đánh giá toàn bộ mức độ tự động hóa hiện tại + kiến trúc mục tiêu + kế hoạch triển khai.
**Ranh giới bắt buộc:** Mua hàng / Bán hàng (SO→Delivery→Goods Issue) / Kho / Sản xuất **vẫn BLOCKED**
chờ Blueprint dệt-may (`07-implementation-plan.md` Giai đoạn 4, `CLAUDE.md`). Tài liệu này **không** đề
xuất tạo bảng tồn kho/COGS/goods-issue — mọi mục liên quan COGS/kho được đánh dấu BLOCKED và loại khỏi
phạm vi thực thi, chỉ giữ trong bản đồ mục tiêu để tham chiếu khi Blueprint được duyệt.

---

## 1–2. Bản đồ nghiệp vụ hiện tại vs mục tiêu

Xem ma trận đầy đủ: [`10-automation-maturity-matrix.md`](file:///f:/MiniERP/docs/project-audit/10-automation-maturity-matrix.md).

Tóm tắt phát hiện (khảo sát trực tiếp source, không suy đoán — xem bằng chứng trong ma trận):

- **Posting Engine đã tập trung hóa từ trước** (`src/services/postingEngine.js`) — grep toàn bộ `src/`
  xác nhận **không có** service nào tự ghi `ct00` song song ngoài `voucherService.js` (nguồn gốc hợp lệ
  của PK1/PT1/PC1/BC1/BN1) và `postingEngine.js` chính nó. 8 service (FA, CCDC, Payroll, Insurance, UNC,
  FX Revalue, Closing, Sales Invoice) đều gọi `PostingEngine.postEvent`/`reverseEvent`.
- **Idempotency đã có**: `UX_acc_events_active_source` — filtered unique index trên
  `acc_events(source_module, source_ref) WHERE status='2'` (migration 012) — chặn hạch toán trùng ở
  tầng DB, không chỉ ở tầng ứng dụng.
- **Audit log đã có** (`logAudit`, bảng `audit_logs`) nhưng thiếu 2 điểm: `closingEntryController`
  (kết chuyển/đảo kết chuyển) và `periodController` (khóa/mở kỳ) — **đã vá trong đợt này** (xem mục 9).
- **Trạng thái nghiệp vụ vs trạng thái hạch toán**: chưa tách triệt để thành 2 cột riêng ở mọi nơi,
  nhưng mô hình hiện tại (status enum + `acc_event_id` liên kết bút toán + `last_post_error` bắt lỗi —
  áp dụng đầy đủ nhất ở `sales_invoices`) đã đáp ứng được mục tiêu thực chất mà không cần đổi tên cột
  hàng loạt (rủi ro cao, ít lợi ích thêm). Áp dụng chuẩn này làm quy ước chung cho mọi bảng chứng từ mới.
- **Nghiệp vụ KHÔNG tồn tại** (không phải "tự động hóa thấp" mà là "chưa có gì để tự động hóa"): Purchase
  Order/GRN, Sales Order/Goods Issue, Inventory/COGS, Production — 0 bảng, 0 API, đúng như audit trước
  đã ghi nhận và BLOCKED có chủ đích.

## 3. Thao tác thủ công có thể loại bỏ ngay (không cần Blueprint)

| Thao tác | Hiện trạng | Loại bỏ bằng cách |
| --- | --- | --- |
| Bấm "Hạch toán" cho từng hóa đơn bán hàng hợp lệ | `salesInvoiceService.postInvoice` yêu cầu gọi tay sau khi validate | Tự động hạch toán ngay khi `confirmInvoice()` nếu `validateForPosting()` pass (Batch B, mục 5) |
| Tra cứu thủ công UNC/hóa đơn đã có bút toán trùng | Mỗi màn hình tự hiển thị lỗi riêng lẻ | Exception Center v1 tổng hợp 1 nơi (mục 6) |
| Xem log lỗi hạch toán qua console/DB trực tiếp | `last_post_error` chỉ có ở `sales_invoices` | Tổng hợp qua Exception Center |

## 4. Nghiệp vụ có thể tự động hoàn toàn (đã triển khai đợt này)

- **Hóa đơn bán hàng đủ điều kiện** (KH tồn tại, TK hợp lệ, kỳ mở, không trùng) → tự hạch toán ngay khi
  xác nhận, không cần thao tác "Hạch toán" riêng.

## 5. Nghiệp vụ cần phê duyệt (giữ nguyên, không tự động hoàn toàn — đúng nguyên tắc rủi ro)

UNC (ủy nhiệm chi) giữ nguyên vòng đời duyệt 6 bước — đây là kiểm soát chi tiền, rủi ro cao, con người
phải phê duyệt trước khi hạch toán (đúng nguyên tắc mục 1 của yêu cầu: "nghiệp vụ có thể xác định nhưng
cần kiểm tra → đề xuất + hàng chờ phê duyệt", không phải "tự động hoàn toàn").

## 6. Danh sách ngoại lệ (Exception Center v1 — nguồn thật, không hư cấu)

| Nguồn | Điều kiện xuất hiện | Đã có dữ liệu/API sẵn |
| --- | --- | --- |
| Hóa đơn bán hàng chưa hạch toán | `status='confirmed' AND acc_event_id IS NULL` (kèm `last_post_error`) | ✅ `sales_invoices` |
| UNC chờ duyệt (rủi ro tồn đọng) | `status IN ('pending','approved','sent')` quá N ngày | ✅ `bank_payment_orders` |
| Giao dịch sao kê ngân hàng chưa khớp | `recon_status='unmatched'` | ✅ `bank_statement_lines` |
| Chứng từ PK1/PT1/PC1/BC1/BN1 nháp chưa ghi sổ | `status='0'` quá N ngày | ✅ `ph11/ph41/ph46/ph51/ph56` |

**Không đưa vào lần này** (vì nguồn không tồn tại, tránh hư cấu dữ liệu): "thiếu phiếu xuất kho",
"chưa tính được giá vốn" — đây là ngoại lệ hợp lệ về mặt thiết kế nhưng **chỉ áp dụng được sau khi**
Blueprint Bán hàng/Kho được duyệt và có bảng goods-issue/inventory thật.

## 7. Kiến trúc đề xuất (không đổi kiến trúc lớn — củng cố cái đã có)

```
Nguồn nghiệp vụ (voucher/UNC/FA/CCDC/payroll/insurance/sales_invoice/fx/closing)
        │  business status: draft/confirmed/cancelled/... (không đổi tên cột hiện có)
        ▼
  validateForPosting()  ──(fail)──► last_post_error + xuất hiện ở Exception Center
        │ (pass)
        ▼
  PostingEngine.postEvent()  ──► acc_events (idempotency) + ct00 (transaction)
        │
        ▼
  acc_event_id lưu vào bảng nguồn — business status → posted/done
```

Không cần Accounting Event Bus/Queue mới — quy mô dữ liệu và tải hiện tại (single-server, single-tenant
dev) chưa cần thiết; thêm queue lúc này là phức tạp hóa không cần thiết (vi phạm nguyên tắc "không thêm
trừu tượng khi chưa cần"). `postEvent()`/`validateForPosting()` đã đóng đúng vai trò "posting rule +
account mapping + validation + idempotency key (source_module+source_ref) + transaction" mà yêu cầu
mục 3 liệt kê — chỉ thiếu "retry policy" tường minh (hiện là gọi lại thủ công qua API `post`), đã đủ cho
quy mô hiện tại.

## 8. Thứ tự triển khai đợt này

Batch A (nền tảng — DONE): audit posting logic, vá 2 lỗ audit log, chuẩn hóa quy ước status.
Batch B (doanh thu, phần không cần Kho/COGS — DONE): auto-post hóa đơn bán hàng khi xác nhận,
Exception Center v1 (4 nguồn thật ở trên).
Batch C (Mua hàng/Kho): BLOCKED, không thực hiện.
Batch D (Ngân hàng nâng cao — không thực hiện đợt này): auto-match theo ngưỡng tin cậy (hiện đã có
gợi ý ±3 ngày/±5% số tiền, khớp tay) — để P2, cần thêm dữ liệu thật để hiệu chỉnh ngưỡng an toàn trước
khi tự động khớp không cần người duyệt.
Batch E (định kỳ): khấu hao/phân bổ/lương đã tự động **tính toán**, chỉ còn thiếu **lịch chạy tự động**
(cron) — để P2, cần quyết định giờ chạy/người nhận cảnh báo lỗi trước khi bật.
Batch F (đóng kỳ): checklist đóng kỳ tổng hợp — để P2, có thể tận dụng dữ liệu Exception Center v1 làm
nền, không cần xây lại.

## 9. File đã sửa đợt này

`src/controllers/closingEntryController.js`, `src/controllers/periodController.js` (thêm `logAudit`).
Xem mục Batch B trong báo cáo cuối hội thoại cho danh sách file mới.

## 10. Migration cần tạo

**Không cần migration cho Batch A.** Batch B (Exception Center v1) là tổng hợp read-only từ bảng đã có
— không cần bảng mới. Nếu mở rộng "N ngày tồn đọng" thành cấu hình được, có thể cần 1 dòng
`company_settings` mới (không migration bảng).

## 11. Test cần bổ sung

`testSalesInvoiceAutoPost.js` (hành vi auto-post khi confirm, rollback khi thất bại, không hạch toán
trùng), `testExceptionCenter.js` (tổng hợp đúng 4 nguồn, không hiện mục đã xử lý).

## 12. Rủi ro dữ liệu cũ

Không có dữ liệu `sales_invoices` cũ (bảng mới tạo hôm nay, 0 dòng thật). Không có rủi ro backfill cho
Batch A/B.

## 13. Kế hoạch backfill

Không cần — không có dữ liệu lịch sử nào bị ảnh hưởng bởi thay đổi hành vi (auto-post chỉ áp dụng cho
hóa đơn xác nhận **sau** khi tính năng này được bật).

## 14. Kế hoạch rollback

Auto-post-on-confirm là thay đổi thuần code (không migration) — rollback bằng cách revert commit hoặc
tắt qua việc bỏ gọi `postInvoice` tự động trong `confirmInvoice()` (giữ nguyên endpoint `post` thủ công
làm phương án dự phòng, không xóa). Exception Center v1 là API+UI mới, độc lập — rollback bằng xóa
route/view, không ảnh hưởng dữ liệu nguồn.
