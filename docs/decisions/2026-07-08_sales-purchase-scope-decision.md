# Quyết định: Phạm vi nghiệp vụ cho 5 chức năng Mua/Bán hàng (đóng NEEDS_CLARIFICATION)

**Ngày:** 2026-07-08
**Người quyết định:** Người phụ trách nghiệp vụ (Business Owner)
**Cơ chế phê duyệt:** Văn bản quyết định trực tiếp, trả lời đầy đủ tài liệu tổng hợp câu hỏi
[SALES-PURCHASE-CLARIFICATION.md](file:///f:/MiniERP/docs/project-audit/acceptance/SALES-PURCHASE-CLARIFICATION.md)
(2026-07-08) — đóng toàn bộ 5 mục `NEEDS_CLARIFICATION` trong
[11-blueprint-granular-status.md](file:///f:/MiniERP/docs/project-audit/11-blueprint-granular-status.md).

> Tài liệu này ghi nguyên văn nội dung quyết định của người phụ trách nghiệp vụ, được coi là **phạm vi
> nghiệp vụ chính thức** để lập ticket kỹ thuật và tiêu chí nghiệm thu. Không diễn giải lại — chỉ thêm
> phần "Ảnh hưởng kỹ thuật" ở cuối mỗi mục để đối chiếu với schema/kiến trúc hiện có trước khi lập ticket.

---

## Mục tiêu

Đóng toàn bộ trạng thái `NEEDS_CLARIFICATION`, đồng thời bảo đảm hệ thống vận hành ổn định, không phát
sinh sửa trực tiếp chứng từ đã ghi sổ và không làm sai lệch tồn kho, công nợ, doanh thu, thuế GTGT.

---

## 1. Đề nghị mua hàng

### Quyết định

**Chưa triển khai chức năng Đề nghị mua hàng trong giai đoạn hiện tại.**

Chuyển trạng thái: `NEEDS_CLARIFICATION` → `DEFERRED_BY_BUSINESS_DECISION`.

### Lý do

Đề nghị mua hàng là quy trình quản trị nội bộ, không phải nghiệp vụ bắt buộc để hệ thống mua hàng, kho
và kế toán hoạt động. Bổ sung ngay quy trình nhiều cấp duyệt khi PO chưa chuẩn hóa sẽ làm tăng độ phức
tạp, tạo thêm trạng thái chứng từ, dễ xung đột quyền duyệt, không cải thiện trực tiếp tính đúng đắn của
số liệu kế toán.

### Phạm vi tương lai (khi triển khai)

Bản tối thiểu: 1 cấp phê duyệt; không phát sinh bút toán; không thay đổi tồn kho; không tự tạo hóa đơn;
chỉ chuyển thành đơn mua hàng sau khi duyệt.

Luồng trạng thái: `DRAFT → SUBMITTED → APPROVED / REJECTED → CONVERTED / CANCELLED`

Không triển khai nhiều cấp duyệt, hạn mức ngân sách hoặc duyệt song song trong phiên bản đầu.

### Ảnh hưởng kỹ thuật

Không có — không tạo bảng/migration/code nào ở giai đoạn này. Giữ nguyên hiện trạng (0 mã nguồn) cho tới
khi có quyết định triển khai riêng.

---

## 2. Hóa đơn mua hàng tối thiểu

### Quyết định

**Triển khai.** Không cần giống hoàn toàn hóa đơn bán hàng, nhưng phải có cùng nguyên tắc cốt lõi: có
trạng thái chứng từ; có dòng hàng hóa hoặc chi phí; có thuế GTGT đầu vào; có công nợ nhà cung cấp; ghi
sổ qua `PostingEngine`; không sửa trực tiếp sau khi đã ghi sổ.

### Mã chứng từ

**`HDM1` — Hóa đơn mua hàng** (mã mới, KHÔNG dùng `PN1`/`PNC`).

Lý do: `PN1` dễ hiểu nhầm là phiếu nhập kho; `PNC` chưa rõ ý nghĩa nghiệp vụ; mã legacy dù chưa có dữ
liệu vẫn có thể tồn tại trong điều kiện/báo cáo/quy tắc cũ; mã mới tránh nhầm lẫn giữa hóa đơn và phiếu
kho. `PN1`/`PNC` **giữ nguyên, không xóa, không tái sử dụng** giai đoạn này.

### Phạm vi tối thiểu

Header: nhà cung cấp, số hóa đơn NCC, ngày hóa đơn, ngày hạch toán, hạn thanh toán, loại tiền/tỷ giá
(nếu có), kho nhận hàng, dự án/bộ phận (nếu có).

Dòng chi tiết: hàng hóa/dịch vụ/chi phí, số lượng, đơn giá, thuế suất GTGT, tiền thuế GTGT, TK hàng
hóa/chi phí, TK công nợ/thanh toán. Hai loại dòng: `STOCK` (nhập kho) và `EXPENSE_SERVICE` (không nhập
kho).

### Nguyên tắc liên kết kho

- Đã liên kết phiếu nhập → không tạo thêm chuyển động kho.
- Có dòng tồn kho nhưng chưa có phiếu nhập → hệ thống tạo đúng 1 phiếu nhập trong cùng giao dịch.
- Không tạo 2 lần tồn kho từ cùng 1 hóa đơn.
- Mỗi dòng hóa đơn lưu liên kết đến dòng phiếu nhập tương ứng.

### Trạng thái

`DRAFT → CONFIRMED → POSTED → REVERSED` (+ `CANCELLED`, chỉ khi chưa ghi sổ).

### Nguyên tắc ghi sổ

`DRAFT`/`CONFIRMED` không đổi sổ cái; chỉ `POSTED` phát sinh bút toán; không sửa số tiền/TK/thuế/NCC/dòng
hàng sau `POSTED`; mọi sửa đổi sau ghi sổ phải đảo bút toán + lập chứng từ mới; không ghi sổ vào kỳ khóa.

### Ảnh hưởng kỹ thuật (đối chiếu hiện trạng — chưa lập ticket, chỉ ghi nhận)

- **Phụ thuộc chưa tồn tại**: "Nguyên tắc liên kết kho" giả định có khái niệm "phiếu nhập" và "kho nhận
  hàng" — hiện **không có bảng nhập kho/tồn kho nào trong hệ thống** (xác nhận qua
  `SALES-PURCHASE-CLARIFICATION.md` mục 2 và `purchase-cycle.md`: `ph71`/`ct71` = 0 dòng, không có
  `goods_receipts`). Dòng `STOCK` do đó cần một bảng nhập kho tối thiểu MỚI đi kèm (không phải chỉ hóa
  đơn) — phạm vi lớn hơn "mirror SALES-INV-T01" (vốn không có khái niệm kho). Cần làm rõ ở bước lập
  ticket kỹ thuật: bảng nhập kho tối thiểu này có tính tồn kho/giá vốn không, hay chỉ là bản ghi liên
  kết không có logic tồn kho thật (đợi Blueprint Kho đầy đủ)?
- Mã `HDM1`: cần xác nhận **không trùng** với mã đã có trong `dmct` trước khi thêm — sẽ kiểm tra khi lập
  migration.
- Kế thừa hạ tầng: `PostingEngine.postEvent`, `posting_rules`, `checkDateLocked`, `validateDetailAccount`
  — đúng mẫu `SALES-INV-T01`.

---

## 3. Báo giá bán hàng

### Quyết định

**Thiết kế theo từng dòng hàng hóa/dịch vụ** — không dùng mô hình chỉ nhập 1 tổng giá trị chung.

### Quy tắc dòng báo giá

Mỗi dòng: mã hàng (nếu có), tên hàng/nội dung dịch vụ, đơn vị tính, số lượng, đơn giá, chiết khấu, thuế
suất tham khảo, thành tiền, ghi chú. Cho phép dòng KHÔNG có mã hàng (dịch vụ, hàng đặt riêng, báo giá
tổng quát, hàng chưa có trong danh mục) — hệ thống vẫn hỗ trợ báo giá tổng quát mà không cần loại báo
giá riêng.

### Trạng thái

`DRAFT → SENT → ACCEPTED / REJECTED / EXPIRED → CONVERTED`

### Nguyên tắc kế toán

Không phát sinh bút toán; không đổi tồn kho; không ghi doanh thu; không ghi công nợ; không giữ hàng
trong kho ở phiên bản đầu.

### Chuyển đổi chứng từ

Khi chuyển thành đơn bán/hóa đơn bán: sao chép thành snapshot mới (không liên kết động); lưu liên kết
nguồn để truy vết; không cho chuyển đổi trùng nhiều lần ngoài chủ ý người dùng.

### Ảnh hưởng kỹ thuật

- Dòng báo giá có "mã hàng nếu có" — xác nhận **không có bảng danh mục hàng hóa nào tồn tại** (đã xác
  nhận trong `SALES-PURCHASE-CLARIFICATION.md` mục 3). Trường "mã hàng" trong dòng báo giá do đó phải là
  trường TỰ DO (text, không FK) khi triển khai, đúng như nguyên tắc "không tự tạo bảng khi chưa có tài
  liệu" — nhất quán với việc chưa có master data hàng hóa chính thức.
- Không hạch toán → không cần `PostingEngine`/`posting_rules` — bảng độc lập hoàn toàn.

---

## 4. Giảm giá sau bán

### Quyết định

**Cho phép giảm giá hóa đơn đã ghi sổ, tuyệt đối không sửa trực tiếp hóa đơn gốc.**

- Hóa đơn **chưa ghi sổ**: sửa trực tiếp, tính lại tiền hàng/thuế, không cần chứng từ điều chỉnh riêng.
- Hóa đơn **đã ghi sổ**: lập chứng từ giảm giá/hóa đơn điều chỉnh riêng, liên kết hóa đơn gốc, không mở
  khóa/sửa số liệu hóa đơn gốc, không xóa bút toán gốc.

Căn cứ: quy định hóa đơn hiện hành yêu cầu chiết khấu thương mại phải thể hiện trên hóa đơn; hướng dẫn
thuế 2026 xác định chiết khấu thương mại cuối kỳ xử lý bằng hóa đơn điều chỉnh, bên bán/bên mua điều
chỉnh doanh thu và thuế GTGT tại kỳ lập hóa đơn điều chỉnh.

### Thuế GTGT

**Phải điều chỉnh lại thuế GTGT** — giảm doanh thu chưa thuế + giảm thuế GTGT đầu ra tương ứng; tính
riêng theo từng dòng và từng thuế suất; **không** dùng tỷ lệ thuế bình quân cho cả chứng từ; lưu thuế
suất của giao dịch gốc trên từng dòng điều chỉnh. Với chiết khấu của hàng đã bán ở thời điểm thuế suất
8%: hóa đơn điều chỉnh dùng thuế suất tại **thời điểm bán hàng** (không phải thuế suất hiện hành).

### Mã chứng từ

`GGHB1` — Giảm giá hàng bán (mã mới).

### Trạng thái

`DRAFT → CONFIRMED → POSTED → REVERSED`

### Hạch toán (bên bán, theo TT133)

Nợ 511 (doanh thu giảm, chưa thuế) + Nợ 3331 (thuế GTGT giảm) / Có 131, 111 hoặc 112 (tổng tiền giảm).
Không sửa bút toán doanh thu ban đầu.

### Ràng buộc bắt buộc

Tổng giảm không vượt giá trị còn có thể giảm của hóa đơn gốc; 1 dòng không giảm vượt số lượng/giá trị đã
bán; không điều chỉnh vào kỳ đã khóa; chứng từ điều chỉnh lưu hóa đơn gốc + dòng gốc + lý do; nếu liên
quan nhiều hóa đơn phải có bảng phân bổ đến từng hóa đơn/thuế suất; đảo chứng từ giảm giá qua
`PostingEngine`.

### Ảnh hưởng kỹ thuật

- Hiện `sales_invoices` (SALES-INV-T01) là **header-only, không có dòng chi tiết theo mặt hàng** (xác
  nhận migration 016). Quyết định này yêu cầu giảm giá "tính riêng theo từng dòng và từng thuế suất" —
  nghĩa là chứng từ giảm giá `GGHB1` cần có dòng chi tiết RIÊNG (không phụ thuộc `sales_invoices` phải
  có dòng chi tiết trước — chứng từ điều chỉnh có thể tự có N dòng, mỗi dòng ghi 1 mức thuế suất, tham
  chiếu tới hóa đơn gốc qua `sales_invoice_id`, không bắt buộc hóa đơn gốc phải tách dòng).
- Cần 1 sự kiện `posting_rules` mới (`SALES_DISCOUNT_POST` — tên tạm) khác `SALES_INV_POST`.
- "Giá trị còn có thể giảm" đòi hỏi tính lũy kế các lần giảm giá trước đó của cùng hóa đơn — cần trường
  theo dõi số tiền đã giảm lũy kế trên hóa đơn gốc hoặc tính động từ tổng các `GGHB1` đã `POSTED` liên
  kết tới hóa đơn đó.

---

## 5. Phân bổ chi phí mua hàng

### Quyết định

**Chi phí mua hàng phải phân bổ đến từng lần nhập, mặt hàng và lô hàng liên quan** (KHÔNG phân bổ chung
theo kỳ/bộ phận rồi ghi thẳng chi phí, nếu khoản đó trực tiếp hình thành giá trị hàng nhập kho).

Căn cứ: nguyên tắc kế toán hàng tồn kho yêu cầu theo dõi đồng thời giá trị và hiện vật theo từng loại
hàng/địa điểm quản lý, bảo đảm số liệu chi tiết khớp sổ tổng hợp.

### Phân loại chi phí

- **Nhóm 1 — cộng vào giá hàng nhập**: vận chuyển, bốc xếp, bảo hiểm hàng, kiểm định, làm hàng, chi phí
  trực tiếp theo lô, thuế/phí không hoàn lại. Phải gắn với: phiếu nhập, lô hàng, mặt hàng, số lượng nhập.
- **Nhóm 2 — chi phí kỳ/bộ phận**: hành chính, phòng mua hàng, thuê văn phòng, bán hàng, quản lý chung,
  chi phí không xác định được lô hàng cụ thể. Ghi thẳng chi phí kỳ/bộ phận, KHÔNG cộng vào giá vốn tồn
  kho.

### Tiêu thức phân bổ

Hỗ trợ: theo giá trị hàng nhập, theo số lượng, theo khối lượng, theo thể tích, phân bổ thủ công. **Mặc
định: theo giá trị hàng nhập chưa có thuế.**

### Quy tắc làm tròn

Tổng tiền phân bổ = đúng tổng chi phí (không chênh lệch); phần dư làm tròn cộng vào dòng có giá trị phân
bổ lớn nhất; lưu cả tỷ lệ và số tiền phân bổ thực tế.

### Chi phí phát sinh muộn

- Hàng còn toàn bộ trong kho → điều chỉnh tăng giá trị hàng tồn kho.
- Hàng đã bán một phần → phần còn kho điều chỉnh TK 156, phần đã bán điều chỉnh TK 632.
- Hàng đã bán hết → toàn bộ điều chỉnh vào TK 632.

Không sửa trực tiếp đơn giá lịch sử của chứng từ đã ghi sổ — lập chứng từ phân bổ chi phí riêng, liên
kết phiếu nhập gốc.

### Mã chứng từ

`PBCTMH1` — Phân bổ chi phí mua hàng (mã mới).

### Trạng thái

`DRAFT → CALCULATED → POSTED → REVERSED`

### Ràng buộc

Không phân bổ cho phiếu nhập đã hủy; không phân bổ vượt tổng chi phí; không ghi sổ vào kỳ khóa; chạy lại
tính toán không tạo phân bổ trùng; ghi sổ có tính idempotent; đảo chứng từ phải hoàn nguyên đúng phần tồn
kho/giá vốn đã điều chỉnh.

### Ảnh hưởng kỹ thuật

- **Phụ thuộc trực tiếp vào mục 2** (Hóa đơn mua hàng tối thiểu) và khái niệm "phiếu nhập"/"lô hàng"/
  "mặt hàng" — các khái niệm này **hiện chưa tồn tại trong hệ thống** (không có bảng nhập kho, không có
  danh mục hàng hóa/lô hàng). Phân loại Nhóm 1 (cộng vào giá hàng nhập) do đó **không thể triển khai độc
  lập trước mục 2** — phải có bảng nhập kho tối thiểu (từ mục 2) và tối thiểu 1 khái niệm "mặt hàng"
  (dù chỉ là trường tự do, chưa phải danh mục chuẩn hóa) trước khi phân bổ được.
- "Hàng đã bán một phần/hết" (điều chỉnh TK 156/632 theo tỷ lệ đã bán) đòi hỏi theo dõi số lượng tồn của
  từng lô hàng theo thời gian thực — đây là logic giá vốn/tồn kho đầy đủ, vượt xa phạm vi "chỉ phân bổ
  chi phí". Cần làm rõ ở bước lập ticket: có thực sự cần xử lý "hàng đã bán một phần/hết" ngay ở phiên
  bản đầu, hay chỉ xử lý trường hợp "hàng còn toàn bộ trong kho" trước (đơn giản hơn nhiều, không cần
  theo dõi tồn kho theo lô đầy đủ)?
- Không có mã chứng từ legacy hợp lệ được xác nhận — `PNC` bị loại theo quyết định mục 2, nên `PBCTMH1`
  là mã hoàn toàn mới, cần thêm vào `dmct` (không phải bảng do dự án tạo, là bảng danh mục chứng từ
  legacy dùng chung) — cần xác nhận kỹ thuật: có được phép INSERT dòng mới vào `dmct` không, hay bảng
  này chỉ đọc?

---

## 6. Thứ tự triển khai (theo quyết định)

1. Hóa đơn mua hàng tối thiểu
2. Phân bổ chi phí mua hàng
3. Giảm giá sau bán
4. Báo giá bán hàng
5. Đề nghị mua hàng — hoãn triển khai (`DEFERRED_BY_BUSINESS_DECISION`)

**Không triển khai đồng thời cả 4 chức năng kế toán trong 1 ticket.** Mỗi chức năng có ticket, migration,
test và biên bản nghiệm thu riêng.

> **Ghi chú thứ tự (kỹ thuật):** mục "Ảnh hưởng kỹ thuật" ở trên cho thấy mục 5 (Phân bổ chi phí mua
> hàng) phụ thuộc trực tiếp vào bảng nhập kho được tạo ở mục 2 — thứ tự 1→2 theo quyết định đã đúng và
> khả thi về mặt kỹ thuật (không cần thay đổi thứ tự).

## 7. Nguyên tắc kỹ thuật bắt buộc (áp dụng mọi chức năng mới)

1. Chứng từ `POSTED` không sửa/xóa trực tiếp.
2. Ghi sổ/đảo bút toán/hoàn nguyên đi qua `PostingEngine`.
3. Mọi ghi sổ chạy trong database transaction.
4. Mỗi chứng từ chỉ ghi sổ 1 lần.
5. Có idempotency guard chống double-click/retry.
6. Không ghi sổ/điều chỉnh vào kỳ đã khóa.
7. Mọi chứng từ có audit log.
8. Không preload toàn bộ danh mục bằng `limit` cứng.
9. Tìm kiếm/lọc/phân trang thực hiện tại server.
10. Báo cáo dùng tổng số liệu từ backend, không đếm trên trang hiện tại.
11. Mỗi migration có phương án rollback hoặc kiểm tra an toàn dữ liệu.
12. Không tự động sửa dữ liệu legacy trong migration.
13. Có test cho dữ liệu vượt 1 trang phân trang.
14. Có test ghi sổ lặp 2 lần.
15. Có test đảo chứng từ và ghi sổ lại.
16. Có test kỳ đã khóa.
17. Đối chiếu sổ chi tiết với sổ cái sau mỗi nghiệp vụ.

## 8. Cập nhật trạng thái backlog

| Chức năng | Trạng thái mới |
| --- | --- |
| Đề nghị mua hàng | `DEFERRED_BY_BUSINESS_DECISION` |
| Hóa đơn mua hàng tối thiểu | `READY_FOR_IMPLEMENTATION` |
| Báo giá bán hàng | `READY_FOR_IMPLEMENTATION` |
| Giảm giá sau bán | `READY_FOR_IMPLEMENTATION` |
| Phân bổ chi phí mua hàng | `READY_FOR_IMPLEMENTATION` |

Không còn mục nào trong 5 chức năng giữ trạng thái `NEEDS_CLARIFICATION`. Quyết định này là phạm vi
nghiệp vụ chính thức để lập ticket kỹ thuật và tiêu chí nghiệm thu — xem `ACTIVE-BACKLOG.md` cho các
ticket kỹ thuật tương ứng (PUR-INV-MIN-T01, PUR-ALLOC-T01, SALE-DISC-T01, SALE-QUOTE-T01).

## 9. Rollback

Đây là quyết định về **phạm vi nghiệp vụ**, không phải thay đổi kỹ thuật — không có "rollback" theo
nghĩa migration. Nếu cần đảo ngược quyết định (vd đổi lại phạm vi 1 chức năng), cập nhật tài liệu này
bằng 1 quyết định mới, không sửa trực tiếp nội dung đã ghi — giữ lịch sử quyết định đầy đủ (đúng nguyên
tắc audit trail chung của dự án).
