# Rà soát dự án MiniERP theo định hướng TT99/2025 & IFRS-ready

- **Ngày rà soát:** 2026-07-04
- **Căn cứ:** Tài liệu thiết kế `IFRS.docx` (21 chương) do người phụ trách dự án cung cấp;
  khảo sát trực tiếp database `MinERP_DEV`.
- **Bối cảnh pháp lý (theo tài liệu):** TT99/2025/TT-BTC thay thế TT200 từ **01/01/2026**
  (năm tài chính hiện tại); Luật QLT 108/2025/QH15 + NĐ 254/2026 về hóa đơn điện tử hiệu lực
  từ **01/07/2026** (đã hiệu lực). IFRS: tài liệu kết luận thiết kế **IFRS-ready**
  (multi-ledger, mapping VAS→IFRS) chứ KHÔNG bắt buộc lập sổ IFRS ngay.

## 1. Những gì hệ thống hiện tại ĐÃ ĐÚNG hướng với tài liệu

| Yêu cầu trong tài liệu | Hiện trạng | Bằng chứng |
| --- | --- | --- |
| Báo cáo không viết cứng công thức (mục 17.3) | ✅ Engine TT200 đọc chỉ tiêu/công thức từ bảng mẫu `dmmaubcct` | `src/services/tt200Service.js` |
| Công nợ mapping theo từng đối tượng, không bù trừ (17.6) | ✅ Đã làm đúng bằng `cdkh` + ct00 theo đối tác | verify 2026-07-04: lệch giải thích 100% |
| Mỗi dòng sổ là journal line độc lập (3.1) | ✅ `ct00` tách dòng Nợ/Có riêng, có tk đối ứng | thuật toán two-pointer posting |
| Giữ phiên bản chế độ cũ để in báo cáo năm trước (17.4) | ✅ Một phần: engine TT200 dùng được cho BCTC 2023–2025 | các năm này vẫn thuộc TT200 |
| Transaction, RBAC, audit log, đa đơn vị | ✅ Nền tảng có sẵn | authMiddleware, audit_logs, ma_dvcs |

## 2. Khoảng trống chính (gap) so với tài liệu

### P0 — Cấp bách về pháp lý (năm tài chính 2026 đang chạy)

1. **Không có mẫu báo cáo TT99 trong database** — đã kiểm chứng: `Dmmaubc` chỉ chứa
   QĐ48/TT133/TT138/TT200, 0 mẫu TT99. BCTC giữa niên độ 2026 (B01a/B02a/B03a-DN) cần lập
   theo TT99.
2. **Thiếu đầu vào gốc:** repo chưa có văn bản TT99/2025 (Phụ lục I chứng từ, II hệ thống
   TK, III sổ, IV biểu mẫu BCTC). Tài liệu IFRS.docx chỉ nêu mã mẫu và nguyên tắc.
   → **Người phụ trách cần cung cấp các phụ lục TT99** trước khi dựng biểu mẫu.
3. **Chưa có lớp phiên bản chế độ kế toán** (accounting_frameworks / report_template_versions
   với effective_from/to — mục 17.4): engine hiện chọn cứng mẫu `GLTCB2004`.
4. Hóa đơn điện tử theo NĐ 254/2026: chưa có phân hệ (đã hiệu lực 01/07/2026).

### P1 — Kiến trúc lõi còn thiếu

5. **Posting Engine cấu hình được** (mục 6): quy tắc hạch toán hiện hard-code trong
   `voucherService.js` cho 5 loại chứng từ; chưa có bảng posting rules có phiên bản/ngày hiệu lực.
2. **Bộ chiều phân tích (dimensions):** `ct00` chỉ có `ma_dvcs`, `ma_kh`; thiếu cost center,
   nhà máy, phân xưởng, chuyền, đơn hàng, style, lot… (mục 2, 4.2) — xương sống của giá thành.
3. **Khóa sổ & kết chuyển thật:** hiện dùng "kết chuyển ảo" trong engine báo cáo; chưa có
   module khóa sổ kỳ, bút toán kết chuyển/đảo/điều chỉnh có phê duyệt (mục 3.1, 17.10).
4. **Đa sổ:** chưa có sổ quản trị / adjustment ledger / tax ledger riêng (mục 7, 14).

### P2 — Phân hệ nghiệp vụ chưa có (toàn bộ)

AP/AR vòng đời đầy đủ, Treasury, Kho 3 lớp (movements/layers/balances) + đặc thù dệt-may
(cây vải, dye lot, 2 đơn vị tính), Landed cost, TSCĐ (chương 19), CCDC (chương 18),
Công-Lương (chương 20), BHXH-Công đoàn (chương 21), Giá thành hỗn hợp công đoạn + đơn hàng
(chương 4 — "trái tim của hệ thống"), Budget/Forecast, Consolidation & IFRS adjustment.

## 3. Lộ trình điều chỉnh (khớp mục 15 của tài liệu)

- **Giai đoạn 0 – Blueprint (bắt buộc trước khi code lớn):** dùng IFRS.docx làm khung;
  cần bổ sung để hoàn thành: hệ thống TK theo Phụ lục II TT99 + mapping từ `dmtk` hiện tại,
  ma trận hạch toán (posting rules), bộ chiều phân tích, ERD lõi mới, ma trận phân quyền,
  quy trình khóa sổ, kế hoạch chuyển đổi dữ liệu 4 năm (2023–2026).
- **Việc kỹ thuật làm được ngay (không chờ):** lớp `accounting_frameworks` +
  `report_templates/versions` với ngày hiệu lực; engine chọn mẫu theo kỳ báo cáo
  (≤2025 → TT200/GLTCB2004; ≥2026 → TT99 khi có mẫu). Schema mới cần migration → chờ duyệt.
- **Giai đoạn 1 – Nền tảng tài chính theo TT99:** GL mới (journal_entries/lines + dimensions),
  AP/AR, tiền-ngân hàng, kho, hóa đơn điện tử, bộ sổ + BCTC TT99.
- **Giai đoạn 2 – Sản xuất & giá thành dệt-may.**
- **Giai đoạn 3 – Quản trị nâng cao + IFRS adjustment + hợp nhất.**

## 4. Việc chờ người phụ trách quyết định / cung cấp

1. **Cung cấp file TT99/2025/TT-BTC** (đủ 4 phụ lục) đưa vào `docs/legal/` — chặn việc dựng mẫu.
2. Xác nhận phạm vi ưu tiên Giai đoạn 1 (đề xuất: GL + AP/AR + tiền + BCTC TT99 trước).
3. Duyệt chủ trương thiết kế **schema mới** cho core (journal_entries, dimensions, report_*)
   trên `MinERP_DEV` — schema cũ 750 bảng chỉ giữ vai trò nguồn dữ liệu chuyển đổi.
4. Chốt cách hiểu về IFRS: theo đúng tài liệu là **IFRS-ready** (chuẩn bị mapping + multi-ledger),
   chưa lập sổ IFRS bắt buộc — trừ khi anh có yêu cầu khác bằng văn bản.
