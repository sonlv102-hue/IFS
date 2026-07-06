# UAT-ISSUES — Danh sách Lỗi phát hiện trong UAT

**Dự án:** MiniERP
**Phiên bản:** 1.0
**Ngày lập:** 2026-07-05
**Môi trường:** Staging (`MinERP_DEV`)
**Kế hoạch UAT:** [UAT-PLAN.md](./UAT-PLAN.md)
**Kết quả UAT:** [UAT-RESULTS.md](./UAT-RESULTS.md)

> [!CAUTION]
> Mỗi lỗi phát hiện trong UAT phải được ghi nhận tại đây TRƯỚC KHI xử lý.
> **KHÔNG tự sửa lỗi trong lúc chạy UAT.**
> Sau UAT, kế toán trưởng và IT triage từng ticket và lên lịch sửa.

---

## Tổng hợp trạng thái Issues

| Tổng | OPEN | IN-PROGRESS | RESOLVED | WONT-FIX |
|---|---|---|---|---|
| ___ | ___ | ___ | ___ | ___ |

| Mức độ | Số lượng |
| --- | --- |
| P0 — Chặn go-live | ___ |
| P1 — Nghiêm trọng | ___ |
| P2 — Trung bình | ___ |
| P3 — Thấp | ___ |

---

## Mẫu ticket

```markdown
### UAT-ISSUE-XXX — [Tiêu đề ngắn gọn]

| Trường | Nội dung |
|---|---|
| **Mã issue** | UAT-ISSUE-XXX |
| **Liên kết kịch bản** | UAT-XX-XX |
| **Mức độ** | P0 / P1 / P2 / P3 |
| **Phân loại** | Sai hạch toán / Mất dữ liệu / Lỗi UI / Lỗi phân quyền / Chức năng không dùng được |
| **Mô tả** | Mô tả chi tiết lỗi |
| **Dữ liệu đầu vào** | Dữ liệu dùng khi phát hiện lỗi |
| **Bước tái hiện** | 1. ... 2. ... 3. ... |
| **Kết quả mong đợi** | ... |
| **Kết quả thực tế** | ... |
| **Bút toán sai (nếu có)** | ... |
| **Báo cáo bị tác động** | ... |
| **Bằng chứng** | Screenshot / Log API |
| **Người phát hiện** | ___________ |
| **Ngày phát hiện** | ___________ |
| **Trạng thái** | OPEN |
| **Người xử lý** | ___________ |
| **Ngày giải quyết** | ___________ |
| **Ghi chú** | ___________ |
```

---

## Pre-defined Issues (từ phân tích audit — cần xác nhận trong UAT)

> Các issue dưới đây đã được xác định từ phân tích GO-LIVE-READINESS và 03-accounting-core-audit.
> UAT sẽ xác nhận chúng THỰC SỰ tồn tại hay đã được sửa.

---

### UAT-ISSUE-001 — Khóa kỳ vô hiệu: cho phép tạo/sửa chứng từ trong kỳ đã khóa

| Trường | Nội dung |
| --- | --- |
| **Mã issue** | UAT-ISSUE-001 |
| **Liên kết kịch bản** | UAT-10-07 |
| **Mức độ** | **P0 — Chặn go-live** |
| **Phân loại** | Sai dữ liệu / Mất tính toàn vẹn sổ cái |
| **Mã audit gốc** | ACC-P0-01 |
| **Mô tả** | Hàm `checkDateLocked` chỉ được gọi khi `createVoucher`. Các hàm `updateVoucher`, `deleteVoucher`, `postVoucher`, `unpostVoucher` KHÔNG gọi kiểm tra khóa kỳ. Người dùng có thể sửa/xóa/post/unpost chứng từ trong kỳ đã khóa → BCTC kỳ đã chốt không còn đáng tin cậy. |
| **File liên quan** | `src/controllers/voucherController.js` |
| **Dữ liệu đầu vào** | Kỳ 05/2026 đã khóa; Thử tạo PK1 ngày 15/05/2026 |
| **Bước tái hiện** | 1. Khóa kỳ 05/2026; 2. POST /api/v1/vouchers với ngày 15/05/2026; 3. Ghi nhận HTTP response |
| **Kết quả mong đợi** | HTTP 400: "Kỳ kế toán đã khóa sổ" |
| **Kết quả thực tế** | ___________ (điền sau khi chạy UAT-10-07) |
| **Báo cáo bị tác động** | Mọi BCTC dựa trên sổ cái ct00 |
| **Bằng chứng** | ___________ |
| **Người phát hiện** | Audit team (2026-07-05) |
| **Ngày phát hiện** | 2026-07-05 (phân tích) / ___ (UAT xác nhận) |
| **Trạng thái** | OPEN |
| **Người xử lý** | ___________ |
| **Ngày giải quyết** | ___________ |
| **Hướng sửa** | Thêm `checkDateLocked` vào đầu `updateVoucher`, `deleteVoucher`, `postVoucher`, `unpostVoucher` trong `voucherController.js` |

---

### UAT-ISSUE-002 — Admin bypass khóa kỳ kế toán

| Trường | Nội dung |
| --- | --- |
| **Mã issue** | UAT-ISSUE-002 |
| **Liên kết kịch bản** | UAT-10-07 |
| **Mức độ** | **P0 — Chặn go-live** |
| **Phân loại** | Lỗi phân quyền / Sai dữ liệu |
| **Mã audit gốc** | ACC-P0-02 |
| **Mô tả** | Điều kiện `req.user.role !== 'admin'` trong `checkDateLocked` cho phép admin bỏ qua hoàn toàn kiểm tra khóa kỳ. Admin có thể sửa dữ liệu kỳ đã khóa mà không cần mở kỳ — không có `period_unlock_log`. |
| **File liên quan** | `src/controllers/voucherController.js` (hàm `checkDateLocked`) |
| **Dữ liệu đầu vào** | Đăng nhập role `admin`; kỳ 05/2026 đã khóa; thử tạo/sửa chứng từ ngày 15/05/2026 |
| **Bước tái hiện** | 1. Đăng nhập admin; 2. Khóa kỳ 05/2026; 3. POST /api/v1/vouchers ngày 15/05/2026; 4. Ghi nhận response |
| **Kết quả mong đợi** | HTTP 400 dù là admin — phải mở kỳ trước khi sửa |
| **Kết quả thực tế** | ___________ |
| **Báo cáo bị tác động** | Audit trail, BCTC đã khóa |
| **Bằng chứng** | ___________ |
| **Người phát hiện** | Audit team (2026-07-05) |
| **Ngày phát hiện** | 2026-07-05 (phân tích) / ___ (UAT xác nhận) |
| **Trạng thái** | OPEN |
| **Người xử lý** | ___________ |
| **Ngày giải quyết** | ___________ |
| **Hướng sửa** | Xóa điều kiện `req.user.role !== 'admin'` trong `checkDateLocked`. Yêu cầu admin mở kỳ trước khi sửa, ghi `period_unlock_log`. |

---

### UAT-ISSUE-003 — VoucherService không validate TK tổng hợp / TK không tồn tại

| Trường | Nội dung |
| --- | --- |
| **Mã issue** | UAT-ISSUE-003 |
| **Liên kết kịch bản** | UAT-04-02, UAT-04-03, UAT-01-01, UAT-02-01 |
| **Mức độ** | **P0 — Chặn go-live** |
| **Phân loại** | Sai hạch toán |
| **Mã audit gốc** | ACC-P0-03 |
| **Mô tả** | `voucherService.js` không gọi `validateDetailAccount` trước khi INSERT vào `ct00`. Người dùng có thể hạch toán vào TK cha (`112` thay vì `1121`) hoặc TK không tồn tại trong `dmtk`. CĐPS và B01 sẽ sai. |
| **File liên quan** | `src/services/voucherService.js`, `src/services/postingEngine.js` |
| **Dữ liệu đầu vào** | Tạo PK1 với TK Nợ = `112` (TK tổng hợp) thay vì `1121` |
| **Bước tái hiện** | 1. Tạo PK1 mới; 2. Nhập TK Nợ = `112`; 3. POST; 4. Kiểm tra ct00 |
| **Kết quả mong đợi** | HTTP 400: "TK 112 là tài khoản tổng hợp, không được hạch toán trực tiếp" |
| **Kết quả thực tế** | ___________ |
| **Bút toán sai** | Nếu FAIL: ct00 sẽ chứa dòng TK `112` → CĐPS sai |
| **Báo cáo bị tác động** | CĐPS, B01, B02, B03 |
| **Bằng chứng** | ___________ |
| **Người phát hiện** | Audit team (2026-07-05) |
| **Ngày phát hiện** | 2026-07-05 (phân tích) / ___ (UAT xác nhận) |
| **Trạng thái** | OPEN |
| **Người xử lý** | ___________ |
| **Ngày giải quyết** | ___________ |
| **Hướng sửa** | Import `validateDetailAccount` từ `postingEngine.js` vào `voucherService.js` và gọi trước INSERT vào `ct00` |

---

### UAT-ISSUE-004 — Thiếu UNIQUE constraint trên acc_events — risk hạch toán trùng

| Trường | Nội dung |
| --- | --- |
| **Mã issue** | UAT-ISSUE-004 |
| **Liên kết kịch bản** | UAT-09-04 |
| **Mức độ** | **P1 — Nghiêm trọng** |
| **Phân loại** | Ghi trùng bút toán |
| **Mã audit gốc** | ACC-P1-01 |
| **Mô tả** | Bảng `acc_events` không có UNIQUE constraint trên `(source_module, source_ref)`. Nếu chạy tính lương 2 lần cho cùng kỳ, hệ thống có thể ghi 2 lần vào `ct00` mà không báo lỗi. |
| **Dữ liệu đầu vào** | Post lương kỳ 06/2026 → Unpost → Post lại |
| **Bước tái hiện** | 1. Post payroll tháng 6; 2. Unpost; 3. Post lại; 4. Đếm bản ghi acc_events cho kỳ 06/2026 |
| **Kết quả mong đợi** | Chỉ 1 bản ghi PR_SALARY per kỳ; INSERT thứ 2 bị từ chối |
| **Kết quả thực tế** | ___________ |
| **Bút toán sai** | Nếu FAIL: ct00 sẽ có 2 dòng PR_SALARY cho cùng kỳ → chi phí lương x2 |
| **Báo cáo bị tác động** | B02, CĐPS TK 622/642/334 |
| **Bằng chứng** | ___________ |
| **Người phát hiện** | Audit team (2026-07-05) |
| **Ngày phát hiện** | 2026-07-05 (phân tích) / ___ (UAT xác nhận) |
| **Trạng thái** | OPEN |
| **Người xử lý** | ___________ |
| **Ngày giải quyết** | ___________ |
| **Hướng sửa** | `ALTER TABLE acc_events ADD CONSTRAINT uq_acc_events_src UNIQUE (source_module, source_ref)` |

---

### UAT-ISSUE-005 — Thanh toán lương chưa triển khai (PAY-01)

| Trường | Nội dung |
| --- | --- |
| **Mã issue** | UAT-ISSUE-005 |
| **Liên kết kịch bản** | UAT-09-05 |
| **Mức độ** | **P1 — Nghiêm trọng** |
| **Phân loại** | Chức năng cốt lõi không sử dụng được |
| **Mã audit gốc** | PAY-01 |
| **Mô tả** | Module thanh toán lương chưa triển khai. Sau khi ghi sổ lương, không có cách nào tự động record thanh toán (Nợ 334/Có 111 hoặc 112). Menu `payroll-sheet` chỉ là stub, không có handler. |
| **Workaround hiện tại** | Kế toán lập PC1/BN1 thủ công |
| **Rủi ro** | Không có matching tự động bảng lương ↔ thanh toán; risk trả thiếu/thừa; không có file chuyển khoản ngân hàng |
| **Bằng chứng** | Menu `payroll-sheet` → không có UI handler |
| **Người phát hiện** | Audit team (2026-07-05) |
| **Ngày phát hiện** | 2026-07-05 |
| **Trạng thái** | OPEN |
| **Người xử lý** | ___________ |
| **Ngày giải quyết** | ___________ |
| **Hướng sửa** | Triển khai event `PR_PAY` + API `/payroll/runs/:id/pay` + UI bảng thanh toán |

---

### UAT-ISSUE-006 — Sổ chi tiết công nợ phải thu (AR) thiếu lọc theo đối tác (RPT-20)

| Trường | Nội dung |
| --- | --- |
| **Mã issue** | UAT-ISSUE-006 |
| **Liên kết kịch bản** | UAT-05-01 |
| **Mức độ** | **P1 — Nghiêm trọng** |
| **Phân loại** | Báo cáo tài chính thiếu |
| **Mã audit gốc** | RPT-20 |
| **Mô tả** | Không có sổ chi tiết công nợ phải thu theo từng khách hàng (mẫu TT99). Kế toán chỉ có thể xem sổ chi tiết TK 131 tổng hợp, không lọc được per-partner. |
| **Ảnh hưởng** | Không đối chiếu được công nợ với từng khách hàng; không phát hiện số dư bất thường |
| **Bằng chứng** | Thiếu menu/API sổ chi tiết AR per-partner |
| **Người phát hiện** | Audit team (2026-07-05) |
| **Ngày phát hiện** | 2026-07-05 |
| **Trạng thái** | OPEN |
| **Người xử lý** | ___________ |
| **Ngày giải quyết** | ___________ |

---

### UAT-ISSUE-007 — Sổ chi tiết công nợ phải trả (AP) thiếu lọc theo đối tác (RPT-22)

| Trường | Nội dung |
| --- | --- |
| **Mã issue** | UAT-ISSUE-007 |
| **Liên kết kịch bản** | UAT-05-02 |
| **Mức độ** | **P1 — Nghiêm trọng** |
| **Phân loại** | Báo cáo tài chính thiếu |
| **Mã audit gốc** | RPT-22 |
| **Mô tả** | Không có sổ chi tiết công nợ phải trả theo từng nhà cung cấp. Chỉ xem được sổ chi tiết TK 331 tổng hợp. |
| **Ảnh hưởng** | Không đối chiếu được công nợ với từng NCC; khó phát hiện thanh toán thừa/thiếu |
| **Người phát hiện** | Audit team (2026-07-05) |
| **Ngày phát hiện** | 2026-07-05 |
| **Trạng thái** | OPEN |
| **Người xử lý** | ___________ |
| **Ngày giải quyết** | ___________ |

---

### UAT-ISSUE-008 — Hoàn tác hạch toán bằng DELETE trực tiếp ct00 (ACC-P1-02)

| Trường | Nội dung |
| --- | --- |
| **Mã issue** | UAT-ISSUE-008 |
| **Liên kết kịch bản** | UAT-09-04 (unpost), UAT-06-02 (unpost KH) |
| **Mức độ** | **P1 — Nghiêm trọng** |
| **Phân loại** | Sai hạch toán / Mất lịch sử sổ cái |
| **Mã audit gốc** | ACC-P1-02 |
| **Mô tả** | Khi Unpost, hệ thống DELETE dòng `ct00` (có trigger lưu sang `ct00history`). Không tạo bút toán đảo âm. Không phù hợp với chuẩn kiểm toán — sổ cái không có vết unpost. |
| **Bước tái hiện** | 1. Post bất kỳ chứng từ; 2. Unpost; 3. Kiểm tra `ct00` và `ct00history` |
| **Kết quả mong đợi (chuẩn)** | Bút toán đảo với số tiền âm hoặc Nợ/Có đảo chiều; ct00 giữ nguyên dòng gốc |
| **Kết quả thực tế** | Dòng ct00 bị DELETE; ct00history có bản ghi backup |
| **Báo cáo bị tác động** | NKC, Sổ chi tiết (không hiển thị unpost history) |
| **Người phát hiện** | Audit team (2026-07-05) |
| **Ngày phát hiện** | 2026-07-05 |
| **Trạng thái** | OPEN |
| **Người xử lý** | ___________ |
| **Hướng sửa** | Thiết kế cơ chế reversal entry (bút toán đỏ) trong `postingEngine.js` |

---

## Tickets phát hiện trong quá trình chạy UAT (điền thêm khi có)

> Dùng mẫu sau để tạo ticket mới trong quá trình UAT:

---

### UAT-ISSUE-009 — [Tiêu đề]

| Trường | Nội dung |
| --- | --- |
| **Mã issue** | UAT-ISSUE-009 |
| **Liên kết kịch bản** | ___________ |
| **Mức độ** | ___________ |
| **Phân loại** | ___________ |
| **Mô tả** | ___________ |
| **Dữ liệu đầu vào** | ___________ |
| **Bước tái hiện** | 1. ___2.___ 3. ___ |
| **Kết quả mong đợi** | ___________ |
| **Kết quả thực tế** | ___________ |
| **Bút toán sai (nếu có)** | ___________ |
| **Báo cáo bị tác động** | ___________ |
| **Bằng chứng** | ___________ |
| **Người phát hiện** | ___________ |
| **Ngày phát hiện** | ___________ |
| **Trạng thái** | OPEN |
| **Người xử lý** | ___________ |
| **Ngày giải quyết** | ___________ |
| **Ghi chú** | ___________ |

---

## Phân loại theo mức độ

| Mức độ | Định nghĩa | Hành động |
| --- | --- | --- |
| **P0** | Sai dữ liệu / Mất dữ liệu / Sai hạch toán / Phân quyền không an toàn | Chặn go-live — phải sửa trước |
| **P1** | Ghi trùng bút toán / Công nợ-tồn kho-tiền không khớp sổ cái / Chức năng cốt lõi không dùng được | Phải sửa trước PILOT READY |
| **P2** | Báo cáo tài chính thiếu/sai | Phải sửa trước PRODUCTION READY |
| **P3** | Lỗi giao diện / Tiện ích / UX | Có thể sửa sau |

---

## Quy trình xử lý issue

```
1. Phát hiện lỗi trong UAT
   ↓
2. Tạo ticket UAT-ISSUE-XXX (KHÔNG sửa code)
   ↓
3. Ghi nhận FAIL trong UAT-RESULTS.md
   ↓
4. Kết thúc UAT → Triage meeting
   ↓
5. Phân loại P0/P1/P2/P3
   ↓
6. Lên lịch sửa theo priority
   ↓
7. Dev sửa → Dev test → Regression test
   ↓
8. Nghiệm thu lại kịch bản FAIL
   ↓
9. Cập nhật trạng thái RESOLVED + ngày
```

---

*Tài liệu lưu tại: `docs/uat/UAT-ISSUES.md`*
