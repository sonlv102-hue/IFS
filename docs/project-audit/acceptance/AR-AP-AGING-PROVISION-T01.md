# Biên bản nghiệm thu — Công nợ AR/AP: Tuổi nợ + Dự phòng phải thu khó đòi

**Ngày:** 2026-07-10
**Bối cảnh:** Phase 1 theo `ifs-tt99-rebuild-plan.md`/`ifs-module-redesign.md`. Khảo sát trước khi
code phát hiện "đối chiếu công nợ" thực ra đã DONE từ trước (`GET /reports/ar-ap-ledger`) — phạm
vi thật còn thiếu chỉ có **Tuổi nợ** và **Dự phòng phải thu khó đòi**.

## 1. Hiện trạng đã khảo sát

- `dmtk`: TK 131/331 đã đúng cấu trúc cha/con, `tk_cn=1` (theo dõi theo đối tác). TK `2293`
  (Dự phòng phải thu khó đòi) đã tồn tại, `tk_cn=0` (đúng bản chất — khoản dự phòng tổng hợp,
  không theo dõi theo từng khách hàng). TK `6426` (Chi phí dự phòng) đã tồn tại.
- Không có dữ liệu "hạn thanh toán" đáng tin cậy: `dmkh.han_tt` toàn giá trị 0,
  `purchase_invoices.han_tt` (cột `date`) **0 dòng có giá trị** trong toàn bảng —
  xác nhận với người phụ trách: tính tuổi nợ từ **ngày phát sinh** (`ngay_ct`), không phải hạn
  thanh toán.
- Xác nhận với người phụ trách: dùng đúng bậc tỷ lệ TT48/2019/TT-BTC (6th-1năm:30% /
  1-2năm:50% / 2-3năm:70% / ≥3năm:100%), chỉ áp dụng TK 131 (không áp dụng TK 331).

## 2. Thiết kế đã triển khai

### Tuổi nợ (không cần migration)
`src/services/arApAgingService.js` — khớp **FIFO** trên `ct00` theo từng đối tác: phát sinh làm
tăng nợ (Nợ 131 / Có 331) cũ nhất bị "trừ dần" bởi phát sinh đối ứng theo đúng thứ tự thời gian;
phần còn lại là nợ mở, tuổi = ngày báo cáo trừ ngày phát sinh gốc. Route:
`GET /api/v1/reports/ar-ap-aging?tk=131|331&ma_kh=&ma_dvcs=&asOfDate=` (`reports.view`).

### Dự phòng phải thu khó đòi (migration 031 — chỉ INSERT, không ALTER TABLE)
- `posting_rules`: event `AR_PROVISION` (Nợ/Có `6426`/`2293`, đảo chiều khi hoàn nhập — cùng mẫu
  `FX_REVALUE`).
- `company_settings`: key `ar_provision_brackets` (JSON bậc tỷ lệ TT48) — **không hardcode**
  trong JS, có fallback nếu thiếu cấu hình (không crash).
- Permission `ar_provision.manage` (Kế toán trưởng + Admin).
- `src/services/arProvisionService.js` — so sánh dự phòng CẦN có (tuổi nợ TK 131 × tỷ lệ) với số
  dư `2293` hiện tại, ghi bút toán chênh lệch qua `PostingEngine.postEvent()` (event
  `AR_PROVISION`, `ma_ct=CL1`) — cùng mẫu `fxRevalueService.js` (postFxRevalue/unpostFxRevalue).
- Routes: `GET /reports/ar-provision-preview`, `POST /ar-provision/post`,
  `POST /ar-provision/unpost` (2 route sau: `ar_provision.manage`).

## 3. Phát hiện phụ nghiêm trọng: `ct00` là bảng HEAP, thiếu tie-breaker duy nhất

Trong lúc viết test, phát hiện `GET /reports/ar-provision-preview` trả về **giá trị khác nhau
giữa các lần gọi liên tiếp** với cùng tham số (không có ghi dữ liệu nào xen giữa). Điều tra xác
nhận: `ct00` là bảng **HEAP** (`sys.indexes` — không có clustered index), và tồn tại các dòng
trùng cả `(stt_rec, stt_rec0)` thật trong dữ liệu (VD `APK10042948`/`0004` xuất hiện 2 lần) — cùng
họ lỗi với `ACC-PAGINATION-TIEBREAK-T01` đã sửa cùng ngày, nhưng ở bảng `ct00` thay vì bảng header
chứng từ. SQL Server không đảm bảo thứ tự ổn định giữa các lần thực thi khi `ORDER BY` không phải
khóa duy nhất tuyệt đối — khiến thuật toán FIFO khớp nợ cho kết quả không tái lập được.

**Đã sửa:** thêm cột `id` (numeric, xác nhận duy nhất tuyệt đối toàn bảng — `COUNT(*) =
COUNT(DISTINCT id)` = 330.496) làm tie-breaker cuối cùng ở **2 nơi**:
1. `arApAgingService.js` — `ORDER BY ... , id` (mới viết, phát hiện ngay khi test).
2. `reportController.js:getArApLedger()` — **cùng lỗi y hệt đã tồn tại từ trước** (`ORDER BY
   c.ngay_ct, c.so_ct, c.stt_rec, c.stt_rec0`, thiếu `id`) — tiện sửa luôn vì cùng 1 dòng, cùng
   file, cùng nguyên nhân, rủi ro thấp (chỉ thêm tie-breaker, không đổi kết quả đúng, chỉ đổi thứ
   tự khi có tie thật).

Sau khi sửa: xác nhận 5 lần gọi liên tiếp cho kết quả **giống hệt nhau tuyệt đối**.

## 4. Test

`testArApAging.js` (mới, 25/25 PASS): validate tham số (400/401), cấu trúc 5 bậc tuổi nợ + đúng
tỷ lệ TT48, đối chiếu độc lập tổng đối tác = grandTotal cho từng bucket, đối chiếu độc lập công
thức dự phòng (test tự tính lại, so với server — không chỉ tin server), ghi sổ/hủy ghi sổ qua
Posting Engine (cân Nợ/Có, đúng cặp TK 2293/6426), phân quyền `ar_provision.manage` (treasurer bị
403). `npm test` 45 bộ — PASS 100% (gặp crash libuv/Windows đã biết trước giữa chuỗi lệnh &&,
chạy lại phần đuôi riêng theo đúng quy ước dự án — không phải lỗi test).

## 5. Phạm vi KHÔNG bao gồm (theo đúng thống nhất)

Không thêm UI/menu mới cho ticket này (chỉ hạ tầng backend/API, giống mẫu
`IFS-G1-EXPORT-PRINT-FOUNDATION-T01`) — UI có thể làm ở bước sau nếu người phụ trách yêu cầu.

## 6. File đã thay đổi

- `scripts/migrations/031_ar_provision_up.sql`, `031_ar_provision_down.sql` (mới)
- `src/services/arApAgingService.js`, `arProvisionService.js` (mới)
- `src/controllers/arProvisionController.js` (mới)
- `src/controllers/reportController.js` (thêm `getArApAging`; sửa tie-breaker `getArApLedger`)
- `server.js` (4 route mới)
- `src/config/testArApAging.js` (mới), `package.json`
