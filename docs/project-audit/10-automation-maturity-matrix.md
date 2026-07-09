# 10 — Ma trận mức độ tự động hóa nghiệp vụ kế toán

**Ngày lập:** 2026-07-07
**Nguồn:** đọc trực tiếp source code + DB `MinERP_DEV`, không suy đoán.
**Thang mức tự động hóa:** `MANUAL` (nhập tay + bấm nút) · `ASSISTED` (tự tính toán, người xác nhận) ·
`AUTO_APPROVE_QUEUE` (tự đề xuất, chờ duyệt) · `FULL_AUTO` (tự xử lý + tự hạch toán, chỉ ngoại lệ mới
cần người) · `BLOCKED` (chưa tồn tại, chờ Blueprint).

---

| Module | Nghiệp vụ | Xử lý hiện tại | Mức hiện tại | Mức mục tiêu | Điều kiện để tự động | Ngoại lệ | Bút toán liên quan | Permission | Audit log | Ưu tiên | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Chứng từ gốc | Phiếu kế toán/thu/chi/báo Có/báo Nợ (PK1/PT1/PC1/BC1/BN1) | Kế toán nhập tay từng dòng Nợ/Có, bấm "Ghi sổ" | MANUAL | MANUAL (đúng bản chất — đây là *nguồn* dữ liệu, không có gì để tự động kế thừa) | — | TK tổng hợp/rác, kỳ khóa | `voucherService.postVoucher` ghi `ct00` trực tiếp | `jv.*`/`cash.*`/`bank.*` | ✅ | — | DONE (giữ nguyên) |
| Bán hàng | Hóa đơn bán hàng cần hạch toán | Trước đợt này: tạo/xác nhận xong phải bấm "Hạch toán" tay | ASSISTED | **FULL_AUTO** (đã triển khai đợt này — xem mục Batch B) | KH tồn tại, TK hợp lệ, kỳ mở, không trùng | Thiếu KH/TK/kỳ khóa/trùng/lỗi lần trước | `SALES_INV_POST` qua PostingEngine | `sales_invoice.*` | ✅ | P0 (đã làm) | ✅ DONE |
| Bán hàng | Đơn bán hàng → xuất kho → giá vốn | Không tồn tại | BLOCKED | FULL_AUTO (khi có Blueprint) | Blueprint Bán hàng + Kho duyệt | — | — | — | — | BLOCKED |
| Mua hàng | PO → GRN → hóa đơn mua (3-way match) | Không tồn tại | BLOCKED | AUTO_APPROVE_QUEUE (khớp trong ngưỡng tự xác nhận; lệch → hàng chờ) | Blueprint Mua hàng duyệt | — | — | — | — | BLOCKED |
| Kho | Nhập/xuất/tồn/giá vốn | Không tồn tại (0 bảng) | BLOCKED | FULL_AUTO cho nghiệp vụ chuẩn | Blueprint Kho + chốt phương pháp giá xuất | — | — | — | — | BLOCKED |
| Ngân hàng | UNC (ủy nhiệm chi) | Vòng đời 6 bước, duyệt tay từng bước, ghi sổ qua PostingEngine | AUTO_APPROVE_QUEUE (đúng mục tiêu — chi tiền là nghiệp vụ rủi ro cao, giữ người duyệt) | Giữ nguyên (không nên full-auto) | — | Vượt hạn mức, trùng hóa đơn nguồn | `UNC_PAID`/`BANK_FEE` | `bank.*` | ✅ | — | ✅ DONE (đúng mức mục tiêu) |
| Ngân hàng | Sao kê ngân hàng — đối chiếu | Import (dán Excel), gợi ý khớp ±3 ngày/±5% số tiền, khớp tay | ASSISTED | AUTO_APPROVE_QUEUE (tự khớp khi tin cậy cao — số tiền + ngày trùng khớp UNC/chứng từ đã posted) | Cần hiệu chỉnh ngưỡng bằng dữ liệu thật trước khi bật auto-match không cần duyệt | Không tìm được gợi ý, nhiều gợi ý cùng độ tin cậy | Không tự tạo bút toán mới — chỉ link `bank_recon_links` | `bank.view/edit` | ✅ | P2 | TODO (Batch D) |
| Ngân hàng | Phí ngân hàng | Rule `BANK_FEE` đã có (635/642 / 112) nhưng chưa có luồng tự nhận diện từ sao kê | ASSISTED | FULL_AUTO khi nhận diện đúng mẫu giao dịch phí trong sao kê | Chuẩn hóa mô tả giao dịch + rule nhận diện | Mô tả không khớp mẫu | `BANK_FEE` | `bank.edit` | ✅ | P2 | TODO (Batch D) |
| Tài sản cố định | Khấu hao định kỳ | Tính công thức tự động, nhưng phải bấm "Chạy khấu hao kỳ" thủ công | ASSISTED (tính tự động, kích hoạt thủ công) | FULL_AUTO có lịch (cron) | Quyết định giờ chạy + người nhận cảnh báo lỗi | Tài sản thiếu TK/kỳ khóa | `FA_DEP_POST` | `assets.manage` | ✅ | P2 | TODO (Batch E) |
| Công cụ dụng cụ | Phân bổ CCDC định kỳ | Tương tự FA — tính tự động, chạy thủ công | ASSISTED | FULL_AUTO có lịch | Như trên | Như trên | `TOOL_ALLOC_POST` | `assets.manage` | ✅ | P2 | TODO (Batch E) |
| Lương | Tính lương/BHXH/Công đoàn | Công thức tự động theo cấu hình (`pr_components`, `ins_rule_versions`), duyệt rồi hạch toán tay | ASSISTED | AUTO_APPROVE_QUEUE (đề xuất bảng lương, kế toán trưởng duyệt trước khi hạch toán — đúng mức, không nên full-auto vì ảnh hưởng thu nhập người lao động) | — | Nhân viên nghỉ việc, thiếu cấu hình | `PR_SALARY`/`INS_EMPLOYEE`/`INS_EMPLOYER` | `payroll.manage`/`insurance.manage` | ✅ | — | ✅ Đúng mức mục tiêu |
| Lương | Thanh toán lương (Nợ 334/Có 111-112) | Chưa có — thủ công qua PC1/BN1 | MANUAL | ASSISTED (tự đề xuất PC1/BN1 theo bảng lương đã duyệt) | Bảng lương đã posted | Số tiền lệch, TK ngân hàng không đủ số dư | Chưa có event riêng | `payroll.manage` | — | P2 | TODO (`PAY-PAYMENT-T01`, đã có trong backlog cũ) |
| Ngoại tệ | Đánh giá lại tỷ giá cuối kỳ | Preview tự tính, bấm ghi sổ tay | ASSISTED | Giữ nguyên (đánh giá lại là nghiệp vụ có xét duyệt cuối kỳ, không nên tự động không kiểm tra) | — | Chênh lệch bất thường lớn | `FX_REVALUE` | `reports.view`+ thao tác riêng | ✅ | — | Đúng mức mục tiêu |
| Đóng kỳ | Kết chuyển doanh thu/chi phí (KC1) | Preview + Execute tay, chưa có checklist tổng hợp | ASSISTED | AUTO_APPROVE_QUEUE (checklist tự kiểm tra điều kiện, người bấm "Thực hiện" cuối) | Không còn chứng từ nháp/mất cân đối/âm kho (khi có Kho) | Còn nháp, mất cân đối | `CLOSE_PNL` | (không permission riêng — lỗ hổng nhỏ, ghi chú) | ✅ (đã vá đợt này) | P2 | TODO (Batch F — Closing Center) |
| Công nợ | Sổ chi tiết AR/AP (131/331) | Đọc tổng hợp từ `ct00`, không có cấn trừ/tuổi nợ tự động | ASSISTED (chỉ xem) | FULL_AUTO cho cấn trừ theo FIFO ngày chứng từ; AUTO_APPROVE_QUEUE cho các trường hợp cấn trừ chỉ định | Đã có `ar-offset`/`ar-aging` trong backlog P2/P3 | Thanh toán không khớp hóa đơn nào | — | `reports.view` | — | P2/P3 | TODO (đã có trong `ACTIVE-BACKLOG.md`) |
| Ngoại lệ | Hàng chờ ngoại lệ kế toán | Mỗi module tự hiện lỗi riêng lẻ (badge, alert) | Phân tán | Tập trung 1 màn hình (Exception Center v1) | 4 nguồn thật: sales_invoices, UNC tồn đọng, bank recon unmatched, voucher nháp lâu ngày | — | — | `reports.view` | — | P0 (batch này) | ✅ DONE (xem Batch B) |

---

## Ghi chú phạm vi

- Các dòng `BLOCKED` không được ước lượng "mức mục tiêu chi tiết" (vd ngưỡng 3-way match cụ thể) vì
  chưa có Blueprint — mọi con số ngưỡng trong bảng trên đều mang tính minh họa mục tiêu, **không phải
  cấu hình đã triển khai**.
- "Đúng mức mục tiêu" nghĩa là: đã tự động hóa tối đa phần tính toán/đề xuất, **cố ý giữ** bước duyệt
  của con người vì đây là nghiệp vụ rủi ro cao (chi tiền, lương, đánh giá lại tỷ giá) — không phải thiếu
  sót cần khắc phục.
