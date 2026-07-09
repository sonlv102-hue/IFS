# DB-DATE-NULL-T01 — Chứng từ có ngày chứng từ (`ngay_ct`) NULL làm sai báo cáo theo kỳ

**Mã:** DB-DATE-NULL-T01
**Ngày lập:** 2026-07-07
**Trạng thái:** `READY_FOR_TEST` (audit + đề xuất đã xong, chờ kế toán trưởng chọn phương án — **chưa sửa dữ liệu**)
**Mức ưu tiên:** **P1** (không phải P0 — xem mục 3 "Đánh giá mức ảnh hưởng thực tế")
**Nguồn gốc:** Tách ra từ phát hiện phụ của `DB-AUDIT-T01` theo yêu cầu không gộp chung vào ghi chú phụ.

---

## 1. Quy mô

| Chỉ tiêu | Giá trị |
| --- | --- |
| Số chứng từ (`stt_rec` distinct) | **28** |
| Số dòng `ct00` | 88 |
| Loại chứng từ | 21 × PK1 (phiếu kế toán), 7 × BN1 (báo Nợ ngân hàng) |
| Tổng phát sinh Nợ | 161,524,824,797.72 đ |
| Tổng phát sinh Có | 161,524,824,797.72 đ (khớp — bản thân từng chứng từ vẫn cân đối nội bộ) |
| Bảng chứa dữ liệu | `ct00` (sổ cái chi tiết). Đối chiếu bảng đầu phiếu (`ph11` cho PK1, `ph56` cho BN1): **toàn bộ header cũng trống** (`ngay_ct`, `so_ct`, `dien_giai` đều NULL) — không phải chỉ mất ở `ct00`, mà bản ghi đầu phiếu gốc cũng không có dữ liệu đầy đủ |
| Năm tài chính suy đoán được (qua nội dung diễn giải, KHÔNG phải trường ngày chính thức) | Rải từ 2022 đến 2024 (xem mục 2) |
| Kỳ đã khóa? | 2023 và 2024: **toàn bộ 12 tháng đã khóa**. Năm 2022: **chưa có bản ghi kỳ kế toán nào** trong `accounting_periods` (hệ thống khóa sổ chỉ theo dõi từ 2023) |
| Tài khoản bị ảnh hưởng | 1112, 13122, 15313, 1532, 24111/24113/24116/24122, 33114/33124/33132/331UT04, 33889, 51111, 5156, 52122, 6356, 64286 — trải rộng tiền/phải thu/phải trả/hàng tồn kho/CCDC/doanh thu/chi phí |

## 2. Danh sách 28 chứng từ (phân loại theo mã)

| Nhóm | Số chứng từ | Đặc điểm | Ngày suy đoán được từ `dien_giai` (không chính thức) |
| --- | --- | --- | --- |
| Rút tiền ngân hàng VCB nhập quỹ (BN1) | `ABN10016257/259/260/261` (4 CT, **cùng số tiền 36,001,874,997.00 — đáng ngờ trùng lặp**) | Mô tả giống hệt nhau từng chữ | Không có ngày trong text — cần đối chiếu sổ phụ ngân hàng VCB |
| Phí ngân hàng (BN1) | `ABN10016262` | — | Không có ngày trong text |
| Thanh toán trước Hohenstein — OEKO-TEX (BN1) | `ABN10021060`, `ABN10021061` | Hợp đồng `24.0.68029 & 24.0.68030`, 10,229 EUR | Không có ngày trong text (có số hợp đồng cụ thể — có thể tra theo hợp đồng) |
| Điều chỉnh giảm doanh thu do hàng lỗi (PK1) | `APK10026097/098/099/104/110/124/128` (7 CT) | Tham chiếu số CN (chứng nhận trả hàng) + số invoice VN20xxxxxx | Có ngày trong text: `12-11-2022`, `30-03-2024`, `22-11-2023` (khác nhau theo từng CT — phải đọc từng CT riêng) |
| Nhập mua hóa chất/thùng carton (PK1) | `APK10003396`, `APK10003585`, `APK10003605`, `APK10003606` | Có mã tờ khai hải quan cụ thể (VD `105307957160`) | Không có ngày trong text, nhưng **có mã tờ khai** — tra được ngày qua hệ thống hải quan/hồ sơ nhập khẩu |
| Hạch toán bù doanh thu (PK1) | `APK10016078` | Tham chiếu phiếu `R23100079` | **Có ngày tường minh trong text: "hạch toán ngày 10/10/2023"** |
| Điều chỉnh giảm DT do sai đơn giá (PK1) | `APK10017156` | **Có số tiền ÂM** (-15,872,339.00) — bất thường, cần kiểm tra thêm | Không có ngày trong text |
| Thanh toán quyết toán HĐ quan trắc nước thải (PK1) | `APK10034547/586/663/667` (4 CT) | Hợp đồng `BPVN-EGMKG20240729` | Không có ngày trong text, nhưng có số hợp đồng cụ thể |
| Các CT còn lại (`APK10041832`, `APK10050386`, `APK10058322`, `APK10075660`) | 4 CT | Chưa trích được ngày/tham chiếu rõ trong text (cần xem đầy đủ dien_giai) | — |

## 3. Đánh giá mức ảnh hưởng thực tế (vì sao P1, không phải P0)

**Xác minh trực tiếp trong code** (`src/controllers/reportController.js`, `src/services/financialReportService.js`):

- Mọi báo cáo theo kỳ (CĐPS, Sổ Nhật ký chung, Sổ chi tiết TK, BCTC TT99 B01/B02/B03) đều lọc
  `WHERE ngay_ct >= @fromDate AND ngay_ct <= @toDate`. Trong SQL Server, so sánh `NULL >= x` luôn trả
  `UNKNOWN` (bị loại) — **28 chứng từ này chắc chắn không xuất hiện trong bất kỳ báo cáo lọc theo ngày
  nào**, kể cả khi người dùng chọn đúng khoảng thời gian chứa chúng.
- `financialReportService.js` dòng 129 và 380 còn có thêm điều kiện `AND tk IS NOT NULL` — nghĩa là
  **BCTC TT99 hiện tại (B01/B02/B03) không bị ảnh hưởng bởi phần giao với 89 dòng `tk` rỗng** (loại trừ
  sẵn), và vì các báo cáo này luôn truy vấn theo kỳ hiện tại (2026), 28 chứng từ 2022-2024 **không nằm
  trong bất kỳ khoảng ngày nào được BCTC hiện hành truy vấn** — **không làm sai số liệu BCTC đang công
  bố của kỳ hiện tại**.
- **Rủi ro thật sự:** nếu ai đó cần tra cứu/kiểm toán lại chính xác các kỳ 2022-2024 (Sổ Nhật ký chung
  tháng 11/2023, CĐPS quý 1/2024, v.v.), 161.5 tỷ đồng phát sinh sẽ **biến mất khỏi báo cáo tra cứu**
  dù tiền vẫn tính đúng vào tổng số dư TK lũy kế — đây là **lỗ hổng đối chiếu/kiểm toán lịch sử**, không
  phải sai số BCTC đang lưu hành.

**Kết luận mức ưu tiên:** P1 (không chặn vận hành/BCTC hiện tại, nhưng bắt buộc xử lý trước khi có bất
kỳ đợt kiểm toán/đối chiếu lịch sử nào cho 2022-2024, và số tiền quá lớn để xếp P2).

## 4. Ba phương án xử lý (chưa thực hiện — trình để kế toán trưởng chọn)

### Phương án A — Backfill từ ngày chứng từ nguồn có quan hệ trực tiếp

- **Cách làm:** Trích ngày từ text `dien_giai` (đã tìm được ngày tường minh cho 1/28 chứng từ:
  `APK10016078` → 10/10/2023) hoặc tra cứu ngày qua tham chiếu (số hợp đồng, số tờ khai hải quan, số
  invoice/CN) trong hồ sơ giấy/hệ thống khác ngoài MiniERP.
- **Số chứng từ áp dụng được:** ước tính tối đa **~12/28** (nhóm có tham chiếu rõ: hợp đồng Hohenstein 2,
  quan trắc nước thải 4, tờ khai hải quan 4, hạch toán bù 1, điều chỉnh DT có ngày text 1) — **cần kế
  toán trưởng xác nhận từng trường hợp**, không tự suy diễn.
- **Số chứng từ không thể suy ra chắc chắn:** ~16/28 (4 CT rút tiền VCB trùng số tiền — cần đối chiếu sổ
  phụ ngân hàng bên ngoài hệ thống; 7 CT điều chỉnh doanh thu có ngày text nhưng cần đọc riêng từng
  chứng từ để tách đúng; 4 CT chưa rõ tham chiếu).
- **Ảnh hưởng kỳ đã khóa:** Bắt buộc mở lại kỳ 2023/2024 tương ứng (có audit trail qua
  `period_unlock_log`) trước khi UPDATE `ct00.ngay_ct`.
- **Ảnh hưởng báo cáo đã phát hành:** Nếu BCTC năm 2023/2024 đã phát hành chính thức dựa trên số liệu
  cũ (không có 28 chứng từ này trong báo cáo theo kỳ), backfill sẽ làm Sổ Nhật ký chung/CĐPS của các kỳ
  đó **thay đổi** (dù tổng TK lũy kế không đổi) — cần đối chiếu với BCTC đã nộp cơ quan thuế trước khi
  sửa.
- **Rollback:** Lưu bản backup `ngay_ct` cũ (toàn bộ đang NULL, nên backup chỉ cần ghi lại danh sách
  `stt_rec` đã sửa) — script rollback đơn giản là UPDATE lại NULL cho đúng 28 `stt_rec`.
- **Kiểm toán sau sửa:** Thêm cột `date_backfilled_from` (nguồn suy ra) + `date_backfilled_by`/`_at` vào
  migration, hoặc ghi vào `ct00history`/`audit_logs` — không sửa âm thầm.

### Phương án B — Backfill từ ngày journal entry hoặc ngày ghi sổ đã tồn tại

- **Đã kiểm tra:** bảng đầu phiếu (`ph11`/`ph56`) **cũng NULL toàn bộ** cho 28 chứng từ này — **không có
  "ngày ghi sổ đã tồn tại" nào khác để lấy**. `ct00history` chỉ có 2 dòng liên quan (không đủ để suy ra
  ngày cho 28 chứng từ).
- **Kết luận:** **Phương án B không khả thi** với dữ liệu hiện có — không có nguồn ngày thay thế nào
  trong chính hệ thống MiniERP ngoài text `dien_giai` (thuộc Phương án A).

### Phương án C — Giữ nguyên dữ liệu cũ, bổ sung cơ chế báo cáo và cảnh báo riêng

- **Cách làm:** Không sửa `ngay_ct`. Thêm 1 báo cáo/API riêng "Chứng từ thiếu ngày" (đọc `WHERE ngay_ct
  IS NULL`) để kế toán luôn thấy được nhóm này khi cần đối chiếu lịch sử, thay vì để chúng âm thầm biến
  mất. Có thể tích hợp vào Exception Center (`GET /api/v1/exceptions`, đã có sẵn hạ tầng từ Automation
  Batch A/B) như một nguồn ngoại lệ thứ 5.
- **Số chứng từ áp dụng được:** 28/28 (áp dụng được cho toàn bộ, vì không cần suy đoán ngày).
- **Số chứng từ không thể suy ra chắc chắn:** 0 (không cần suy — đây là phương án "không sửa").
- **Ảnh hưởng kỳ đã khóa:** Không — không sửa dữ liệu trong kỳ đã khóa.
- **Ảnh hưởng báo cáo đã phát hành:** Không — báo cáo lịch sử giữ nguyên hiện trạng (vẫn thiếu 161.5 tỷ
  khi tra theo kỳ, nhưng được cảnh báo rõ ràng thay vì im lặng).
- **Rollback:** Không cần — không sửa dữ liệu, chỉ thêm 1 API đọc.
- **Kiểm toán sau sửa:** Không áp dụng (không sửa gì để kiểm toán).

## 5. Khuyến nghị

**Kết hợp C ngay bây giờ (đã làm — xem mục 6) + A có chọn lọc sau khi kế toán trưởng xác nhận từng
chứng từ có tham chiếu rõ** (nhóm hợp đồng Hohenstein, quan trắc nước thải, tờ khai hải quan, và
`APK10016078` đã có ngày tường minh trong text). Không backfill hàng loạt bằng suy đoán tự động cho
16 chứng từ còn thiếu tham chiếu chắc chắn.

## 6. Đã thực hiện trong đợt này (chỉ audit + cảnh báo, không sửa dữ liệu)

- Đã thêm nguồn thứ 5 vào Accounting Exception Center: chứng từ có `ngay_ct IS NULL` (xem
  `src/services/exceptionCenterService.js`, hàm `nullDateVoucherExceptions`) — kế toán sẽ luôn thấy
  danh sách này khi vào "Hàng chờ ngoại lệ kế toán", đúng Phương án C.
- Chưa UPDATE bất kỳ giá trị `ngay_ct` nào — chờ xác nhận của kế toán trưởng theo mục 5.
