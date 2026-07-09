# TT99 — Mapping danh mục tài khoản kế toán

**Nguồn:** `F:\MiniERP\TT99.xlsx`, sheet **Detail** (184 dòng dữ liệu, đọc trực tiếp bằng
`exceljs`, không suy đoán).
**Ngày trích xuất:** 2026-07-09
**Đối chiếu với:** bảng `dmtk` hiện có trên `MinERP_DEV` (628 dòng).

## 1. Sheet nào là nguồn chính

File có 4 sheet: `Detail` (184 dòng), `Sheet3` (97 dòng), `Demo` (203 dòng), `Module` (224 dòng).

Đối chiếu trực tiếp từng mã tài khoản: **`Sheet3` là tập con hoàn toàn của `Detail`** — toàn bộ
97 mã trong `Sheet3` đều có mặt trong `Detail` với đúng tên/loại, và `Detail` có thêm **87 mã**
mà `Sheet3` không có (chủ yếu là tài khoản cấp 3-4 chi tiết như `3331`/`33311`, `6231`-`6238`,
`4111`/`41111`...). Kết luận: **`Detail` là nguồn chính/đầy đủ**, `Sheet3` là bản tóm lược cũ hơn
— dùng `Detail` làm nguồn duy nhất cho toàn bộ phần còn lại của tài liệu này.

`Demo` và `Module` không phải danh mục tài khoản — là 2 bản phác thảo cây menu/module (dạng text
thụt lề), dùng làm input cho `ifs-module-redesign.md`.

## 2. Tổng số tài khoản và cấu trúc cha/con

- **184 tài khoản**, không có mã trùng lặp.
- Cấp bậc suy ra bằng thuật toán prefix-matching (mã cha = mã hiện có dài nhất là tiền tố thật
  sự của mã đang xét — không có cột `parent_code` sẵn trong file, phải tính):
  - Level 1 (gốc, 3 chữ số): 71 tài khoản.
  - Level 2: 4-5 chữ số, con trực tiếp của level 1: đa số còn lại.
  - Level 3: ví dụ `33311`/`33312` (con của `3331`), `41111`/`41112` (con của `4111`),
    `82111`/`82112` (con của `8211`), `21511`/`21512` (con của `2151`).
  - Level 4: `215121`/`215122` (con của `21512`) — sâu nhất trong file.
- **30 tài khoản là tài khoản cha** (có ít nhất 1 con trong file) → **không được hạch toán trực
  tiếp** (`is_posting_account = false`).
- **154 tài khoản là tài khoản hạch toán chi tiết** (`is_posting_account = true`).

## 3. Phân loại tài khoản (Account Type)

Cột "Loại" gốc trong file có **26 giá trị text khác nhau** (không phải enum sẵn có). Ánh xạ sang
5 loại chuẩn kế toán kép + 1 loại đặc biệt, dựa trực tiếp vào chính nội dung text đó (các tài
khoản điều chỉnh giảm được chính file gắn nhãn rõ "Giảm tài sản"/"Giảm doanh thu"/"Giảm vốn chủ sở
hữu" — không phải suy đoán thêm):

| Account Type | Số lượng | Bao gồm text gốc | Normal Balance |
| --- | --- | --- | --- |
| ASSET | 74 | Tài sản, Tài sản ngắn hạn, Tài sản dài hạn, Tài sản tài chính, Hàng tồn kho, Đầu tư tài chính dài hạn | Nợ (D) |
| ASSET (contra) | 13 | Giảm tài sản, Giảm tài sản (Contra Asset) — vd 214/229 và các TK con | Có (C) |
| LIABILITY | 49 | Nợ phải trả, Nợ phải trả ngắn hạn, Nợ phải trả dài hạn, Nợ phải trả đặc thù | Có (C) |
| EQUITY | 18 | Vốn chủ sở hữu | Có (C) |
| EQUITY (contra) | 1 | Giảm vốn chủ sở hữu (419) | Nợ (D) |
| REVENUE | 4 | Doanh thu, Doanh thu tài chính, Thu nhập khác | Có (C) |
| REVENUE (contra) | 1 | Giảm doanh thu (521) | Nợ (D) |
| EXPENSE | 23 | Chi phí bán hàng/quản lý/sản xuất/tài chính/khác/thuế TNDN, Giá vốn | Nợ (D) |
| RESULT (đặc biệt) | 1 | Tài khoản xác định kết quả (911) | Không có chiều cố định — chỉ dùng để kết chuyển cuối kỳ, số dư luôn = 0 sau khi đóng sổ |

Không phát hiện tài khoản "ngoài bảng" (nhóm 0xx) trong sheet `Detail` — file chỉ có tài khoản
trong bảng cân đối kế toán/KQKD.

## 4. Đối chiếu với `dmtk` hiện có trên `MinERP_DEV`

- **168/184 mã (91.3%) đã tồn tại** trong `dmtk` với cùng mã số.
- **16 mã CHƯA có** trong `dmtk` — đánh dấu "MỚI" trong bảng mục 6. Phần lớn thuộc nhóm 215
  "Tài sản sinh học" (không áp dụng cho doanh nghiệp dệt may — không nuôi trồng), một số là tài
  khoản chi tiết mới của TT99 (`82111`/`82112` — thuế tối thiểu toàn cầu, `332`, `3525`, `6275`,
  `2414`, `1383`, `2295`).
- **31 mã có tên gọi khác nhau** giữa file và `dmtk` (đa số là khác biệt chính tả/diễn đạt nhỏ:
  "hóa"/"hoá", "Vốn góp của chủ sở hữu" vs "Vốn góp chủ sở hữu"...) — không phải sai lệch bản
  chất, có thể cập nhật tên nếu muốn đồng bộ theo đúng văn bản TT99, không bắt buộc.
- **7 tài khoản cấp 1 trong `dmtk` KHÔNG có** trong `Detail`: `161` (Chi sự nghiệp), `417` (Quỹ hỗ
  trợ sắp xếp DN), `441`/`461`/`466` (nguồn kinh phí — đặc thù đơn vị sự nghiệp/DNNN, không áp
  dụng công ty này), `611` (Mua hàng — phương pháp kiểm kê định kỳ), `631` (Giá thành sản xuất —
  cũng thuộc phương pháp kiểm kê định kỳ). Hệ thống hiện tại dùng phương pháp kê khai thường
  xuyên (TK 632 liên tục) nên `611`/`631` không cần dùng — 7 mã này là nhiễu lịch sử, không phải
  lỗi thiếu sót.
- `dmtk.tk_me` (mã cha) và `dmtk.bac_tk` (cấp bậc) **đã tồn tại sẵn và nhất quán 100%** (0 dòng
  có `bac_tk > 1` mà `tk_me` rỗng) — dữ liệu phân cấp hiện tại đáng tin cậy, không cần tính toán
  lại từ đầu, chỉ cần bổ sung 16 mã còn thiếu theo đúng cấu trúc `tk_me`/`bac_tk` đã có.

## 5. Bảng mapping đầy đủ (184 tài khoản)

Cột **Module (gợi ý)**: ánh xạ tài khoản → phân hệ nghiệp vụ MinERP hiện có/dự kiến, dựa theo mã
số nhóm (`11x`→Tiền, `131/136/138/141`→Công nợ phải thu, `33x` trừ `333`→Công nợ phải trả,
`333`→Thuế, `15x`→Kho/Giá vốn, `21x/214/241`→TSCĐ, `153/242`→CCDC, `334/338`→Lương/BHXH,
`41x/42x`→Vốn chủ sở hữu, `51x/521`→Bán hàng, `6x`→Chi phí/Sản xuất, `911`→Kết chuyển cuối kỳ).
Ô "-" nghĩa là tài khoản không gắn trực tiếp với 1 module nghiệp vụ cụ thể hiện có (đầu tư tài
chính, trái phiếu, tài sản sinh học...).

| Account Code | Account Name | Account Type | Parent | Level | Is Posting | Normal Balance | Module (gợi ý) | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 111 | Tiền mặt | ASSET | - | 1 | true | D | Tiền mặt/Ngân hàng |  |
| 112 | Tiền gửi không kỳ hạn | ASSET | - | 1 | true | D | Tiền mặt/Ngân hàng |  |
| 113 | Tiền đang chuyển | ASSET | - | 1 | true | D | Tiền mặt/Ngân hàng |  |
| 121 | Chứng khoán kinh doanh | ASSET | - | 1 | true | D | - |  |
| 128 | Đầu tư nắm giữ đến ngày đáo hạn | ASSET | - | 1 | false | D | - |  |
| 131 | Phải thu của khách hàng | ASSET | - | 1 | true | D | Công nợ phải thu |  |
| 133 | Thuế GTGT được khấu trừ | ASSET | - | 1 | false | D | - |  |
| 136 | Phải thu nội bộ | ASSET | - | 1 | false | D | Công nợ phải thu |  |
| 138 | Phải thu khác | ASSET | - | 1 | false | D | Công nợ phải thu |  |
| 141 | Tạm ứng | ASSET | - | 1 | true | D | Công nợ phải thu |  |
| 151 | Hàng mua đang đi đường | ASSET | - | 1 | true | D | Kho/Giá vốn |  |
| 152 | Nguyên liệu, vật liệu | ASSET | - | 1 | true | D | Kho/Giá vốn |  |
| 153 | Công cụ, dụng cụ | ASSET | - | 1 | true | D | Kho/Giá vốn |  |
| 154 | Chi phí sản xuất, kinh doanh dở dang | ASSET | - | 1 | true | D | Kho/Giá vốn |  |
| 155 | Sản phẩm | ASSET | - | 1 | true | D | Kho/Giá vốn |  |
| 156 | Hàng hóa | ASSET | - | 1 | true | D | Kho/Giá vốn |  |
| 157 | Hàng gửi đi bán | ASSET | - | 1 | true | D | Kho/Giá vốn |  |
| 158 | Nguyên liệu, vật tư tại kho bảo thuế | ASSET | - | 1 | true | D | Kho/Giá vốn |  |
| 171 | Giao dịch mua, bán lại trái phiếu Chính phủ | ASSET | - | 1 | true | D | - |  |
| 211 | Tài sản cố định hữu hình | ASSET | - | 1 | true | D | Tài sản cố định |  |
| 212 | Tài sản cố định thuê tài chính | ASSET | - | 1 | true | D | Tài sản cố định |  |
| 213 | Tài sản cố định vô hình | ASSET | - | 1 | true | D | Tài sản cố định |  |
| 214 | Hao mòn tài sản cố định | ASSET (contra) | - | 1 | false | C | Tài sản cố định |  |
| 215 | Tài sản sinh học | ASSET | - | 1 | false | D | Tài sản cố định |  — MỚI, chưa có trong dmtk |
| 217 | Bất động sản đầu tư | ASSET | - | 1 | true | D | Tài sản cố định |  |
| 221 | Đầu tư vào công ty con | ASSET | - | 1 | true | D | - |  |
| 222 | Đầu tư vào công ty liên doanh, liên kết | ASSET | - | 1 | true | D | - |  |
| 228 | Đầu tư khác | ASSET | - | 1 | false | D | - |  |
| 229 | Dự phòng tổn thất tài sản | ASSET (contra) | - | 1 | false | C | - |  |
| 241 | Xây dựng cơ bản dở dang | ASSET | - | 1 | false | D | Tài sản cố định |  |
| 242 | Chi phí chờ phân bổ | ASSET | - | 1 | true | D | CCDC/Chi phí trả trước |  |
| 243 | Tài sản thuế thu nhập hoãn lại | ASSET | - | 1 | true | D | - |  |
| 244 | Ký quỹ, ký cược | ASSET | - | 1 | true | D | - |  |
| 331 | Phải trả cho người bán | LIABILITY | - | 1 | true | C | Công nợ phải trả |  |
| 332 | Phải trả cổ tức, lợi nhuận | LIABILITY | - | 1 | true | C | Công nợ phải trả |  — MỚI, chưa có trong dmtk |
| 333 | Thuế và các khoản phải nộp Nhà nước | LIABILITY | - | 1 | false | C | Thuế |  |
| 334 | Phải trả người lao động | LIABILITY | - | 1 | true | C | Công nợ phải trả |  |
| 335 | Chi phí phải trả | LIABILITY | - | 1 | true | C | Công nợ phải trả |  |
| 336 | Phải trả nội bộ | LIABILITY | - | 1 | false | C | Công nợ phải trả |  |
| 337 | Thanh toán theo tiến độ hợp đồng xây dựng | LIABILITY | - | 1 | true | C | Công nợ phải trả |  |
| 338 | Phải trả, phải nộp khác | LIABILITY | - | 1 | false | C | Công nợ phải trả |  |
| 341 | Vay và nợ thuê tài chính | LIABILITY | - | 1 | false | C | - |  |
| 343 | Trái phiếu phát hành | LIABILITY | - | 1 | false | C | - |  |
| 344 | Nhận ký quỹ, ký cược | LIABILITY | - | 1 | true | C | - |  |
| 347 | Thuế thu nhập hoãn lại phải trả | LIABILITY | - | 1 | true | C | - |  |
| 352 | Dự phòng phải trả | LIABILITY | - | 1 | false | C | - |  |
| 353 | Quỹ khen thưởng, phúc lợi | LIABILITY | - | 1 | false | C | - |  |
| 356 | Quỹ phát triển khoa học và công nghệ | EQUITY | - | 1 | false | C | - |  |
| 357 | Quỹ bình ổn giá | EQUITY | - | 1 | true | C | - |  |
| 411 | Vốn đầu tư của chủ sở hữu | EQUITY | - | 1 | false | C | Vốn chủ sở hữu |  |
| 412 | Chênh lệch đánh giá lại tài sản | EQUITY | - | 1 | true | C | Vốn chủ sở hữu |  |
| 413 | Chênh lệch tỷ giá hối đoái | EQUITY | - | 1 | true | C | Vốn chủ sở hữu |  |
| 414 | Quỹ đầu tư phát triển | EQUITY | - | 1 | true | C | Vốn chủ sở hữu |  |
| 418 | Các quỹ khác thuộc vốn chủ sở hữu | EQUITY | - | 1 | true | C | Vốn chủ sở hữu |  |
| 419 | Cổ phiếu mua lại của chính mình | EQUITY (contra) | - | 1 | true | D | Vốn chủ sở hữu |  |
| 421 | Lợi nhuận sau thuế chưa phân phối | EQUITY | - | 1 | false | C | Vốn chủ sở hữu |  |
| 511 | Doanh thu bán hàng và cung cấp dịch vụ | REVENUE | - | 1 | true | C | Bán hàng |  |
| 515 | Doanh thu hoạt động tài chính | REVENUE | - | 1 | true | C | Bán hàng |  |
| 521 | Các khoản giảm trừ doanh thu | REVENUE (contra) | - | 1 | true | D | Bán hàng |  |
| 621 | Chi phí nguyên liệu, vật liệu trực tiếp | EXPENSE | - | 1 | true | D | Chi phí/Sản xuất |  |
| 622 | Chi phí nhân công trực tiếp | EXPENSE | - | 1 | true | D | Chi phí/Sản xuất |  |
| 623 | Chi phí sử dụng máy thi công | EXPENSE | - | 1 | false | D | Chi phí/Sản xuất |  |
| 627 | Chi phí sản xuất chung | EXPENSE | - | 1 | false | D | Chi phí/Sản xuất |  |
| 632 | Giá vốn hàng bán | EXPENSE | - | 1 | true | D | Chi phí/Sản xuất |  |
| 635 | Chi phí tài chính | EXPENSE | - | 1 | true | D | Chi phí/Sản xuất |  |
| 641 | Chi phí bán hàng | EXPENSE | - | 1 | false | D | Chi phí/Sản xuất |  |
| 642 | Chi phí quản lý doanh nghiệp | EXPENSE | - | 1 | false | D | Chi phí/Sản xuất |  |
| 711 | Thu nhập khác | REVENUE | - | 1 | true | C | - |  |
| 811 | Chi phí khác | EXPENSE | - | 1 | true | D | - |  |
| 821 | Chi phí thuế thu nhập doanh nghiệp | EXPENSE | - | 1 | false | D | - |  |
| 911 | Xác định kết quả kinh doanh | RESULT | - | 1 | true | - | Kết chuyển cuối kỳ |  |
| 1281 | Tiền gửi có kỳ hạn | ASSET | 128 | 2 | true | D | - |  |
| 1282 | Trái phiếu | ASSET | 128 | 2 | true | D | - |  |
| 1283 | Cho vay | ASSET | 128 | 2 | true | D | - |  |
| 1288 | Các khoản đầu tư khác nắm giữ đến ngày đáo hạn | ASSET | 128 | 2 | true | D | - |  |
| 1331 | Thuế GTGT được khấu trừ của hàng hóa, dịch vụ | ASSET | 133 | 2 | true | D | - |  |
| 1332 | Thuế GTGT được khấu trừ của TSCĐ | ASSET | 133 | 2 | true | D | - |  |
| 1361 | Vốn kinh doanh ở đơn vị trực thuộc | ASSET | 136 | 2 | true | D | Công nợ phải thu |  |
| 1362 | Phải thu nội bộ về chênh lệch tỷ giá | ASSET | 136 | 2 | true | D | Công nợ phải thu |  |
| 1363 | Phải thu nội bộ về chi phí đi vay đủ điều kiện được vốn hóa | ASSET | 136 | 2 | true | D | Công nợ phải thu |  |
| 1368 | Phải thu nội bộ khác | ASSET | 136 | 2 | true | D | Công nợ phải thu |  |
| 1381 | Tài sản thiếu chờ xử lý | ASSET | 138 | 2 | true | D | Công nợ phải thu |  |
| 1383 | Thuế TTĐB của hàng nhập khẩu | ASSET | 138 | 2 | true | D | Công nợ phải thu |  — MỚI, chưa có trong dmtk |
| 1388 | Phải thu khác | ASSET | 138 | 2 | true | D | Công nợ phải thu |  |
| 2141 | Hao mòn TSCĐ hữu hình | ASSET (contra) | 214 | 2 | true | C | Tài sản cố định |  |
| 2142 | Hao mòn TSCĐ thuê tài chính | ASSET (contra) | 214 | 2 | true | C | Tài sản cố định |  |
| 2143 | Hao mòn TSCĐ vô hình | ASSET (contra) | 214 | 2 | true | C | Tài sản cố định |  |
| 2147 | Hao mòn BĐS đầu tư | ASSET (contra) | 214 | 2 | true | C | Tài sản cố định |  |
| 2151 | Súc vật nuôi cho sản phẩm định kỳ | ASSET | 215 | 2 | false | D | Tài sản cố định |  — MỚI, chưa có trong dmtk |
| 2152 | Súc vật nuôi lấy sản phẩm một lần | ASSET | 215 | 2 | true | D | Tài sản cố định |  — MỚI, chưa có trong dmtk |
| 2153 | Cây trồng theo mùa vụ hoặc lấy sản phẩm một lần | ASSET | 215 | 2 | true | D | Tài sản cố định |  — MỚI, chưa có trong dmtk |
| 2281 | Đầu tư góp vốn vào đơn vị khác | ASSET | 228 | 2 | true | D | - |  |
| 2288 | Đầu tư khác | ASSET | 228 | 2 | true | D | - |  |
| 2291 | Dự phòng giảm giá chứng khoán kinh doanh | ASSET (contra) | 229 | 2 | true | C | - |  |
| 2292 | Dự phòng tổn thất đầu tư vào đơn vị khác | ASSET (contra) | 229 | 2 | true | C | - |  |
| 2293 | Dự phòng phải thu khó đòi | ASSET (contra) | 229 | 2 | true | C | - |  |
| 2294 | Dự phòng giảm giá hàng tồn kho | ASSET (contra) | 229 | 2 | true | C | - |  |
| 2295 | Dự phòng tổn thất tài sản sinh học | ASSET (contra) | 229 | 2 | true | C | - |  — MỚI, chưa có trong dmtk |
| 2411 | Mua sắm TSCĐ | ASSET | 241 | 2 | true | D | - |  |
| 2412 | Xây dựng cơ bản | ASSET | 241 | 2 | true | D | - |  |
| 2413 | Sửa chữa, bảo dưỡng định kỳ TSCĐ | ASSET | 241 | 2 | true | D | - |  |
| 2414 | Nâng cấp, cải tạo TSCĐ | ASSET | 241 | 2 | true | D | - |  — MỚI, chưa có trong dmtk |
| 3331 | Thuế GTGT phải nộp | LIABILITY | 333 | 2 | false | C | Thuế |  |
| 3332 | Thuế tiêu thụ đặc biệt | LIABILITY | 333 | 2 | true | C | Thuế |  |
| 3333 | Thuế xuất, nhập khẩu | LIABILITY | 333 | 2 | true | C | Thuế |  |
| 3334 | Thuế thu nhập doanh nghiệp | LIABILITY | 333 | 2 | true | C | Thuế |  |
| 3335 | Thuế thu nhập cá nhân | LIABILITY | 333 | 2 | true | C | Thuế |  |
| 3336 | Thuế tài nguyên | LIABILITY | 333 | 2 | true | C | Thuế |  |
| 3337 | Thuế nhà đất, tiền thuê đất | LIABILITY | 333 | 2 | true | C | Thuế |  |
| 3338 | Thuế bảo vệ môi trường và các loại thuế khác | LIABILITY | 333 | 2 | false | C | Thuế |  |
| 3339 | Phí, lệ phí và các khoản phải nộp khác | LIABILITY | 333 | 2 | true | C | Thuế |  |
| 3361 | Phải trả nội bộ về vốn kinh doanh | LIABILITY | 336 | 2 | true | C | Công nợ phải trả |  |
| 3362 | Phải trả nội bộ về chênh lệch tỷ giá | LIABILITY | 336 | 2 | true | C | Công nợ phải trả |  |
| 3363 | Phải trả nội bộ về chi phí đi vay đủ điều kiện được vốn hóa | LIABILITY | 336 | 2 | true | C | Công nợ phải trả |  |
| 3368 | Phải trả nội bộ khác | LIABILITY | 336 | 2 | true | C | Công nợ phải trả |  |
| 3381 | Tài sản thừa chờ giải quyết | LIABILITY | 338 | 2 | true | C | Công nợ phải trả |  |
| 3382 | Kinh phí công đoàn | LIABILITY | 338 | 2 | true | C | Công nợ phải trả |  |
| 3383 | Bảo hiểm xã hội | LIABILITY | 338 | 2 | true | C | Công nợ phải trả |  |
| 3384 | Bảo hiểm y tế | LIABILITY | 338 | 2 | true | C | Công nợ phải trả |  |
| 3386 | Bảo hiểm thất nghiệp | LIABILITY | 338 | 2 | true | C | Công nợ phải trả |  |
| 3387 | Doanh thu chờ phân bổ | LIABILITY | 338 | 2 | true | C | Công nợ phải trả |  |
| 3388 | Phải trả, phải nộp khác | LIABILITY | 338 | 2 | true | C | Công nợ phải trả |  |
| 3411 | Các khoản đi vay | LIABILITY | 341 | 2 | true | C | - |  |
| 3412 | Nợ thuê tài chính | LIABILITY | 341 | 2 | true | C | - |  |
| 3431 | Trái phiếu thường | LIABILITY | 343 | 2 | true | C | - |  |
| 3432 | Trái phiếu chuyển đổi | LIABILITY | 343 | 2 | true | C | - |  |
| 3521 | Dự phòng bảo hành sản phẩm, hàng hóa | LIABILITY | 352 | 2 | true | C | - |  |
| 3522 | Dự phòng bảo hành công trình xây dựng | LIABILITY | 352 | 2 | true | C | - |  |
| 3523 | Dự phòng tái cơ cấu doanh nghiệp | LIABILITY | 352 | 2 | true | C | - |  |
| 3525 | Dự phòng phải trả khác | LIABILITY | 352 | 2 | true | C | - |  — MỚI, chưa có trong dmtk |
| 3531 | Quỹ khen thưởng | LIABILITY | 353 | 2 | true | C | - |  |
| 3532 | Quỹ phúc lợi | LIABILITY | 353 | 2 | true | C | - |  |
| 3533 | Quỹ phúc lợi đã hình thành TSCĐ | LIABILITY | 353 | 2 | true | C | - |  |
| 3534 | Quỹ thưởng ban quản lý điều hành công ty | LIABILITY | 353 | 2 | true | C | - |  |
| 3561 | Quỹ phát triển khoa học và công nghệ | EQUITY | 356 | 2 | true | C | - |  |
| 3562 | Quỹ phát triển khoa học và công nghệ đã hình thành tài sản | EQUITY | 356 | 2 | true | C | - |  |
| 4111 | Vốn góp của chủ sở hữu | EQUITY | 411 | 2 | false | C | Vốn chủ sở hữu |  |
| 4112 | Thặng dư vốn | EQUITY | 411 | 2 | true | C | Vốn chủ sở hữu |  |
| 4113 | Quyền chọn chuyển đổi trái phiếu | EQUITY | 411 | 2 | true | C | Vốn chủ sở hữu |  |
| 4118 | Vốn khác | EQUITY | 411 | 2 | true | C | Vốn chủ sở hữu |  |
| 4211 | Lợi nhuận sau thuế chưa phân phối lũy kế đến cuối năm trước | EQUITY | 421 | 2 | true | C | Vốn chủ sở hữu |  |
| 4212 | Lợi nhuận sau thuế chưa phân phối năm nay | EQUITY | 421 | 2 | true | C | Vốn chủ sở hữu |  |
| 6231 | Chi phí nhân công | EXPENSE | 623 | 2 | true | D | Chi phí/Sản xuất |  |
| 6232 | Chi phí vật liệu | EXPENSE | 623 | 2 | true | D | Chi phí/Sản xuất |  |
| 6233 | Chi phí dụng cụ sản xuất | EXPENSE | 623 | 2 | true | D | Chi phí/Sản xuất |  |
| 6234 | Chi phí khấu hao máy thi công | EXPENSE | 623 | 2 | true | D | Chi phí/Sản xuất |  |
| 6237 | Chi phí dịch vụ mua ngoài | EXPENSE | 623 | 2 | true | D | Chi phí/Sản xuất |  |
| 6238 | Chi phí bằng tiền khác | EXPENSE | 623 | 2 | true | D | Chi phí/Sản xuất |  |
| 6271 | Chi phí nhân viên phân xưởng | EXPENSE | 627 | 2 | true | D | Chi phí/Sản xuất |  |
| 6272 | Chi phí vật liệu | EXPENSE | 627 | 2 | true | D | Chi phí/Sản xuất |  |
| 6273 | Chi phí dụng cụ sản xuất | EXPENSE | 627 | 2 | true | D | Chi phí/Sản xuất |  |
| 6274 | Chi phí khấu hao TSCĐ | EXPENSE | 627 | 2 | true | D | Chi phí/Sản xuất |  |
| 6275 | Thuế, phí, lệ phí | EXPENSE | 627 | 2 | true | D | Chi phí/Sản xuất |  — MỚI, chưa có trong dmtk |
| 6277 | Chi phí dịch vụ mua ngoài | EXPENSE | 627 | 2 | true | D | Chi phí/Sản xuất |  |
| 6278 | Chi phí bằng tiền khác | EXPENSE | 627 | 2 | true | D | Chi phí/Sản xuất |  |
| 6411 | Chi phí nhân viên | EXPENSE | 641 | 2 | true | D | Chi phí/Sản xuất |  |
| 6412 | Chi phí vật liệu, bao bì | EXPENSE | 641 | 2 | true | D | Chi phí/Sản xuất |  |
| 6413 | Chi phí dụng cụ, đồ dùng | EXPENSE | 641 | 2 | true | D | Chi phí/Sản xuất |  |
| 6414 | Chi phí khấu hao TSCĐ | EXPENSE | 641 | 2 | true | D | Chi phí/Sản xuất |  |
| 6415 | Thuế, phí, lệ phí | EXPENSE | 641 | 2 | true | D | Chi phí/Sản xuất |  |
| 6417 | Chi phí dịch vụ mua ngoài | EXPENSE | 641 | 2 | true | D | Chi phí/Sản xuất |  |
| 6418 | Chi phí bằng tiền khác | EXPENSE | 641 | 2 | true | D | Chi phí/Sản xuất |  |
| 6421 | Chi phí nhân viên quản lý | EXPENSE | 642 | 2 | true | D | Chi phí/Sản xuất |  |
| 6422 | Chi phí vật liệu quản lý | EXPENSE | 642 | 2 | true | D | Chi phí/Sản xuất |  |
| 6423 | Chi phí đồ dùng văn phòng | EXPENSE | 642 | 2 | true | D | Chi phí/Sản xuất |  |
| 6424 | Chi phí khấu hao TSCĐ | EXPENSE | 642 | 2 | true | D | Chi phí/Sản xuất |  |
| 6425 | Thuế, phí, lệ phí | EXPENSE | 642 | 2 | true | D | Chi phí/Sản xuất |  |
| 6426 | Chi phí dự phòng | EXPENSE | 642 | 2 | true | D | Chi phí/Sản xuất |  |
| 6427 | Chi phí dịch vụ mua ngoài | EXPENSE | 642 | 2 | true | D | Chi phí/Sản xuất |  |
| 6428 | Chi phí bằng tiền khác | EXPENSE | 642 | 2 | true | D | Chi phí/Sản xuất |  |
| 8211 | Chi phí thuế TNDN hiện hành | EXPENSE | 821 | 2 | false | D | - |  |
| 8212 | Chi phí thuế TNDN hoãn lại | EXPENSE | 821 | 2 | true | D | - |  |
| 21511 | Súc vật nuôi cho sản phẩm định kỳ chưa đạt đến giai đoạn trưởng thành | ASSET | 2151 | 3 | true | D | Tài sản cố định |  — MỚI, chưa có trong dmtk |
| 21512 | Súc vật nuôi cho sản phẩm định kỳ đạt đến giai đoạn trưởng thành | ASSET | 2151 | 3 | false | D | Tài sản cố định |  — MỚI, chưa có trong dmtk |
| 33311 | Thuế GTGT đầu ra | LIABILITY | 3331 | 3 | true | C | Thuế |  |
| 33312 | Thuế GTGT hàng nhập khẩu | LIABILITY | 3331 | 3 | true | C | Thuế |  |
| 33381 | Thuế bảo vệ môi trường | LIABILITY | 3338 | 3 | true | C | Thuế |  |
| 33382 | Các loại thuế khác | LIABILITY | 3338 | 3 | true | C | Thuế |  |
| 41111 | Cổ phiếu phổ thông có quyền biểu quyết | EQUITY | 4111 | 3 | true | C | Vốn chủ sở hữu |  |
| 41112 | Cổ phiếu ưu đãi | EQUITY | 4111 | 3 | true | C | Vốn chủ sở hữu |  |
| 82111 | Chi phí thuế TNDN hiện hành theo Luật Thuế TNDN | EXPENSE | 8211 | 3 | true | D | - |  — MỚI, chưa có trong dmtk |
| 82112 | Chi phí thuế TNDN bổ sung theo Thuế tối thiểu toàn cầu | EXPENSE | 8211 | 3 | true | D | - |  — MỚI, chưa có trong dmtk |
| 215121 | Nguyên giá | ASSET | 21512 | 4 | true | D | Tài sản cố định |  — MỚI, chưa có trong dmtk |
| 215122 | Giá trị khấu hao lũy kế | ASSET (contra) | 21512 | 4 | true | C | Tài sản cố định |  — MỚI, chưa có trong dmtk |
