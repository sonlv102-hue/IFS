# Tổng hợp câu hỏi chờ quyết định nghiệp vụ — 5 chức năng NEEDS_CLARIFICATION (Mua/Bán hàng)

**Ngày lập:** 2026-07-08
**Trạng thái:** Chờ quyết định của người phụ trách nghiệp vụ — **chưa triển khai bất kỳ mã nguồn nào**.
**Nguồn gốc:** `docs/project-audit/11-blueprint-granular-status.md` (2026-07-07), mục 5 — 5 chức năng được
đánh giá là *có thể triển khai ngay nếu xác nhận phạm vi, không cần chờ khảo sát toàn bộ nghiệp vụ ngành
dệt-may* (khác với PO/GRN/SO/Kho/Sản xuất — vẫn `BLOCKED_BY_BUSINESS_DECISION`, chờ khảo sát NPL).

> **Lưu ý quan trọng:** Tài liệu này chỉ trình bày hiện trạng, phương án và câu hỏi — **không tự chọn
> phương án, không viết migration, không tạo bảng/route/service nào**. Đúng theo `CLAUDE.md` §5 "Chờ
> duyệt nếu thay đổi schema hoặc dữ liệu" và §6 "Không tự tạo bảng hoặc cột khi chưa có tài liệu đề
> xuất". Mọi số liệu trong tài liệu đã được xác minh trực tiếp trên `MinERP_DEV` (không suy đoán).

---

## 1. PUR-REQ — Đề nghị mua hàng (Purchase Requisition)

### Hành vi hiện tại

**Không tồn tại gì cả.** Xác nhận qua khảo sát trực tiếp:

- Không có mục nào cho "Đề nghị mua" trong `MENU_CONFIG` (`public/navigationConfig.js`).
- Không có controller/service/route nào (`grep` toàn bộ `src/` cho `purchase|đề nghị mua` — 0 kết quả
  liên quan).
- Không có bảng DB nào. Bảng legacy `ph71`/`ct71` (nghi ngờ ban đầu là "đề nghị mua") có **0 dòng** —
  xác nhận trong `docs/project-audit/integration/purchase-cycle.md` (2026-07-05).
- Không có permission code nào dạng `purchase.*` đã seed trong bất kỳ migration nào.

### Yêu cầu hoặc mô tả đã có

Chỉ có ghi nhận trạng thái TODO trong `11-blueprint-granular-status.md` mục 1 và
`purchase-cycle.md` — chưa có đặc tả nghiệp vụ chi tiết nào (không có tài liệu mô tả quy trình duyệt,
biểu mẫu, hay trường dữ liệu cụ thể).

### Nội dung chưa rõ

- **Ma trận phê duyệt**: ai được duyệt đề nghị mua? Có phân theo hạn mức tiền không (vd < 10 triệu tự
  duyệt, > 10 triệu cần cấp trên)? Có phân theo loại chi phí/bộ phận không?
- Đề nghị mua có bắt buộc phải có trước khi lập Đơn mua hàng (PO) không, hay có thể bỏ qua bước này khi
  cần gấp? (Lưu ý: PO hiện vẫn `BLOCKED_BY_BUSINESS_DECISION`, chưa triển khai — nên Đề nghị mua nếu làm
  trước sẽ là một "đầu chuỗi" đứng một mình, chưa có bước kế tiếp để liên kết).
- Có cần workflow nhiều cấp (multi-level approval) hay chỉ 1 cấp duyệt?
- Đề nghị mua có phát sinh bút toán kế toán không, hay thuần túy là workflow nội bộ không qua sổ sách?
  (Nhận định kỹ thuật: bản chất một "đề nghị" — chưa phát sinh nghĩa vụ tài chính — thường KHÔNG hạch
  toán, chỉ khi thành PO/Invoice mới hạch toán; cần xác nhận đúng cách hiểu này).

### Dữ liệu và chứng từ kế toán bị ảnh hưởng

**Không có** — nếu xác nhận đúng như nhận định kỹ thuật ở trên (đề nghị mua không hạch toán), tính năng
này hoàn toàn không đụng tới `ct00`, không qua `PostingEngine`, không có migration nào tác động dữ liệu
kế toán hiện có. Chỉ tạo bảng mới hoàn toàn độc lập.

### Phương án xử lý khả thi

**Phương án A — Workflow đơn giản 1 cấp duyệt (mirror UNC state machine)**

Tái sử dụng pattern trạng thái đã có trong `uncService.js` (`draft → pending → approved` — bớt 3 trạng
thái `sent/paid/posted` vì đề nghị mua không qua thanh toán/ghi sổ). Bảng mới `purchase_requisitions`
độc lập, không FK vật lý ra bảng khác (đúng quy ước hiện tại của dự án).

- *Ưu điểm:* tái dùng pattern đã kiểm chứng (UNC đã chạy ổn định), triển khai nhanh, rủi ro thấp.
- *Nhược điểm:* chỉ 1 cấp duyệt — nếu thực tế cần nhiều cấp theo hạn mức, phải làm lại từ đầu.
- *Rủi ro:* nếu ma trận phê duyệt thực tế phức tạp hơn giả định, phương án này không đủ dùng.

**Phương án B — Workflow nhiều cấp theo hạn mức tiền**

Thêm bảng cấu hình `approval_matrix` (vai trò, hạn mức, thứ tự duyệt), đề nghị mua đi qua nhiều bước
duyệt tùy giá trị.

- *Ưu điểm:* đúng thực tế doanh nghiệp có kiểm soát chi tiêu theo cấp bậc, mở rộng được cho các workflow
  duyệt khác sau này (không chỉ mua hàng).
- *Nhược điểm:* phức tạp hơn nhiều — cần thiết kế bảng cấu hình, logic xác định "ai duyệt tiếp theo",
  UI quản trị ma trận duyệt. Độ phức tạp tăng đáng kể so với Phương án A.
- *Rủi ro:* dễ rơi vào tình trạng "thiết kế thừa" (over-engineering) nếu thực tế doanh nghiệp chỉ cần 1
  cấp duyệt đơn giản.

**Phương án C — Chưa làm, gộp vào khi khảo sát PO**

Vì Đơn mua hàng (PO) — bước kế tiếp — vẫn đang `BLOCKED_BY_BUSINESS_DECISION` chờ khảo sát NPL, có thể
trì hoãn Đề nghị mua luôn để thiết kế đồng bộ cùng lúc với PO, tránh phải sửa lại khi khảo sát PO xong.

- *Ưu điểm:* tránh làm 2 lần, đảm bảo Đề nghị mua và PO liên kết chặt chẽ ngay từ đầu.
- *Nhược điểm:* không giải quyết được nhu cầu kiểm soát duyệt chi mua hàng trong thời gian chờ khảo sát
  NPL (có thể kéo dài).
- *Rủi ro:* nếu khảo sát PO kéo dài, nhu cầu kiểm soát duyệt mua hàng vẫn bị bỏ trống.

### Phương án kỹ thuật đề xuất

**Phương án A** (workflow đơn giản 1 cấp), với điều kiện: phải xác nhận rõ có đúng 1 cấp duyệt trước khi
code — nếu không chắc, nên chọn Phương án C (gộp vào khảo sát PO) thay vì đoán một ma trận duyệt phức
tạp không có căn cứ.

### Câu hỏi cần người phụ trách nghiệp vụ xác nhận

1. Đề nghị mua hàng có cần ngay bây giờ, hay có thể chờ đến khi khảo sát PO/NPL xong (Phương án C)?
2. Nếu cần ngay: có đúng 1 cấp duyệt không, hay cần phân theo hạn mức tiền (nhiều cấp)?
3. Đề nghị mua có bắt buộc để tạo PO sau này không, hay độc lập, không ràng buộc?
4. Xác nhận: đề nghị mua KHÔNG phát sinh bút toán kế toán (đúng/sai)?

### Tiêu chí nghiệm thu dự kiến (sau khi có quyết định)

- Tạo/sửa/xóa đề nghị mua ở trạng thái `draft`.
- Chuyển trạng thái đúng theo ma trận đã chốt (1 cấp hoặc nhiều cấp).
- Không cho sửa sau khi đã `approved`.
- Phân quyền đúng theo permission mới (`purchase_requisition.view`/`.manage`/`.approve`).
- Test tự động theo mẫu `testBankUncWorkflow.js` (tạo → duyệt → xác nhận trạng thái từng bước).

---

## 2. PUR-INV-MIN — Hóa đơn mua hàng (phạm vi tối thiểu, mirror SALES-INV-T01)

### Hành vi hiện tại

**Không tồn tại bảng/service/controller thật nào.** Chỉ có 1 menu placeholder:
`{ id: 'ap-invoice', label: 'Hóa đơn mua hàng cần hạch toán', permission: 'reports.view' }`
(`public/navigationConfig.js:116`) — gắn với permission chung `reports.view`, không có backend riêng.
Bảng legacy `cthhd` có 60,611 dòng nhưng cấu trúc (`ma_qs`, `so_luong`, không có khách hàng/tiền/thuế)
**không phải** dữ liệu hóa đơn mua — đã xác nhận không dùng được (giống kết luận đã áp dụng cho hóa đơn
bán ở `docs/decisions/2026-07-07_sales-invoice-minimal-scope.md`).

Hiện tại, kế toán xử lý hóa đơn mua thủ công qua PK1 (Phiếu kế toán): Nợ 152/153/133 — Có 331 (theo
`purchase-cycle.md` mục "Workaround hiện tại") — không có validation nghiệp vụ, không kiểm soát trùng.

### Yêu cầu hoặc mô tả đã có

Đây là **đối xứng của SALES-INV-T01** đã DONE (`docs/decisions/2026-07-07_sales-invoice-minimal-scope.md`)
— cùng một dạng nhu cầu vận hành cấp bách (đã phát sinh hóa đơn mua thật cần hạch toán) mà không cần chờ
Blueprint Mua hàng đầy đủ (PO/GRN/3-way-match).

**Bằng chứng hỗ trợ trực tiếp — tìm thấy khi chuẩn bị tài liệu này**: giống hệt cách `HD1` được xác nhận
"chưa từng phát sinh trong `ct00`" rồi tái sử dụng cho hóa đơn bán, mã chứng từ legacy `dmct` có dòng
**`PN1` = "Mua dịch vụ và ts, cc"** — đã xác nhận qua truy vấn trực tiếp: **0 dòng** trong `ct00` (chưa
từng phát sinh thật). Đây là ứng viên mã chứng từ hợp lệ cho hóa đơn mua, theo đúng nguyên tắc đã dùng
cho `HD1` (tái sử dụng mã có sẵn, không suy đoán mã mới).

### Nội dung chưa rõ

- Phạm vi tối thiểu có áp dụng ĐÚNG như SALES-INV-T01 không: header-only (số hóa đơn, ngày, nhà cung
  cấp, tiền hàng, thuế GTGT đầu vào, TK Nợ hàng/chi phí do kế toán chọn, TK Có 331, TK Nợ thuế 133x),
  không có GRN/3-way-match, hạch toán tự động khi xác nhận?
- Thuế GTGT đầu vào (TK 133x) có cần tách riêng theo từng loại (133111 hàng hóa dịch vụ, 1332 TSCĐ...)
  hay để kế toán tự chọn TK con như đã làm với hóa đơn bán (không hard-code)?
- Có cần liên kết với UNC khi thanh toán không? (`purchase-cycle.md` đã ghi nhận vấn đề PUR-03: "UNC
  tham chiếu hóa đơn bằng text, không link bảng thật" — nếu làm hóa đơn mua thật, có nên sửa luôn UNC
  để link bảng mới, hay giữ nguyên tham chiếu text như hiện tại, để trong phạm vi ticket sau?)

### Dữ liệu và chứng từ kế toán bị ảnh hưởng

- Bảng mới hoàn toàn: `purchase_invoices` (độc lập, không sửa bảng cũ — đúng mẫu `sales_invoices`).
- 1 dòng `posting_rules` mới (event tạm gọi `PURCHASE_INV_POST`), dùng mã chứng từ `PN1` (đã xác nhận
  chưa phát sinh, xem trên).
- Bút toán dự kiến: Nợ TK hàng/chi phí (do kế toán chọn, vd 152x/153x/64x) + Nợ TK thuế GTGT đầu vào
  (133x, nếu có) / Có 331x (phải trả người bán, TK con do kế toán chọn).
- **Không ảnh hưởng** dữ liệu `ct00`/`dmkh`/`dmtk` hiện có — hoàn toàn cộng thêm (additive), giống hệt
  cách SALES-INV-T01 đã triển khai an toàn.

### Phương án xử lý khả thi

**Phương án A — Mirror chính xác SALES-INV-T01 (đối xứng hoàn toàn)**

Header-only, vòng đời `draft → confirmed → posted`/`cancelled`, hạch toán qua `PostingEngine` khi xác
nhận, dùng mã `PN1`.

- *Ưu điểm:* đã có mẫu code chạy ổn định (SALES-INV-T01), tái sử dụng gần như toàn bộ pattern (component
  `createAsyncSearchSelect` cho NCC, validation, Exception Center), rủi ro thấp nhất, thời gian triển
  khai ngắn nhất.
- *Nhược điểm:* không giải quyết vấn đề PUR-03 (UNC vẫn tham chiếu text, không link bảng hóa đơn mua
  mới) — để lại nợ kỹ thuật tương tự bên bán hàng.
- *Rủi ro:* thấp — đây là phương án đã kiểm chứng.

**Phương án B — Như A, nhưng thêm liên kết UNC ↔ hóa đơn mua (giải quyết luôn PUR-03)**

Mở rộng bảng `bank_payment_order_refs` (đã có cho UNC) để có thể tham chiếu `purchase_invoices.id`
thật thay vì chỉ text tự do.

- *Ưu điểm:* giải quyết dứt điểm rủi ro trùng thanh toán đã ghi nhận trong `purchase-cycle.md` (PUR-03).
- *Nhược điểm:* phạm vi rộng hơn, đụng vào module UNC đang hoạt động ổn định (rủi ro hồi quy) — cần
  test kỹ cả 2 phía.
- *Rủi ro:* trung bình — sửa vào module đang chạy tốt (UNC) có rủi ro hồi quy nếu không test đầy đủ.

**Phương án C — Chờ khảo sát NPL, không làm phạm vi tối thiểu**

Không tách riêng "hóa đơn mua tối thiểu" — chờ khảo sát nghiệp vụ NPL xong rồi thiết kế trọn gói cùng
PO/GRN.

- *Ưu điểm:* tránh thiết kế 2 lần nếu hóa đơn mua thật ra cần gắn chặt với GRN (3-way-match) mà doanh
  nghiệp yêu cầu sau này.
- *Nhược điểm:* không đáp ứng nhu cầu vận hành cấp bách hiện tại (nếu có hóa đơn mua thật cần hạch toán
  ngay, như trường hợp đã xảy ra với hóa đơn bán dẫn tới SALES-INV-T01).
- *Rủi ro:* nếu nhu cầu cấp bách thực sự tồn tại (giống hóa đơn bán), trì hoãn sẽ để kế toán tiếp tục
  dùng PK1 thủ công, không kiểm soát được.

### Phương án kỹ thuật đề xuất

**Phương án A** — mirror chính xác SALES-INV-T01. Lý do: đây là phương án rủi ro thấp nhất, có tiền lệ
đã duyệt và chạy ổn định, và **không loại trừ** khả năng làm Phương án B sau này như một ticket riêng
(liên kết UNC) mà không cần thiết kế lại từ đầu.

### Câu hỏi cần người phụ trách nghiệp vụ xác nhận

1. Có đúng là cần "phạm vi tối thiểu" giống hệt hóa đơn bán (không GRN/3-way-match) hay không? Hay thực
   tế mua hàng luôn có phiếu nhập kho đi kèm nên bắt buộc phải chờ khảo sát Kho?
2. Xác nhận dùng mã chứng từ `PN1` (đã kiểm tra: chưa từng phát sinh, tên gọi sẵn có "Mua dịch vụ và
   ts, cc" phù hợp về nghĩa)?
3. Có cần giải quyết luôn liên kết UNC↔hóa đơn mua (Phương án B) trong đợt này, hay để lại ticket sau?
4. TK thuế GTGT đầu vào có cần validate là TK con của 133 không, hay để tự do như TK Nợ hàng/chi phí?

### Tiêu chí nghiệm thu dự kiến (sau khi có quyết định)

- Tạo/sửa/hủy hóa đơn mua ở trạng thái `draft`.
- Xác nhận (`confirm`) tự động hạch toán qua `PostingEngine`, lỗi hạch toán hiện trong Exception Center
  (đúng mẫu `salesInvoiceService.confirmInvoice()`).
- Bút toán cân đối, đúng TK do kế toán chọn, không hard-code TK con.
- Kiểm tra khóa kỳ trước khi hạch toán.
- Phân quyền `purchase_invoice.view`/`.manage`.
- Test tự động theo mẫu `testSalesInvoice.js` (tạo → xác nhận → auto-post → verify ct00 → hủy ghi sổ →
  hủy hóa đơn).

---

## 3. SALE-QUOTE — Báo giá bán hàng (Sales Quotation)

### Hành vi hiện tại

**Không tồn tại gì cả.** Xác nhận: 0 kết quả cho `quotation|báo giá|baogia` trong toàn bộ `src/` và
`public/`. Chỉ xuất hiện trong các tài liệu kế hoạch/khảo sát (không phải code).

### Yêu cầu hoặc mô tả đã có

Chỉ có ghi nhận `NEEDS_CLARIFICATION` trong `11-blueprint-granular-status.md` mục 2, với ghi chú "không
phụ thuộc master data ngành may nếu chỉ lưu văn bản báo giá tổng quát".

### Nội dung chưa rõ

- **Mức chi tiết báo giá**: chỉ là văn bản báo giá tổng quát (số tiền, mô tả tự do), hay cần trích dẫn
  theo mã hàng/số lượng/đơn giá từng dòng — nếu cần từng dòng theo mã hàng, sẽ đụng tới master data
  hàng hóa (chưa tồn tại, thuộc phạm vi Kho — đang `BLOCKED_BY_BUSINESS_DECISION`)?
- Báo giá có cần vòng đời duyệt (draft → sent → accepted/rejected/expired) không, hay chỉ lưu trữ đơn
  giản?
- Báo giá có tự động chuyển thành Đơn bán hàng (SO) khi khách hàng chấp nhận không? (SO hiện đang
  `BLOCKED_BY_BUSINESS_DECISION` — nếu báo giá phải liên kết SO, sẽ bị chặn theo SO).
- Báo giá có hạn sử dụng (ngày hết hạn) không?

### Dữ liệu và chứng từ kế toán bị ảnh hưởng

**Không có** — báo giá về bản chất không phát sinh nghĩa vụ tài chính, không hạch toán, không qua
`PostingEngine`, không đụng `ct00`. Chỉ là tài liệu/văn bản lưu trữ nội bộ.

### Phương án xử lý khả thi

**Phương án A — Văn bản báo giá tổng quát (header-only, không trích dẫn mã hàng)**

Bảng `sales_quotations` độc lập: khách hàng, ngày báo giá, ngày hết hạn, tổng tiền, ghi chú/diễn giải,
trạng thái (`draft/sent/accepted/rejected/expired`). Không có dòng chi tiết theo mã hàng.

- *Ưu điểm:* không phụ thuộc master data hàng hóa (chưa tồn tại) — triển khai được ngay, độc lập hoàn
  toàn với Blueprint Kho/Sản xuất.
- *Nhược điểm:* báo giá không chi tiết theo mặt hàng có thể không đáp ứng đủ nhu cầu thực tế nếu khách
  hàng cần báo giá theo từng mã hàng/size/màu cụ thể (đặc thù ngành may).
- *Rủi ro:* nếu nghiệp vụ thực tế luôn cần chi tiết theo mã hàng, phương án này không dùng được, phải
  làm lại.

**Phương án B — Báo giá có dòng chi tiết tự do (không ràng buộc master data)**

Thêm bảng con `sales_quotation_lines` với các trường TỰ DO (tên hàng dạng text, số lượng, đơn giá) —
không có khóa ngoại (FK) tới bảng danh mục hàng hóa vì bảng đó chưa tồn tại.

- *Ưu điểm:* đáp ứng được nhu cầu chi tiết theo dòng mà không phải chờ master data hàng hóa chính thức.
- *Nhược điểm:* dữ liệu tên hàng dạng text tự do, không chuẩn hóa — khi sau này có master data hàng hóa
  thật (sau khảo sát NPL), sẽ cần một đợt dọn dữ liệu/mapping lại.
- *Rủi ro:* trung bình — nợ kỹ thuật (technical debt) có chủ đích, cần ghi nhận rõ để xử lý sau.

**Phương án C — Chờ khảo sát NPL, không làm báo giá riêng lẻ**

Gộp báo giá vào thiết kế chung với SO/master data hàng hóa khi khảo sát xong.

- *Ưu điểm:* tránh thiết kế 2 lần, đảm bảo báo giá và SO dùng chung 1 nguồn dữ liệu mặt hàng ngay từ
  đầu.
- *Nhược điểm:* không đáp ứng nhu cầu báo giá trong thời gian chờ (nếu có).
- *Rủi ro:* thấp về kỹ thuật, nhưng có thể chặn nhu cầu vận hành thực tế nếu báo giá cần dùng ngay.

### Phương án kỹ thuật đề xuất

**Phương án A** (header-only, không trích dẫn mã hàng) — vì đây là lựa chọn ít giả định nhất, không tạo
nợ kỹ thuật (không có dữ liệu tự do cần dọn sau này), và có thể nâng cấp lên có dòng chi tiết sau khi có
master data hàng hóa chính thức mà không cần bỏ đi phần đã làm.

### Câu hỏi cần người phụ trách nghiệp vụ xác nhận

1. Báo giá thực tế có bắt buộc phải chi tiết theo mã hàng/size/màu không, hay báo giá tổng quát (mô tả
   tự do + tổng tiền) là đủ dùng?
2. Nếu cần chi tiết theo dòng: chấp nhận dữ liệu tự do tạm thời (Phương án B, có nợ kỹ thuật cần dọn
   sau), hay chờ khảo sát NPL xong làm luôn 1 lần (Phương án C)?
3. Báo giá có cần vòng đời duyệt nội bộ (như Đề nghị mua) hay chỉ cần trạng thái gửi/khách phản hồi?
4. Có bắt buộc liên kết với Đơn bán hàng (SO) không, hay báo giá độc lập, SO tạo riêng sau (không tự
   động sinh từ báo giá)?

### Tiêu chí nghiệm thu dự kiến (sau khi có quyết định)

- Tạo/sửa/xóa báo giá ở trạng thái `draft`.
- Chuyển trạng thái đúng vòng đời đã chốt.
- Không hạch toán (xác nhận qua test: không gọi `PostingEngine`, không có dòng mới trong `ct00`).
- Phân quyền `sales_quotation.view`/`.manage`.
- Test tự động xác nhận CRUD + chuyển trạng thái, theo mẫu đơn giản (không cần mẫu phức tạp như voucher
  vì không hạch toán).

---

## 4. SALE-DISC — Giảm giá sau bán (Post-sale Discount)

### Hành vi hiện tại

`sales_invoices` (từ SALES-INV-T01, migration 016) là bảng **header-only, không có dòng chi tiết, không
có cột giảm giá/chiết khấu nào**. Mỗi hóa đơn có đúng 1 `acc_event_id` (quan hệ 1:1 với bút toán đã ghi
sổ). Vòng đời hiện tại: `draft → confirmed → posted`/`cancelled` — không có trạng thái "đã điều chỉnh".
0 kết quả cho "chiết khấu"/discount trong toàn bộ `src/`.

### Yêu cầu hoặc mô tả đã có

Ghi nhận `NEEDS_CLARIFICATION` trong `11-blueprint-granular-status.md` mục 2: "Có thể mở rộng
`sales_invoices` (đã có) thêm dòng điều chỉnh — cần quyết định có tính lại thuế/không".

### Nội dung chưa rõ

- **Giảm giá áp dụng cho hóa đơn ĐÃ ghi sổ (`posted`) hay chỉ hóa đơn chưa ghi sổ?** Đây là điểm quan
  trọng nhất — nếu hóa đơn đã `posted` (đã có bút toán thật trong `ct00`), giảm giá sau đó bắt buộc phải
  là MỘT BÚT TOÁN ĐIỀU CHỈNH MỚI (không được sửa bút toán cũ — vi phạm nguyên tắc kế toán và cả
  `CLAUDE.md` §4 "Không được tự động sửa dữ liệu production").
- Giảm giá có làm thay đổi thuế GTGT đầu ra không (giảm giá trước thuế hay sau thuế)? Ảnh hưởng trực
  tiếp tới cách tính lại `tien_thue`/TK 3331.
- Giảm giá có cần lý do/phê duyệt riêng không (khác với việc kế toán tự sửa số liệu)?
- Có giới hạn thời gian được giảm giá sau bán không (vd chỉ trong cùng kỳ kế toán, không giảm giá cho
  hóa đơn đã qua kỳ đã khóa sổ)?

### Dữ liệu và chứng từ kế toán bị ảnh hưởng

- Bảng `sales_invoices` hiện có — **không sửa bản ghi cũ**, chỉ có thể (tùy phương án) thêm bảng con mới
  hoặc thêm hóa đơn/bút toán điều chỉnh riêng.
- Nếu hóa đơn gốc đã `posted`: cần bút toán đảo/điều chỉnh mới qua `PostingEngine` (không sửa `ct00`
  trực tiếp — đúng quy tắc bắt buộc của dự án).
- Ảnh hưởng trực tiếp tới: Sổ chi tiết công nợ phải thu (131), báo cáo doanh thu (511), thuế GTGT đầu ra
  (3331) của kỳ phát sinh giảm giá — không phải kỳ hóa đơn gốc (nguyên tắc kế toán: điều chỉnh ghi nhận
  tại thời điểm phát sinh, không hồi tố).

### Phương án xử lý khả thi

**Phương án A — Bảng điều chỉnh riêng (`sales_invoice_adjustments`), luôn tạo bút toán mới**

Không sửa hóa đơn gốc. Mỗi lần giảm giá tạo 1 dòng điều chỉnh mới, có `acc_event_id` riêng, hạch toán
Nợ 511 (giảm doanh thu)/Nợ 3331 (nếu giảm thuế)/Có 131 (giảm phải thu) qua sự kiện `posting_rules` mới.

- *Ưu điểm:* an toàn tuyệt đối về mặt kế toán (không sửa bút toán cũ), có lịch sử đầy đủ (audit trail)
  từng lần giảm giá, đúng nguyên tắc "không hồi tố" của kế toán.
- *Nhược điểm:* phức tạp hơn — cần thêm bảng mới, sự kiện posting mới, UI riêng để xem lịch sử điều
  chỉnh của 1 hóa đơn.
- *Rủi ro:* thấp về mặt kế toán/dữ liệu — rủi ro chủ yếu là độ phức tạp triển khai.

**Phương án B — Chỉ cho giảm giá hóa đơn CHƯA ghi sổ (draft/confirmed), sửa trực tiếp số liệu hóa đơn**

Giới hạn phạm vi: chỉ cho sửa `tien_hang`/`tien_thue` khi hóa đơn còn `draft` (chưa có `acc_event_id`)
— giống hệt cách sửa hóa đơn thông thường hiện tại. Hóa đơn đã `posted` thì KHÔNG cho giảm giá qua tính
năng này (phải xử lý thủ công qua PK1 như hiện tại).

- *Ưu điểm:* đơn giản nhất, không cần bảng/sự kiện posting mới, tận dụng nguyên vẹn logic sửa hóa đơn đã
  có.
- *Nhược điểm:* không giải quyết được trường hợp phổ biến nhất trong thực tế — giảm giá thường phát
  sinh SAU khi hóa đơn đã xuất và đã ghi sổ (khách hàng khiếu nại, hàng lỗi phát hiện sau...).
- *Rủi ro:* nếu nhu cầu thực tế là giảm giá cho hóa đơn ĐÃ ghi sổ (khả năng cao), phương án này không
  đáp ứng được, không giải quyết đúng vấn đề.

**Phương án C — Không làm ngay, dùng PK1 thủ công (giữ nguyên hiện trạng)**

Không mở rộng `sales_invoices`. Kế toán tiếp tục lập PK1 thủ công cho các bút toán điều chỉnh giảm giá,
như đang làm với các nghiệp vụ chưa có module riêng khác.

- *Ưu điểm:* không rủi ro gì thêm, không cần code mới.
- *Nhược điểm:* không có liên kết giữa hóa đơn gốc và bút toán điều chỉnh trong hệ thống (phải tra cứu
  thủ công), không có báo cáo tổng hợp giảm giá theo khách hàng/kỳ.
- *Rủi ro:* thấp về kỹ thuật, nhưng để lại khoảng trống nghiệp vụ tương tự tình trạng đã dẫn tới quyết
  định làm SALES-INV-T01 (hóa đơn bán cũng từng "dùng PK1 thủ công" trước khi có module riêng).

### Phương án kỹ thuật đề xuất

**Phương án A** (bảng điều chỉnh riêng, luôn tạo bút toán mới) — vì đây là phương án DUY NHẤT an toàn về
mặt kế toán cho trường hợp phổ biến nhất (giảm giá hóa đơn đã ghi sổ), và tuân thủ đúng nguyên tắc bắt
buộc của dự án (không sửa `ct00` trực tiếp, mọi bút toán qua `PostingEngine`).

### Câu hỏi cần người phụ trách nghiệp vụ xác nhận

1. Giảm giá sau bán áp dụng cho hóa đơn đã `posted` (đã ghi sổ) hay chỉ hóa đơn chưa ghi sổ? (Quyết
   định này ảnh hưởng trực tiếp tới việc chọn Phương án A hay B).
2. Giảm giá có tính lại thuế GTGT đầu ra không (giảm giá trước thuế → thuế giảm theo tỷ lệ, hay giảm
   giá sau thuế → chỉ giảm doanh thu, giữ nguyên thuế đã kê khai)?
3. Có cần lý do/phê duyệt bắt buộc khi tạo giảm giá không?
4. Có giới hạn không cho giảm giá nếu kỳ kế toán của hóa đơn gốc đã bị khóa sổ không? (Khuyến nghị kỹ
   thuật: NÊN có giới hạn này, nhất quán với toàn bộ quy tắc khóa kỳ hiện có trong hệ thống — nhưng cần
   xác nhận từ người phụ trách).

### Tiêu chí nghiệm thu dự kiến (sau khi có quyết định)

- Tạo điều chỉnh giảm giá cho hóa đơn `posted` không sửa bút toán gốc trong `ct00`.
- Bút toán điều chỉnh mới cân đối, đúng TK theo quyết định (có/không tính lại thuế).
- Không cho tạo điều chỉnh nếu kỳ kế toán liên quan đã khóa (nếu được xác nhận ở câu hỏi 4).
- Hiển thị lịch sử điều chỉnh trên chi tiết hóa đơn gốc.
- Test tự động: tạo hóa đơn → ghi sổ → tạo giảm giá → xác nhận `ct00` có thêm bút toán mới, bút toán cũ
  không đổi → xác nhận báo cáo công nợ/doanh thu phản ánh đúng sau điều chỉnh.

---

## 5. PUR-ALLOC — Phân bổ chi phí mua hàng (Purchase Cost Allocation)

### Hành vi hiện tại

**Không tồn tại.** Không có bảng/service nào cho phân bổ chi phí mua hàng. Tuy nhiên, dự án ĐÃ CÓ một
pattern phân bổ chi phí hoạt động ổn định cho phân hệ khác: **CCDC (công cụ dụng cụ)** —
`src/services/toolService.js`, bảng `tool_items` (có `alloc_method` once/per_month, `alloc_periods`,
`alloc_start_period`, `tk_tt`, `tk_cp`) + bảng con `tool_alloc_schedules` (lịch phân bổ từng kỳ:
`scheduled_amount`/`actual_amount`/`remaining_amount`, có `acc_event_id` riêng từng kỳ), hạch toán qua
sự kiện `TOOL_ALLOC_POST` trong `PostingEngine`.

**Phát hiện liên quan khi chuẩn bị tài liệu này**: mã chứng từ legacy `dmct` có dòng **`PNC` = "Chi phí
mua hàng"** — đã xác nhận qua truy vấn: **0 dòng** trong `ct00` (chưa từng phát sinh). Tên gọi khớp
chính xác với nghiệp vụ "phân bổ chi phí mua hàng" — ứng viên mã chứng từ hợp lệ, cùng nguyên tắc đã
dùng cho `HD1`/`PN1`.

### Yêu cầu hoặc mô tả đã có

Ghi nhận `NEEDS_CLARIFICATION` trong `11-blueprint-granular-status.md` mục 1: "Cần quyết định tiêu thức
phân bổ (theo số lượng/giá trị/thể tích) — không phụ thuộc textile cụ thể nhưng cần input nghiệp vụ".

### Nội dung chưa rõ

- **Tiêu thức phân bổ**: theo số lượng hàng, theo giá trị hàng, theo thể tích/trọng lượng, hay tiêu
  thức khác (vd theo tỷ lệ % cố định mỗi mặt hàng)?
- Chi phí mua hàng cần phân bổ là loại gì cụ thể — chi phí vận chuyển, bảo hiểm hàng, phí hải quan, phí
  bốc xếp? Mỗi loại có thể cần tiêu thức phân bổ khác nhau.
- Phân bổ chi phí này có PHỤ THUỘC vào Hóa đơn mua hàng (mục 2 ở trên) và/hoặc Nhập kho (đang
  `BLOCKED_BY_BUSINESS_DECISION`) không? **Đây là điểm mấu chốt**: nếu phân bổ chi phí phải gắn với từng
  mặt hàng nhập kho cụ thể (để tính giá vốn hàng nhập kho chính xác), tính năng này **không thể tách
  rời khỏi Kho** — sẽ tự động rơi vào `BLOCKED_BY_BUSINESS_DECISION`, không còn `NEEDS_CLARIFICATION`
  nữa. Nếu chỉ là phân bổ chi phí theo kỳ/bộ phận (không gắn với từng mặt hàng, giống mô hình CCDC), thì
  vẫn triển khai độc lập được.

### Dữ liệu và chứng từ kế toán bị ảnh hưởng

- Nếu độc lập với Kho (giống mô hình CCDC): bảng mới `purchase_cost_allocations` +
  `purchase_cost_alloc_schedules` (mirror `tool_items`/`tool_alloc_schedules`), sự kiện posting mới
  (`PNC`), không đụng bảng hiện có.
- Nếu phụ thuộc Kho (phân bổ vào giá vốn từng mặt hàng): **không thể đánh giá được ảnh hưởng dữ liệu**
  vì chưa có bảng nhập kho/master data hàng hóa — phải chờ khảo sát NPL trước.

### Phương án xử lý khả thi

**Phương án A — Phân bổ theo kỳ/bộ phận, độc lập với Kho (mirror CCDC)**

Chi phí mua hàng (vd phí vận chuyển 1 lô hàng) được phân bổ dần vào chi phí theo kỳ/bộ phận nhận chi phí
— giống hệt cách CCDC phân bổ giá trị công cụ dụng cụ vào chi phí theo nhiều kỳ. Không gắn với từng mặt
hàng cụ thể.

- *Ưu điểm:* tái sử dụng gần như nguyên vẹn pattern `toolService.js` đã chạy ổn định — giảm đáng kể rủi
  ro và thời gian triển khai. Không phụ thuộc Kho/master data hàng hóa.
- *Nhược điểm:* không tính được giá vốn hàng nhập kho chính xác theo từng mặt hàng (nếu doanh nghiệp
  cần giá vốn có gộp chi phí mua vào, phương án này không đáp ứng).
- *Rủi ro:* thấp về kỹ thuật — rủi ro chính là CHỌN SAI mô hình nếu thực tế cần phân bổ vào giá vốn từng
  mặt hàng.

**Phương án B — Phân bổ vào giá vốn từng mặt hàng nhập kho**

Chi phí mua hàng được cộng vào giá vốn của từng mặt hàng trong phiếu nhập kho, theo tiêu thức đã chọn
(số lượng/giá trị/thể tích).

- *Ưu điểm:* phản ánh đúng giá vốn hàng tồn kho theo chuẩn kế toán (chi phí mua hàng là 1 phần giá gốc
  hàng tồn kho theo VAS 02/TT200).
- *Nhược điểm:* **bắt buộc phải có Nhập kho + master data hàng hóa trước** — hiện đang
  `BLOCKED_BY_BUSINESS_DECISION`, chưa khảo sát NPL. Không thể triển khai độc lập.
- *Rủi ro:* cao nếu cố làm trước khi có Kho — sẽ phải thiết kế lại hoàn toàn khi khảo sát NPL xong.

**Phương án C — Cả 2 giai đoạn: làm A trước (tạm), chuyển sang B sau khi có Kho**

Triển khai Phương án A trước để đáp ứng nhu cầu trước mắt, ghi nhận rõ đây là giải pháp tạm thời, sẽ
thay thế bằng Phương án B khi khảo sát NPL/Kho hoàn tất.

- *Ưu điểm:* có giải pháp ngay, không chặn nhu cầu vận hành hiện tại.
- *Nhược điểm:* cần làm lại (không phải mở rộng) khi chuyển sang B — 2 mô hình dữ liệu khác nhau về bản
  chất (phân bổ theo kỳ/bộ phận vs phân bổ vào từng mặt hàng).
- *Rủi ro:* trung bình — cần truyền đạt rõ với người dùng đây là giải pháp tạm, tránh kỳ vọng sai.

### Phương án kỹ thuật đề xuất

**Cần xác nhận nghiệp vụ TRƯỚC khi đề xuất phương án kỹthuật** — khác với 4 mục còn lại, mục này có một
nhánh rẽ quan trọng (độc lập với Kho hay gắn với giá vốn từng mặt hàng) mà nhóm kỹ thuật không thể tự
đoán. Nếu buộc phải chọn, đề xuất **Phương án A** làm điểm khởi đầu an toàn (tái sử dụng pattern CCDC đã
kiểm chứng), với điều kiện người phụ trách xác nhận rằng phân bổ theo kỳ/bộ phận (không gắn từng mặt
hàng) là đủ dùng cho nhu cầu hiện tại.

### Câu hỏi cần người phụ trách nghiệp vụ xác nhận

1. **Quan trọng nhất**: chi phí mua hàng cần phân bổ có PHẢI gắn với từng mặt hàng nhập kho cụ thể để
   tính giá vốn không, hay chỉ cần phân bổ chi phí theo kỳ/bộ phận (không gắn từng mặt hàng)?
2. Nếu độc lập với Kho (Phương án A): tiêu thức phân bổ là gì — theo kỳ đều nhau (giống CCDC), theo tỷ
   lệ % cố định, hay tiêu thức khác?
3. Xác nhận dùng mã chứng từ `PNC` (đã kiểm tra: chưa từng phát sinh, tên gọi "Chi phí mua hàng" khớp
   đúng nghiệp vụ)?
4. Loại chi phí cụ thể cần phân bổ là gì (vận chuyển, bảo hiểm, hải quan, bốc xếp...) — có nhiều loại
   với tiêu thức khác nhau hay chỉ 1 loại?

### Tiêu chí nghiệm thu dự kiến (sau khi có quyết định)

- (Nếu Phương án A) Tạo khoản chi phí mua hàng, hệ thống tự tính lịch phân bổ theo tiêu thức đã chốt.
- Ghi sổ phân bổ từng kỳ qua `PostingEngine`, đúng TK chi phí (do kế toán chọn) — Có TK chờ phân bổ.
- Đối chiếu tổng đã phân bổ với tổng chi phí gốc (không phân bổ vượt quá gốc).
- Test tự động theo mẫu `testCcdcNavigation.js`/CCDC allocation test hiện có (tạo → tính lịch → ghi sổ
  từng kỳ → đối chiếu tổng).

---

## Bảng tóm tắt (dùng để trả lời nhanh)

| # | Chức năng | Câu hỏi mấu chốt nhất | Phương án đề xuất |
| --- | --- | --- | --- |
| 1 | Đề nghị mua hàng | Cần ngay hay chờ khảo sát PO? Mấy cấp duyệt? | A — 1 cấp duyệt, mirror UNC |
| 2 | Hóa đơn mua hàng tối thiểu | Có đúng phạm vi tối thiểu như hóa đơn bán không? | A — mirror SALES-INV-T01, dùng mã `PN1` |
| 3 | Báo giá bán hàng | Có cần chi tiết theo mã hàng không? | A — header-only, không trích dẫn mã hàng |
| 4 | Giảm giá sau bán | Áp dụng cho hóa đơn đã ghi sổ không? Có tính lại thuế? | A — bảng điều chỉnh riêng, luôn bút toán mới |
| 5 | Phân bổ chi phí mua hàng | Có phải gắn với từng mặt hàng nhập kho không? | A (có điều kiện) — mirror CCDC, độc lập Kho |

**Không có phương án nào trong 5 mục trên có thể tự triển khai nếu thiếu câu trả lời cho câu hỏi mấu
chốt tương ứng** — kể cả phương án "đề xuất" cũng chỉ là khởi điểm an toàn nhất theo đánh giá kỹ thuật,
không thay thế quyết định nghiệp vụ.
