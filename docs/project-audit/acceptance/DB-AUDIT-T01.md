# Biên bản audit — DB-AUDIT-T01: Dữ liệu mồ côi trong `ct00` (chuẩn bị cho FK vật lý)

**Ngày:** 2026-07-07
**Phạm vi:** Chỉ audit (SELECT, không ghi dữ liệu) — đúng CLAUDE.md §3 ("trong giai đoạn audit chỉ được sử dụng truy vấn đọc"). Không sửa dữ liệu trong đợt này.

## 1. `ct00.tk` không tồn tại trong `dmtk`

```sql
SELECT COUNT(*) AS orphan_tk_rows FROM ct00 c
WHERE NOT EXISTS (SELECT 1 FROM dmtk d WHERE RTRIM(d.tk) = RTRIM(c.tk));
-- Kết quả: 89 dòng
```

Toàn bộ 89 dòng **không phải TK sai/lạ** mà là **`tk` rỗng hoặc NULL** (không có TK nào không hợp lệ
kiểu "TK ma" — vấn đề là thiếu TK, không phải TK sai chính tả).

| Chỉ tiêu | Giá trị |
| --- | --- |
| Số chứng từ ảnh hưởng | **11** (4 PK1, 7 BN1) |
| Số dòng ảnh hưởng | 89 |
| Khoảng thời gian | 2024-02-29 → 2024-11-30 (toàn bộ trước khi dự án MiniERP hiện tại bắt đầu — dữ liệu kế thừa) |
| Trạng thái | Toàn bộ `status='2'` (đã ghi sổ, đang hiệu lực trong sổ cái) |
| Kỳ kế toán | 2024/02 và 2024/11 đều đã **khóa** (`accounting_periods.status='locked'`) |

Danh sách chứng từ: `ABN10016257, ABN10016259, ABN10016260, ABN10016261, ABN10016262, ABN10021060,
ABN10021061` (BN1) và `APK10023355, APK10028896, APK10034658, APK10041971` (PK1).

### 1.1. Bảng phân loại đầy đủ (2 nhóm mẫu hình rõ rệt — không phải lỗi ngẫu nhiên rải rác)

| Nhóm | Chứng từ | Số dòng thiếu TK | TK đang thiếu (vế nào) | TK có thể suy ra từ đâu | Số tiền | Kỳ kế toán | Kỳ đã khóa? | Báo cáo bị ảnh hưởng | Mức rủi ro |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **A — Trích lương hàng quý** (PK1) | `APK10023355` (T2/24), `APK10028896` (T5/24), `APK10034658` (T8/24), `APK10041971` (T11/24) | 75 dòng (vế "Có" — tk_du cho thấy vế Nợ là các TK chi phí 622x/627x/641x/642x hợp lệ) | Vế **Có** | Theo bản chất bút toán "trích lương" (Nợ CP / Có 334x) → **nhiều khả năng là 334x** (Phải trả người lao động); nhưng 2/75 dòng có `tk=33411`/`33412` ở vế Nợ số tiền lớn (2 tỷ, 13.1 tỷ) mâu thuẫn giả thuyết này — **cần kế toán trưởng đối chiếu bảng lương gốc** | 4 CT, xem mục 1.2 | 2024/02, 05, 08, 11 | **Đã khóa** (2024 khóa toàn bộ 12 tháng) | Có `ngay_ct` hợp lệ → **xuất hiện một phần** trong Sổ NKC/CĐPS tháng tương ứng (dòng TK trống) nhưng **không xuất hiện** trong Sổ chi tiết TK → 2 báo cáo lệch nhau nếu đối chiếu | **Cao** — lệch giữa NKC và Sổ chi tiết TK có thể phát hiện khi kiểm toán 2024 |
| **B — Giao dịch ngân hàng VCB** (BN1) | `ABN10016257/259/260/261/262`, `ABN10021060/061` (7 CT) | 14 dòng (vế "Có" — TK ngân hàng nguồn tiền) | Vế **Có** | tk_du cho thấy vế Nợ là TK chi phí/tạm ứng thật (6356, 1112, 64286, 33889, 5156) → TK thiếu là **TK ngân hàng cụ thể** (mô tả "VCB" — có thể 1 trong các TK 112x của Vietcombank trong `dm_bank_accounts`, cần đối chiếu sổ phụ ngân hàng) | Xem mục 1.2 | Không xác định (7/7 CT **cũng** thuộc nhóm `ngay_ct IS NULL` — xem `DB-DATE-NULL-T01`) | Không xác định (không có ngày) | Vì `ngay_ct` **cũng NULL** → **ẩn hoàn toàn** khỏi mọi báo cáo lọc theo ngày (không chỉ thiếu 1 phần như nhóm A) | **Trung bình-Cao** — ẩn hoàn toàn nên không tự lộ khi đối chiếu định kỳ, chỉ phát hiện qua audit chủ động như đợt này |

### 1.2. Số tiền chi tiết theo từng chứng từ

| Chứng từ | Số tiền (vế thiếu TK) |
| --- | --- |
| `APK10023355` (Trích lương T2/24) | 2,043,031,062 (dòng TK=33411) + 13,128,312,183 (dòng TK=33412) trong tổng số nhiều dòng chi phí — **tổng chính xác cần kế toán trưởng xác nhận, không cộng dồn tự động vì có thể trùng 2 chiều** |
| `ABN10016257/259/260/261` | 36,001,874,997.00 mỗi CT — **4 CT giống hệt nhau tuyệt đối, kể cả diễn giải** — nghi vấn nhập trùng khi di chuyển dữ liệu, **chưa kết luận**, cần đối chiếu sổ phụ VCB |
| `ABN10016262` | 79,342,975.20 (phí ngân hàng) |
| `ABN10021060` | 701,407,976.80 (tạm tính từ dòng 33889 + 5156) |
| `ABN10021061` | 1,258,101,743.22 (tương tự, hợp đồng Hohenstein OEKO-TEX) |

### 1.3. Bằng chứng chi tiết 1 chứng từ mẫu (`ABN10016257`)
```
stt_rec      stt_rec0  tk     tk_du  ngay_ct  ps_no            ps_co
ABN10016257  0001      6356          NULL     35946545085.00   0
ABN10016257  0001             6356   NULL     0                35946545085.00
ABN10016257  0001      1112          NULL     55329912.00      0
ABN10016257  0001             1112   NULL     0                55329912.00
```
→ Vế `tk_no` (6356, 1112) có giá trị, nhưng vế `tk_co` (TK đối ứng — TK ngân hàng) bị **để trống hoàn
toàn** khi tạo chứng từ gốc (trước khi có `validateDetailAccount` — ACC-P0-03, thêm 2026-07-05).

### 1.4. Phân biệt theo yêu cầu (rỗng nhưng không ảnh hưởng / có fallback / làm sai báo cáo)

- **Không có nhóm "rỗng nhưng không ảnh hưởng"** — cả 89 dòng đều `status='2'` (đang hiệu lực), không
  có dòng nào bị hủy/nháp để loại trừ an toàn.
- **Có 1 lớp fallback bảo vệ báo cáo HIỆN TẠI:** `financialReportService.js` (dòng 129, 380 — engine
  BCTC TT99 B01/B02/B03) có điều kiện tường minh `AND tk IS NOT NULL` — **BCTC đang lưu hành của kỳ
  hiện tại (2026) không bị ảnh hưởng** vì (a) bộ lọc loại trừ thẳng dòng `tk` rỗng, và (b) mọi dòng đều
  thuộc năm 2024 nên nằm ngoài khoảng ngày BCTC hiện hành truy vấn.
- **Có nhóm thực sự làm sai báo cáo LỊCH SỬ:** Nhóm A (Trích lương) — vì `ngay_ct` hợp lệ nhưng
  `reportController.js` (CĐPS, Sổ Nhật ký chung, Sổ chi tiết TK) **không có** bộ lọc `tk IS NOT NULL`
  tương tự — dòng trống TK vẫn xuất hiện trong Sổ Nhật ký chung tháng 2/5/8/11-2024 (như 1 dòng "TK
  trống") nhưng không thể lọc theo TK cụ thể trong Sổ chi tiết TK → **2 báo cáo cho cùng kỳ sẽ không
  khớp tổng nếu đối chiếu**.

## 2. Đã tách ticket riêng — xem `docs/project-audit/DB-DATE-NULL-T01.md`

Phát hiện "28 chứng từ `ngay_ct IS NULL`" đã được tách thành ticket riêng **DB-DATE-NULL-T01** (P1, có
bảng phân loại + 3 phương án xử lý riêng) theo đúng yêu cầu — không còn là ghi chú phụ của ticket này.
7/11 chứng từ trong nhóm B (TK trống) ở trên trùng với nhóm chứng từ đó.

## 3. Ngăn phát sinh thêm dữ liệu lỗi tương tự ở chứng từ MỚI

**Đã có sẵn từ trước** (ACC-P0-03, 2026-07-05): `VoucherService.postVoucher()` gọi
`validateDetailAccount(tk, transaction)` cho **mọi** `tk`/`tk_du` trước khi ghi `ct00` — TK rỗng/NULL sẽ
bị `String(rawTk).trim()` chuyển thành chuỗi rỗng, `validateDetailAccount('')` truy vấn
`WHERE RTRIM(tk) = ''` → 0 dòng khớp → ném lỗi `"Tài khoản '' không tồn tại trong hệ thống tài khoản"`.
**Chứng từ mới không thể lặp lại lỗi này qua `VoucherService`/`PostingEngine`.**

**Đã bổ sung trong đợt này:** `testP0Fixes.js` trước đây chỉ test "TK lạ" (`99999`) và "TK tổng hợp"
(`152`, `1`) — **chưa có ca kiểm tra tường minh cho TK rỗng/NULL** (đúng lỗ hổng lịch sử của 89 dòng
trên). Đã thêm ca kiểm tra "P0-03e: TK rỗng (`''`)" vào `testP0Fixes.js` để khóa lại đúng lỗ hổng này —
xem mục Test bên dưới.

## 3. `ct00.ma_kh` không tồn tại trong `dmkh`

```sql
SELECT COUNT(*) FROM ct00 c WHERE RTRIM(ISNULL(c.ma_kh,'')) <> ''
  AND NOT EXISTS (SELECT 1 FROM dmkh d WHERE RTRIM(d.ma_kh) = RTRIM(c.ma_kh));
-- Kết quả: 0 dòng
```

**Sạch** — không có mã đối tác mồ côi nào trong `ct00`. Không cần xử lý.

## 4. Kết luận & khuyến nghị cho `ACC-P1-01` (FK vật lý `ct00.tk` → `dmtk.tk`)

- Nếu thêm FK vật lý `ct00.tk → dmtk.tk` **ngay bây giờ**, ràng buộc sẽ **thất bại** vì 89 dòng có
  `tk IS NULL`/rỗng không khớp được (trừ khi để FK cho phép NULL — nhưng về bản chất kế toán, một dòng
  bút toán không có TK là dữ liệu hỏng, không nên hợp thức hóa bằng cách nới FK).
- **Không tự sửa dữ liệu lịch sử trong đợt audit này** — đây là dữ liệu đã ghi sổ trong kỳ đã khóa
  (2024/02, 2024/11); sửa cần: (a) mở lại kỳ (có audit trail), (b) xác nhận với kế toán trưởng số TK
  đúng vốn phải có ở 89 dòng này (không suy đoán), (c) migration khắc phục có kèm rollback.
- **Đề xuất quyết định cần người phụ trách:** xác nhận TK đối ứng đúng cho 11 chứng từ trên (đối chiếu
  sổ sách giấy/hệ thống cũ), và làm rõ nguyên nhân 4 chứng từ BN1 trùng số tiền (nhập lặp hay 4 giao
  dịch thật). Sau khi có xác nhận, mới nên tiến hành `ACC-P1-01`.
- **Không phát hiện thêm rủi ro nào khác** cản trở FK vật lý ngoài 2 điểm trên (TK trống, ngày trống) —
  `ma_kh` sạch hoàn toàn.

## 5. Trạng thái ticket

`DB-AUDIT-T01` — **✅ DONE** (đã audit + báo cáo theo đúng phạm vi ticket: tìm bản ghi mồ côi + báo cáo
kết quả). `ACC-P1-01` (FK vật lý) **vẫn ⏸ DEFERRED** — audit này là điều kiện tiên quyết đã hoàn thành,
nhưng bản thân việc thêm FK cần quyết định riêng của người phụ trách về cách xử lý 11 chứng từ nêu trên.
